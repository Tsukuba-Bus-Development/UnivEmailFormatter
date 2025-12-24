import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useOriginalQuery } from '../../../hooks/useOriginalQuery';
import '../../../App.css';
import {
  useGetEmails,
  type Email,
} from '../../../services/gmailOverServerService';
import {
  type SidebarRecipientConfig,
  useDashboardSidebarRecipient,
} from '../../../layouts/dashboardSidebarRecipient';

interface ApiCorrectionResult {
  text: string;
  suggest: string;
  reason: string;
  suggestions?: Array<{
    text: string;
    reason: string;
    confidence: number;
  }>;
}

interface CorrectionSuggestion {
  id: string;
  original: string;
  suggestion: string;
  reason: string;
  startIndex: number;
  endIndex: number;
  type:
    | 'grammar'
    | 'spelling'
    | 'inappropriate_keigo'
    | 'punctuation'
    | 'word_choice'
    | 'sentence_structure';
  accepted?: boolean;
  selectedSuggestion?: string; // 実際に採用された選択肢のテキスト
  suggestions?: Array<{
    text: string;
    reason: string;
    confidence: number;
  }>;
}

// APIレスポンスの型定義
interface AnalyticsResponse {
  result: ApiCorrectionResult[];
}

// APIリクエストの型定義
interface AnalyticsRequest {
  text: string;
  situation:
    | 'teacher'
    | 'senior'
    | 'superior'
    | 'subordinate'
    | 'customer'
    | 'senior_colleague'
    | 'professor';
  emailContext?: {
    useEmailHistory: boolean;
    referenceEmails: Email[];
  };
}

const DashboardTop = () => {
  const [emailText, setEmailText] = useState('');
  const [recipient, setRecipient] = useState('同期・同僚');
  const { emails } = useGetEmails();
  const [recipientEmail, setRecipientEmail] = useState(''); // 送信先：空文字=選択しない、'all'=すべてのメール、または具体的なメールアドレス
  const [corrections, setCorrections] = useState<CorrectionSuggestion[]>([]);
  const [showInlineCorrections, setShowInlineCorrections] = useState(false);
  const [showDiffView, setShowDiffView] = useState(false);
  const [previewText, setPreviewText] = useState('');
  const [previewingCorrectionId, setPreviewingCorrectionId] = useState<
    string | null
  >(null);
  const resultsRef = useRef<HTMLElement | null>(null);
  const [resultVersion, setResultVersion] = useState(0);
  // 文体修正機能は常にオン状態で動作
  const useEmailHistory = true;
  const [hasUserAction, setHasUserAction] = useState(false);
  // 校正APIを呼び出した時点のテキストを保存（校正結果はこのテキストに基づく）
  const [originalEmailTextForCorrections, setOriginalEmailTextForCorrections] =
    useState('');

  // 参考メールを取得する関数
  const getReferenceEmails = (): Email[] => {
    if (!useEmailHistory || !recipientEmail) return [];

    if (recipientEmail === 'all') {
      // すべてのメール
      return emails;
    } else {
      // 特定のメールアドレスへの過去メール
      return emails.filter(email => email.recipient === recipientEmail);
    }
  };

  // 送信相手への過去メール件数を取得
  const getRecipientEmailCount = useCallback((): number => {
    if (!recipientEmail || recipientEmail === 'all') return emails.length;
    return emails.filter(email => email.recipient === recipientEmail).length;
  }, [recipientEmail, emails]);

  // 利用可能なメールアドレス一覧を取得
  const getAvailableRecipients = useCallback((): string[] => {
    const recipients = [...new Set(emails.map(email => email.recipient))];
    return recipients.sort();
  }, [emails]);

  // 参考メールの分析結果をプレビュー表示する関数
  const getAnalysisPreview = () => {
    const referenceEmails = getReferenceEmails();
    if (referenceEmails.length === 0) return null;

    // 送信相手ごとの文体分析（バックエンドと同じロジック）
    const analyzeStyle = (emails: Email[]) => {
      if (emails.length === 0) return null;

      // 頻出する挨拶パターンを抽出
      const greetings = emails
        .map(email => {
          const lines = email.body.split('\n').filter(line => line.trim());
          return lines[0]?.trim() || '';
        })
        .filter(greeting => greeting.length > 0);

      // 頻出する結びの言葉を抽出
      const closings = emails
        .map(email => {
          const lines = email.body.split('\n').filter(line => line.trim());
          return lines[lines.length - 1]?.trim() || '';
        })
        .filter(closing => closing.length > 0);

      // 敬語レベルの分析
      const politeExpressions = emails.map(email => {
        const body = email.body;
        const politeCount = (
          body.match(
            /いたします|ございます|いただけます|お申し付け|ご確認|ご都合/g
          ) || []
        ).length;
        const casualCount = (body.match(/です|ます/g) || []).length;
        return { politeCount, casualCount, totalLength: body.length };
      });

      const totalPoliteExpressions = politeExpressions.reduce(
        (sum, exp) => sum + exp.politeCount,
        0
      );
      const totalCasualExpressions = politeExpressions.reduce(
        (sum, exp) => sum + exp.casualCount,
        0
      );
      const totalLength = politeExpressions.reduce(
        (sum, exp) => sum + exp.totalLength,
        0
      );

      const politenessLevel =
        totalLength > 0 ? (totalPoliteExpressions / totalLength) * 1000 : 0;

      // 最も頻出する挨拶と結びの言葉
      const mostCommonGreeting = greetings.reduce(
        (a, b, _, arr) =>
          arr.filter(v => v === a).length >= arr.filter(v => v === b).length
            ? a
            : b,
        greetings[0] || ''
      );

      const mostCommonClosing = closings.reduce(
        (a, b, _, arr) =>
          arr.filter(v => v === a).length >= arr.filter(v => v === b).length
            ? a
            : b,
        closings[0] || ''
      );

      return {
        recipientCount: emails.length,
        mostCommonGreeting,
        mostCommonClosing,
        politenessLevel: Math.round(politenessLevel),
        commonExpressions: {
          polite: totalPoliteExpressions,
          casual: totalCasualExpressions,
        },
      };
    };

    const styleAnalysis = analyzeStyle(referenceEmails);
    return { referenceEmails, styleAnalysis };
  };

  const availableRecipientOptions = useMemo(() => {
    const options = [
      {
        value: '',
        label: '指定しない',
        description: '過去メールを参考にしない校正',
      },
      {
        value: 'all',
        label: 'すべてのメール',
        emailCount: emails.length,
        description: `${emails.length}件の過去メール`,
      },
    ];

    const recipients = getAvailableRecipients();
    recipients.forEach(address => {
      const count = emails.filter(email => email.recipient === address).length;
      options.push({
        value: address,
        label: address,
        emailCount: count,
        description: `${count}件の過去メール`,
      });
    });

    return options;
  }, [getAvailableRecipients, emails]);

  const handleRecipientEmailChange = useCallback((value: string) => {
    setRecipientEmail(value);
  }, []);

  const recipientHelperText = useMemo(() => {
    if (!recipientEmail) {
      return '送信先を選択すると、過去メールを参考にした校正が可能です';
    } else if (recipientEmail === 'all') {
      return `すべての過去メール: ${getRecipientEmailCount()}件を参考にします`;
    } else {
      return `この相手への過去メール: ${getRecipientEmailCount()}件を参考にします`;
    }
  }, [getRecipientEmailCount, recipientEmail]);

  const sidebarRecipientConfig = useMemo<SidebarRecipientConfig>(
    () => ({
      label: '送信先',
      currentValue: recipientEmail,
      summary: !recipientEmail
        ? '指定しない'
        : recipientEmail === 'all'
          ? 'すべてのメール'
          : recipientEmail,
      helperText: recipientHelperText,
      options: availableRecipientOptions,
      onChange: handleRecipientEmailChange,
    }),
    [
      availableRecipientOptions,
      handleRecipientEmailChange,
      recipientEmail,
      recipientHelperText,
    ]
  );

  useDashboardSidebarRecipient(sidebarRecipientConfig);

  // useOriginalQuery の post メソッドを使用
  const { mutate: analyzeText, isPending: isLoading } = useOriginalQuery().post<
    AnalyticsResponse,
    AnalyticsRequest
  >('/analytics');

  // 受信者を適切なsituation値にマッピング
  const getSituation = (
    recipient: string
  ):
    | 'teacher'
    | 'senior'
    | 'superior'
    | 'subordinate'
    | 'customer'
    | 'senior_colleague'
    | 'professor' => {
    switch (recipient) {
      case '上司':
        return 'superior';
      case '部下':
        return 'subordinate';
      case '取引先・顧客':
        return 'customer';
      case '先輩':
        return 'senior_colleague';
      case '教授':
        return 'professor';
      case '同期・同僚':
      default:
        return 'senior';
    }
  };

  // APIレスポンスをCorrectionSuggestion形式に変換する関数
  const processApiResponse = (
    apiResults: ApiCorrectionResult[],
    originalText: string
  ): CorrectionSuggestion[] => {
    // 既に処理済みの位置を記録して重複を避ける
    const usedPositions = new Set<number>();

    return apiResults
      .map((result, index) => {
        // 元のテキストから該当箇所のインデックスを見つける（重複回避）
        let startIndex = -1;
        let searchStart = 0;

        // 既に使用済みでない位置を探す
        while (searchStart < originalText.length) {
          const foundIndex = originalText.indexOf(result.text, searchStart);
          if (foundIndex === -1) break;

          if (!usedPositions.has(foundIndex)) {
            startIndex = foundIndex;
            usedPositions.add(foundIndex);
            break;
          }

          searchStart = foundIndex + 1;
        }

        const endIndex = startIndex >= 0 ? startIndex + result.text.length : -1;

        // 校正タイプを推定（実際のAPIでは提供される可能性があります）
        let type:
          | 'grammar'
          | 'spelling'
          | 'inappropriate_keigo'
          | 'punctuation'
          | 'word_choice'
          | 'sentence_structure' = 'word_choice';
        if (
          result.reason.includes('文法') ||
          result.reason.includes('grammar')
        ) {
          type = 'grammar';
        } else if (
          result.reason.includes('誤字') ||
          result.reason.includes('脱字') ||
          result.reason.includes('spelling')
        ) {
          type = 'spelling';
        } else if (
          result.reason.includes('句読点') ||
          result.reason.includes('punctuation')
        ) {
          type = 'punctuation';
        } else if (
          result.reason.includes('敬語') ||
          result.reason.includes('不適切') ||
          result.reason.includes('keigo')
        ) {
          type = 'inappropriate_keigo';
        } else if (
          result.reason.includes('文構造') ||
          result.reason.includes('sentence')
        ) {
          type = 'sentence_structure';
        }

        return {
          id: `correction_${index}`,
          original: result.text,
          suggestion: result.suggest,
          reason: result.reason,
          startIndex: startIndex,
          endIndex: endIndex,
          type,
          suggestions: result.suggestions || [],
        };
      })
      .filter(correction => {
        if (correction.startIndex < 0) {
          console.warn('修正項目がフィルタリングされました:', {
            original: correction.original,
            suggestion: correction.suggestion,
            reason: correction.reason,
            startIndex: correction.startIndex,
          });
          return false;
        }
        return true;
      }); // 有効なインデックスのみ
  };

  const handleCorrection = async () => {
    if (!emailText.trim()) {
      alert('校正したいメール文章を入力してください。');
      return;
    }

    try {
      console.log('API呼び出し開始:', {
        situation: getSituation(recipient),
        useEmailHistory,
      });

      // 参考メールを取得
      const referenceEmails = getReferenceEmails();

      analyzeText(
        {
          text: emailText,
          situation: getSituation(recipient),
          emailContext: {
            useEmailHistory,
            referenceEmails,
          },
        },
        {
          onSuccess: (data: AnalyticsResponse) => {
            console.log('API結果:', data);

            if (!data.result || !Array.isArray(data.result)) {
              throw new Error('APIレスポンスの形式が不正です');
            }

            // 校正APIを呼び出した時点のテキストを保存
            setOriginalEmailTextForCorrections(emailText);

            // APIレスポンスを処理
            const processedCorrections = processApiResponse(
              data.result,
              emailText
            );
            console.log(
              '処理された修正項目:',
              processedCorrections.map(c => ({
                original: c.original,
                suggestion: c.suggestion,
                reason: c.reason,
                startIndex: c.startIndex,
                endIndex: c.endIndex,
              }))
            );
            setCorrections(processedCorrections);
            setShowInlineCorrections(true);
            setResultVersion(prev => prev + 1);

            // 新しい校正結果が取得されたので、ユーザーアクション状態をリセット
            setHasUserAction(false);
          },
          onError: (error: Error) => {
            console.error('校正処理でエラーが発生しました:', error);

            let errorMessage = '校正処理でエラーが発生しました。';

            if (error instanceof Error) {
              if (
                error.message.includes('Failed to fetch') ||
                error.message.includes('NetworkError')
              ) {
                errorMessage =
                  'ネットワークエラーが発生しました。インターネット接続を確認してください。';
              } else if (
                error.message.includes('Network response was not ok')
              ) {
                errorMessage =
                  'サーバーエラーが発生しました。しばらく時間をおいてから再度お試しください。';
              } else if (error.message.includes('Service Busy')) {
                errorMessage =
                  'AI校正サービスが混雑しています。しばらく時間をおいてから再度お試しください。';
              } else if (
                error.message.includes('Service Configuration Error')
              ) {
                errorMessage =
                  'AI校正サービスが一時的に利用できません。しばらく時間をおいてから再度お試しください。';
              }
            }

            alert(errorMessage);
          },
        }
      );
    } catch (error) {
      console.error('校正処理でエラーが発生しました:', error);
      alert('校正処理でエラーが発生しました。');
    }
  };

  const acceptSuggestion = (correctionId: string) => {
    const correction = corrections.find(c => c.id === correctionId);
    if (!correction) return;

    console.log(
      'acceptSuggestion called for:',
      correctionId,
      'current state:',
      correction.accepted
    );

    // 既に採用済みの場合は、拒否状態に切り替える
    if (correction.accepted === true) {
      clearPreview();

      // 校正項目の状態を更新（拒否状態に切り替え）
      setCorrections(prev =>
        prev.map(c =>
          c.id === correctionId
            ? { ...c, accepted: false, selectedSuggestion: undefined }
            : c
        )
      );
      return;
    }

    clearPreview();

    // 校正項目の状態を更新
    setCorrections(prev =>
      prev.map(c =>
        c.id === correctionId
          ? { ...c, accepted: true, selectedSuggestion: correction.suggestion }
          : c
      )
    );

    // 初回アクションを記録
    setHasUserAction(true);
  };

  const acceptAlternativeSuggestion = (
    correctionId: string,
    alternativeText: string
  ) => {
    const correction = corrections.find(c => c.id === correctionId);
    if (!correction) return;

    console.log(
      'acceptAlternativeSuggestion called for:',
      correctionId,
      'alternativeText:',
      alternativeText,
      'current state:',
      correction.accepted
    );

    // 既に採用済みで同じ選択肢の場合は、拒否状態に切り替える
    if (
      correction.accepted === true &&
      correction.selectedSuggestion === alternativeText
    ) {
      clearPreview();

      // 校正項目の状態を更新（拒否状態に切り替え）
      setCorrections(prev =>
        prev.map(c =>
          c.id === correctionId
            ? { ...c, accepted: false, selectedSuggestion: undefined }
            : c
        )
      );
      return;
    }

    clearPreview();

    // 校正項目の状態を更新
    setCorrections(prev =>
      prev.map(c =>
        c.id === correctionId
          ? { ...c, accepted: true, selectedSuggestion: alternativeText }
          : c
      )
    );

    // 初回アクションを記録
    setHasUserAction(true);
  };

  const rejectSuggestion = (correctionId: string) => {
    const correction = corrections.find(c => c.id === correctionId);
    if (!correction) return;

    // 既に拒否済みの場合は、未決定状態に戻す
    if (correction.accepted === false) {
      clearPreview();

      // 校正項目の状態を更新
      setCorrections(prev =>
        prev.map(c =>
          c.id === correctionId
            ? { ...c, accepted: undefined, selectedSuggestion: undefined }
            : c
        )
      );
    } else {
      setCorrections(prev =>
        prev.map(correction =>
          correction.id === correctionId
            ? { ...correction, accepted: false, selectedSuggestion: undefined }
            : correction
        )
      );
    }
    clearPreview();
  };

  const acceptAllSuggestions = () => {
    // 全ての未処理・拒否済みの修正を採用
    setCorrections(prev =>
      prev.map(correction =>
        correction.accepted === undefined || correction.accepted === false
          ? {
              ...correction,
              accepted: true,
              selectedSuggestion: correction.suggestion,
            }
          : correction
      )
    );

    // 初回アクションを記録
    setHasUserAction(true);
  };

  const rejectAllSuggestions = () => {
    setCorrections(prev =>
      prev.map(correction =>
        correction.accepted === undefined || correction.accepted === true
          ? { ...correction, accepted: false, selectedSuggestion: undefined }
          : correction
      )
    );
  };

  const resetText = () => {
    setEmailText('');
    setCorrections([]);
    setShowInlineCorrections(false);
    setShowDiffView(false);
    setPreviewText('');
    setPreviewingCorrectionId(null);
    setHasUserAction(false);
    setOriginalEmailTextForCorrections('');
  };

  // プレビュー機能
  const previewSuggestion = (correctionId: string, suggestionText: string) => {
    const correction = corrections.find(c => c.id === correctionId);
    if (!correction) return;

    // 校正結果が存在する場合は、校正APIを呼び出した時点のテキストを使用
    const baseText = originalEmailTextForCorrections || emailText;

    // プレビューテキストを生成（現在の状態を基準に、プレビュー対象の修正を一時的に適用）
    const tempCorrections = corrections.map(c =>
      c.id === correctionId
        ? { ...c, accepted: true, selectedSuggestion: suggestionText }
        : c
    );

    // 一時的な修正状態でテキストを生成
    const acceptedCorrections = tempCorrections
      .filter(c => c.accepted === true)
      .sort((a, b) => b.startIndex - a.startIndex);

    let previewText = baseText;
    acceptedCorrections.forEach(corr => {
      const text = corr.selectedSuggestion || corr.suggestion;
      const originalSegment = previewText.substring(
        corr.startIndex,
        corr.endIndex
      );
      const expectedOriginal = baseText.substring(
        corr.startIndex,
        corr.endIndex
      );

      if (originalSegment === expectedOriginal) {
        previewText =
          previewText.substring(0, corr.startIndex) +
          text +
          previewText.substring(corr.endIndex);
      }
    });

    setPreviewText(previewText);
    setPreviewingCorrectionId(correctionId);
  };

  const clearPreview = () => {
    setPreviewText('');
    setPreviewingCorrectionId(null);
  };

  useEffect(() => {
    if (
      !showInlineCorrections ||
      corrections.length === 0 ||
      !resultsRef.current
    ) {
      return;
    }
    // 次フレームで実行して DOM 更新後に位置を取得
    requestAnimationFrame(() => {
      const elementTop =
        resultsRef.current!.getBoundingClientRect().top + window.pageYOffset;
      window.scrollTo({ top: elementTop, behavior: 'smooth' });
    });
  }, [showInlineCorrections, corrections.length, resultVersion]);

  // 表示用のテキストを取得（プレビュー中はプレビューテキストを返す）
  const getDisplayText = () => {
    const text = previewText || generateCurrentText();
    return cleanEmptyLines(text);
  };

  // 意図的でない2行以上の空行を削除する関数
  const cleanEmptyLines = (text: string) => {
    return text
      .split('\n')
      .reduce((acc: string[], line, index, array) => {
        const prevLine = array[index - 1];
        const isCurrentEmpty = line.trim() === '';
        const isPrevEmpty = prevLine && prevLine.trim() === '';

        // 連続する空行の場合は最初の空行のみ保持
        if (isCurrentEmpty && isPrevEmpty) {
          return acc;
        }

        acc.push(line);
        return acc;
      }, [])
      .join('\n');
  };

  // 差分表示用の関数（現在の採用状態に基づく文章を生成）
  const generateDiffText = () => {
    // 現在の採用状態を反映した文章を返す（generateCurrentTextと同じロジック）
    return generateCurrentText();
  };

  // 現在の選択状態を反映した最終テキストを生成
  const generateCurrentText = () => {
    // 校正結果が存在する場合は、校正APIを呼び出した時点のテキストを使用
    const baseText = originalEmailTextForCorrections || emailText;

    if (!corrections.length) return baseText;

    // 採用済みの修正のみを取得
    const acceptedCorrections = corrections
      .filter(c => c.accepted === true)
      .sort((a, b) => a.startIndex - b.startIndex);

    if (acceptedCorrections.length === 0) return baseText;

    // 各修正について置換情報を作成
    const replacements: Array<{ start: number; end: number; text: string }> =
      [];
    acceptedCorrections.forEach(correction => {
      const suggestionText =
        correction.selectedSuggestion || correction.suggestion;
      replacements.push({
        start: correction.startIndex,
        end: correction.endIndex,
        text: suggestionText,
      });
    });

    // 重複チェック：修正範囲が重複している場合は警告を出す
    for (let i = 0; i < replacements.length - 1; i++) {
      const current = replacements[i];
      const next = replacements[i + 1];
      if (current.end > next.start) {
        console.warn('修正範囲が重複しています:', {
          correction1: { start: current.start, end: current.end },
          correction2: { start: next.start, end: next.end },
        });
      }
    }

    // 後ろから順番に置換を適用
    const sortedReplacements = [...replacements].sort(
      (a, b) => b.start - a.start
    );

    let result = baseText;
    sortedReplacements.forEach(replacement => {
      // 元のテキストの該当箇所を確認
      const originalSegment = result.substring(
        replacement.start,
        replacement.end
      );
      const expectedOriginal = baseText.substring(
        replacement.start,
        replacement.end
      );

      // 元のテキストと一致する場合のみ置換
      if (originalSegment === expectedOriginal) {
        result =
          result.substring(0, replacement.start) +
          replacement.text +
          result.substring(replacement.end);
      }
    });

    return result;
  };

  // インライン表示用のテキスト生成
  const renderInlineText = (): Array<
    | { type: 'normal'; text: string; key: string }
    | { type: 'correction'; correction: CorrectionSuggestion; key: string }
  > => {
    // 校正結果が存在する場合は、校正APIを呼び出した時点のテキストを使用
    const baseText = originalEmailTextForCorrections || emailText;

    if (!showInlineCorrections || corrections.length === 0) {
      return [{ type: 'normal', text: baseText, key: 'normal_all' }];
    }

    // シンプルなアプローチ：元のテキストベースですべての校正箇所を表示
    // 採用済みの場合は修正後のテキスト、未採用の場合は元のテキストを表示
    const result: Array<
      | { type: 'normal'; text: string; key: string }
      | { type: 'correction'; correction: CorrectionSuggestion; key: string }
    > = [];
    let lastIndex = 0;

    // 修正箇所を元の位置でソート
    const sortedCorrections = [...corrections]
      .filter(c => c.startIndex >= 0) // 有効なインデックスのみ
      .sort((a, b) => a.startIndex - b.startIndex);

    sortedCorrections.forEach((correction, index) => {
      // 修正箇所の前のテキスト
      if (correction.startIndex > lastIndex) {
        result.push({
          type: 'normal',
          text: baseText.substring(lastIndex, correction.startIndex),
          key: `normal_${index}`,
        });
      }

      // 修正箇所
      result.push({
        type: 'correction',
        correction: correction,
        key: `correction_${correction.id}`,
      });

      lastIndex = correction.endIndex;
    });

    // 最後の修正箇所以降のテキスト
    if (lastIndex < baseText.length) {
      result.push({
        type: 'normal',
        text: baseText.substring(lastIndex),
        key: 'normal_end',
      });
    }

    return result;
  };

  return (
    <div className="app">
      <main className="main-content">
        {/* メール文章入力セクション */}
        <section className="input-section">
          <div className="input-header">
            <h2>文章入力</h2>
          </div>

          <div className="recipient-selector">
            <label htmlFor="recipient">送信相手</label>
            <select
              id="recipient"
              value={recipient}
              onChange={e => setRecipient(e.target.value)}
            >
              <option value="同期・同僚">同期・同僚</option>
              <option value="上司">上司</option>
              <option value="部下">部下</option>
              <option value="取引先・顧客">取引先・顧客</option>
              <option value="先輩">先輩</option>
              <option value="教授">教授</option>
            </select>
          </div>

          {/* 過去のメール文面から文体修正機能（常時有効） */}
          <div className="email-history-options">
            <div className="option-header">
              <div className="feature-enabled-notice">
                <span className="feature-icon">✓</span>
                過去のメール文面から文体の揺れを修正（有効）
              </div>
              <small>
                あなたの普段の文面スタイルに合わせて校正を行います（将来的にはGmail
                APIと連携）
              </small>
            </div>

            {/* 分析結果プレビュー（常時表示） */}
            {(() => {
              const preview = getAnalysisPreview();
              if (!preview) return null;

              return (
                <div className="analysis-preview">
                  <h4>分析結果プレビュー</h4>
                  <div className="preview-content">
                    <div className="preview-stats">
                      <p>
                        <strong>参考メール件数:</strong>{' '}
                        {preview.referenceEmails.length}件
                      </p>
                      {preview.styleAnalysis && (
                        <>
                          <p>
                            <strong>最も頻出する挨拶:</strong> "
                            {preview.styleAnalysis.mostCommonGreeting}"
                          </p>
                          <p>
                            <strong>最も頻出する結び:</strong> "
                            {preview.styleAnalysis.mostCommonClosing}"
                          </p>
                          <p>
                            <strong>丁寧語使用頻度:</strong>{' '}
                            {preview.styleAnalysis.commonExpressions.polite}回
                          </p>
                        </>
                      )}
                    </div>

                    <details className="preview-emails">
                      <summary>参考メール一覧（クリックで展開）</summary>
                      <div className="email-list">
                        {preview.referenceEmails
                          .slice(0, 5)
                          .map((email, index) => (
                            <div key={email.id} className="email-preview-item">
                              <h5>
                                【{index + 1}】{email.subject}
                              </h5>
                              <p>
                                <strong>送信先:</strong> {email.recipient}
                              </p>
                              <div className="email-body-preview">
                                {email.body.substring(0, 200)}...
                              </div>
                            </div>
                          ))}
                        {preview.referenceEmails.length > 5 && (
                          <p>他 {preview.referenceEmails.length - 5} 件...</p>
                        )}
                      </div>
                    </details>
                  </div>
                </div>
              );
            })()}
          </div>

          <div className="email-input">
            <label htmlFor="email-text">メール本文</label>
            <textarea
              id="email-text"
              value={emailText}
              onChange={e => setEmailText(e.target.value)}
              placeholder="校正したいメール文章を入力してください..."
              rows={8}
            />
          </div>

          <div className="action-buttons">
            <button
              className="correct-button"
              onClick={handleCorrection}
              disabled={isLoading || !emailText.trim()}
            >
              {isLoading ? (
                <>
                  <span className="loading-spinner"></span>
                  分析中...
                </>
              ) : (
                <>文章を校正する</>
              )}
            </button>
            <button className="reset-button" onClick={resetText}>
              リセット
            </button>
          </div>
        </section>

        {/* インライン校正結果セクション */}
        {showInlineCorrections && corrections.length > 0 && (
          <section className="inline-results-section" ref={resultsRef}>
            <div className="results-header">
              <h2>校正結果</h2>
              <p>
                {corrections.length}
                件の修正候補が見つかりました。ハイライト箇所をクリックして修正案を確認してください。
              </p>

              <div className="bulk-actions">
                <button
                  className="accept-all-button"
                  onClick={acceptAllSuggestions}
                  disabled={corrections.every(c => c.accepted === true)}
                >
                  全て採用
                </button>
                <button
                  className="show-diff-button"
                  onClick={() => setShowDiffView(!showDiffView)}
                >
                  {showDiffView ? '差分を隠す' : '全差分を表示'}
                </button>
                <button
                  className="reject-all-button"
                  onClick={rejectAllSuggestions}
                  disabled={corrections.every(c => c.accepted === false)}
                >
                  全て拒否
                </button>
              </div>
            </div>

            <div className="inline-text-display">
              {renderInlineText().map(segment => {
                if (segment.type === 'normal') {
                  return <span key={segment.key}>{segment.text}</span>;
                } else if (segment.type === 'correction') {
                  const correction = segment.correction;

                  // 修正案が元の文章と同じ場合のみ通常のテキストとして表示
                  if (correction.original === correction.suggestion) {
                    return <span key={segment.key}>{correction.original}</span>;
                  }

                  return (
                    <span
                      key={segment.key}
                      className="inline-correction-wrapper"
                    >
                      <span
                        className={`inline-correction ${correction.accepted === true ? 'accepted' : correction.accepted === false ? 'rejected' : 'pending'}`}
                        title={`修正案: ${correction.selectedSuggestion || correction.suggestion}`}
                      >
                        {correction.accepted === true
                          ? correction.selectedSuggestion ||
                            correction.suggestion
                          : correction.original}
                        <div className="correction-popup">
                          <div className="popup-header">
                            <span
                              className={`correction-type ${correction.type}`}
                            >
                              {correction.type === 'grammar' && '文法'}
                              {correction.type === 'spelling' && '誤字脱字'}
                              {correction.type === 'inappropriate_keigo' &&
                                '不適切な敬語'}
                              {correction.type === 'punctuation' && '句読点'}
                              {correction.type === 'word_choice' && '語彙選択'}
                              {correction.type === 'sentence_structure' &&
                                '文構造'}
                            </span>
                          </div>
                          <div className="popup-content">
                            <div className="original-text">
                              <strong>元の文章:</strong> {correction.original}
                            </div>

                            {/* 推奨修正案 */}
                            <div className="suggestion-options">
                              <h4>修正案を選択してください:</h4>

                              {/* メインの推奨案 */}
                              <div
                                className={`suggestion-option main-suggestion ${previewingCorrectionId === correction.id && previewText.includes(correction.suggestion) ? 'previewing' : ''} ${correction.accepted === true && (correction.selectedSuggestion === correction.suggestion || !correction.selectedSuggestion) ? 'selected' : ''}`}
                                onClick={() =>
                                  previewSuggestion(
                                    correction.id,
                                    correction.suggestion
                                  )
                                }
                              >
                                <div className="suggestion-text">
                                  <strong>推奨:</strong> {correction.suggestion}
                                </div>
                                <div className="suggestion-reason">
                                  {correction.reason}
                                </div>
                                <div className="suggestion-actions">
                                  <button
                                    className="select-suggestion-button"
                                    onClick={e => {
                                      e.stopPropagation();
                                      acceptSuggestion(correction.id);
                                    }}
                                  >
                                    {correction.accepted === true &&
                                    (correction.selectedSuggestion ===
                                      correction.suggestion ||
                                      !correction.selectedSuggestion)
                                      ? '拒否に切り替え'
                                      : 'この案を採用'}
                                  </button>
                                </div>
                              </div>

                              {/* 代替案 */}
                              {correction.suggestions &&
                                correction.suggestions.length > 0 && (
                                  <>
                                    <h5>代替案:</h5>
                                    {correction.suggestions.map(
                                      (altSuggestion, altIndex) => (
                                        <div
                                          key={altIndex}
                                          className={`suggestion-option alt-suggestion ${previewingCorrectionId === correction.id && previewText.includes(altSuggestion.text) ? 'previewing' : ''} ${correction.accepted === true && correction.selectedSuggestion === altSuggestion.text ? 'selected' : ''}`}
                                          onClick={() =>
                                            previewSuggestion(
                                              correction.id,
                                              altSuggestion.text
                                            )
                                          }
                                        >
                                          <div className="suggestion-text">
                                            {altSuggestion.text}
                                          </div>
                                          <div className="suggestion-reason">
                                            {altSuggestion.reason} (信頼度:{' '}
                                            {altSuggestion.confidence}%)
                                          </div>
                                          <div className="suggestion-actions">
                                            <button
                                              className="select-suggestion-button alt-button"
                                              onClick={e => {
                                                e.stopPropagation();
                                                acceptAlternativeSuggestion(
                                                  correction.id,
                                                  altSuggestion.text
                                                );
                                              }}
                                            >
                                              {correction.accepted === true &&
                                              correction.selectedSuggestion ===
                                                altSuggestion.text
                                                ? '拒否に切り替え'
                                                : 'この案を採用'}
                                            </button>
                                          </div>
                                        </div>
                                      )
                                    )}
                                  </>
                                )}
                            </div>

                            <div className="popup-actions">
                              {previewingCorrectionId === correction.id && (
                                <button
                                  className="clear-preview-button"
                                  onClick={clearPreview}
                                >
                                  プレビューをクリア
                                </button>
                              )}
                              <button
                                className="popup-reject-button"
                                onClick={() => rejectSuggestion(correction.id)}
                              >
                                {correction.accepted === false
                                  ? '未決定に戻す'
                                  : '拒否'}
                              </button>
                            </div>
                          </div>
                        </div>
                      </span>
                    </span>
                  );
                }
                return null;
              })}
            </div>

            {/* 差分表示セクション */}
            {showDiffView && (
              <div className="diff-view-section">
                <h3>全体差分</h3>
                <div className="diff-container">
                  <div className="diff-original">
                    <h4>元の文章</h4>
                    <div className="diff-text original-text">
                      {(originalEmailTextForCorrections || emailText)
                        .split('\n')
                        .map((line, index) => {
                          const correctedLine =
                            generateDiffText().split('\n')[index] || '';
                          const isChanged = line !== correctedLine;
                          return (
                            <div
                              key={index}
                              className={`text-line ${isChanged ? 'changed-line' : ''}`}
                            >
                              {line || '\u00A0'}
                            </div>
                          );
                        })}
                    </div>
                  </div>
                  <div className="diff-corrected">
                    <h4>校正後の文章（現在の採用状態）</h4>
                    <div className="diff-text corrected-text">
                      {generateDiffText()
                        .split('\n')
                        .map((line, index) => {
                          const originalLine =
                            (
                              originalEmailTextForCorrections || emailText
                            ).split('\n')[index] || '';
                          const isChanged = line !== originalLine;
                          return (
                            <div
                              key={index}
                              className={`text-line ${isChanged ? 'changed-line' : ''}`}
                            >
                              {line || '\u00A0'}
                            </div>
                          );
                        })}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* 最終結果表示 */}
            <div className="final-result">
              <h3>校正後の文章</h3>
              <div className="corrected-text-final">
                {hasUserAction ? (
                  getDisplayText()
                    .split('\n')
                    .map((line, index) => (
                      <div key={index} className="text-line">
                        {line || '\u00A0'}
                      </div>
                    ))
                ) : (
                  <div className="placeholder-message">
                    校正案を選択すると、ここに校正後の文章が表示されます。
                    <br />
                    赤文字にカーソルを合わせると校正案が表示されます。ご自身に適した校正案を選択してください。
                  </div>
                )}
              </div>
              {hasUserAction && (
                <button
                  className="copy-button"
                  onClick={() =>
                    navigator.clipboard.writeText(getDisplayText())
                  }
                >
                  クリップボードにコピー
                </button>
              )}
            </div>
          </section>
        )}
      </main>
    </div>
  );
};

export default DashboardTop;
