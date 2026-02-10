import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { useNavigate } from '@tanstack/react-router';
import { Check, Copy, PenTool, RefreshCw, Sparkles } from 'lucide-react';
import styles from './demo-card.module.scss';
import { supabase } from '../../lib/supabase';
import type { Email } from '../../services/gmailOverServerService';

const cx = (...classes: Array<string | false | null | undefined>) =>
  classes
    .filter(Boolean)
    .map(cls => styles[cls as string])
    .filter(Boolean)
    .join(' ');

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
  selectedSuggestion?: string;
  suggestions?: Array<{
    text: string;
    reason: string;
    confidence: number;
  }>;
}

interface AnalyticsResponse {
  result: ApiCorrectionResult[];
  prompts?: {
    system: string;
    user: string;
  };
}

interface DemoCardProps {
  onCorrectionRequest?: (params: {
    text: string;
    situation: string;
    emailContext?: {
      useEmailHistory: boolean;
      referenceEmails: Email[];
    };
  }) => Promise<AnalyticsResponse>;
  emailContext?: {
    useEmailHistory: boolean;
    referenceEmails: Email[];
  };
  recipient?: string;
  onRecipientChange?: (recipient: string) => void;
  initialEmailText?: string;
  onEmailTextChange?: (text: string) => void;
  onCorrectionsChange?: (corrections: CorrectionSuggestion[]) => void;
  showSignupCTA?: boolean;
  hideRecipientSelector?: boolean;
  showWindowUI?: boolean; // ウィンドウUI（ヘッダー、枠など）を表示するかどうか
}

const DemoCard: React.FC<DemoCardProps> = ({
  onCorrectionRequest,
  emailContext,
  recipient: externalRecipient,
  onRecipientChange,
  initialEmailText,
  onEmailTextChange,
  onCorrectionsChange,
  showSignupCTA = true,
  hideRecipientSelector = false,
  showWindowUI = true, // デフォルトはtrue（トップページ用）
}) => {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [emailText, setEmailText] = useState(
    initialEmailText ??
      t('top.inputSection.sampleText', {
        defaultValue:
          'お世話になっております。\n\nプロジェクトの進捗について報告します。\n今のところ順調に進んでおり、予定通り来週には第一段階が完了する見込みです。\n\nもし追加の要望などありましたら、早めに連絡いただければ幸いです。\n\nよろしくお願いします。',
      })
  );
  // 校正APIを呼び出した時点のテキストを保存（校正結果はこのテキストに基づく）
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [_originalEmailTextForCorrections, setOriginalEmailTextForCorrections] =
    useState('');

  // initialEmailTextが変更されたときにemailTextを更新
  useEffect(() => {
    if (initialEmailText !== undefined && initialEmailText !== emailText) {
      setEmailText(initialEmailText);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialEmailText]);
  const [internalRecipient, setInternalRecipient] = useState('customer');
  const recipient = externalRecipient ?? internalRecipient;
  const setRecipient = onRecipientChange ?? setInternalRecipient;
  const [corrections, setCorrections] = useState<CorrectionSuggestion[]>([]);
  const [activeCorrectionId, setActiveCorrectionId] = useState<string | null>(
    null
  );
  const [isLoading, setIsLoading] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  const [showPromptComingSoon, setShowPromptComingSoon] = useState(false);
  const [popupPosition, setPopupPosition] = useState<{
    top: number;
    left: number;
    maxWidth: number;
  } | null>(null);
  const [isSendingLink, setIsSendingLink] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const highlightLayerRef = useRef<HTMLDivElement>(null);
  const inputWrapperRef = useRef<HTMLDivElement>(null);

  const updatePopupPosition = useCallback(() => {
    if (
      !activeCorrectionId ||
      !highlightLayerRef.current ||
      !inputWrapperRef.current
    ) {
      setPopupPosition(null);
      return;
    }

    const activeMarker = highlightLayerRef.current.querySelector(
      `.${styles['highlight-marker']}.${styles.active}`
    ) as HTMLElement | null;

    if (!activeMarker) {
      setPopupPosition(null);
      return;
    }

    const markerRect = activeMarker.getBoundingClientRect();
    const wrapperRect = inputWrapperRef.current.getBoundingClientRect();

    const horizontalPadding = 12;
    const maxWidth = Math.min(860, window.innerWidth - horizontalPadding * 2);

    // 左右は「デモの入力欄（wrapper）」の中央を基準にする
    const idealCenterX = wrapperRect.left + wrapperRect.width / 2;
    const minCenterX = horizontalPadding + maxWidth / 2;
    const maxCenterX = window.innerWidth - horizontalPadding - maxWidth / 2;
    const clampedCenterX = Math.min(
      Math.max(minCenterX, idealCenterX),
      maxCenterX
    );

    const top = Math.max(12, markerRect.bottom + 10);
    setPopupPosition({ top, left: clampedCenterX, maxWidth });
  }, [activeCorrectionId]);

  const rafIdRef = useRef<number | null>(null);
  const schedulePopupUpdate = useCallback(() => {
    if (rafIdRef.current !== null) return;
    rafIdRef.current = window.requestAnimationFrame(() => {
      rafIdRef.current = null;
      updatePopupPosition();
    });
  }, [updatePopupPosition]);

  // textareaの高さをhighlight-layerの高さに同期する関数
  const syncTextareaHeight = useCallback(() => {
    if (!textareaRef.current || !highlightLayerRef.current) return;

    // requestAnimationFrameを使って次のフレームで確実に高さを再計算
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (!textareaRef.current || !highlightLayerRef.current) return;

        // highlight-layerの高さを取得
        const highlightHeight = highlightLayerRef.current.scrollHeight;

        // textareaの高さを設定（少し余裕を持たせる）
        textareaRef.current.style.height = `${highlightHeight}px`;
      });
    });
  }, []);

  // textareaの高さをhighlight-layerの高さに同期
  useLayoutEffect(() => {
    syncTextareaHeight();
  }, [emailText, corrections, syncTextareaHeight]);

  useLayoutEffect(() => {
    // マーカー描画後に位置計算（ハイライト生成タイミングのズレを吸収）
    const timer = setTimeout(() => {
      updatePopupPosition();
    }, 10);
    return () => clearTimeout(timer);
  }, [updatePopupPosition, emailText, corrections, activeCorrectionId]);

  useEffect(() => {
    if (!activeCorrectionId) return;
    window.addEventListener('resize', schedulePopupUpdate);
    window.addEventListener('scroll', schedulePopupUpdate, { passive: true });
    return () => {
      window.removeEventListener('resize', schedulePopupUpdate);
      window.removeEventListener('scroll', schedulePopupUpdate);
    };
  }, [activeCorrectionId, schedulePopupUpdate]);

  useEffect(() => {
    return () => {
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
      }
    };
  }, []);

  const handleStartFree = async () => {
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      alert(
        t('top.demo.emailRequired', {
          defaultValue: 'メールアドレスを入力してください。',
        })
      );
      return;
    }

    setIsSendingLink(true);
    try {
      const { error } = await supabase.auth.signInWithOtp({
        email: trimmedEmail,
        options: {
          shouldCreateUser: true,
          emailRedirectTo: `${window.location.origin}/confirm-email`,
        },
      });

      if (error) {
        throw error;
      }

      alert(
        t('top.demo.magicLinkSent', {
          defaultValue: 'サインアップ用のリンクをメールで送信しました。',
        })
      );
    } catch (error) {
      console.error('Failed to send signup magic link:', error);
      alert(
        t('top.demo.magicLinkFailed', {
          defaultValue:
            'リンクの送信に失敗しました。時間をおいて再度お試しください。',
        })
      );
    } finally {
      setIsSendingLink(false);
    }
  };

  const processApiResponse = (
    apiResults: ApiCorrectionResult[],
    originalText: string
  ): CorrectionSuggestion[] => {
    const usedPositions = new Set<number>();

    return apiResults
      .map((result, index) => {
        let startIndex = -1;
        let searchStart = 0;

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

        let type: CorrectionSuggestion['type'] = 'word_choice';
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
          startIndex,
          endIndex,
          type,
          suggestions: result.suggestions || [],
        };
      })
      .filter(correction => correction.startIndex >= 0);
  };

  const getSituation = (value: string) => {
    switch (value) {
      case 'superior':
        return 'superior';
      case 'subordinate':
        return 'subordinate';
      case 'customer':
        return 'customer';
      case 'senior':
        return 'senior_colleague';
      case 'professor':
        return 'professor';
      case 'colleague':
      default:
        return 'senior';
    }
  };

  const handleCorrection = async () => {
    if (!emailText.trim()) {
      alert(t('dashboard.errors.emptyText'));
      return;
    }

    setIsLoading(true);

    try {
      let data: AnalyticsResponse;

      if (onCorrectionRequest) {
        // 外部から提供されたAPI呼び出し関数を使用
        data = await onCorrectionRequest({
          text: emailText,
          situation: getSituation(recipient),
          emailContext: emailContext,
        });
      } else {
        // デフォルトのfetchベースの実装（後方互換性のため）
        const apiBaseUrl =
          typeof __API_BASE_URL__ !== 'undefined' ? __API_BASE_URL__ : '/api';
        const apiUrl = `${apiBaseUrl}/analytics`;

        const response = await fetch(apiUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify({
            text: emailText,
            situation: getSituation(recipient),
          }),
        });

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          throw new Error(
            `API呼び出しエラー: ${response.status} - ${errorData.message || 'Unknown error'}`
          );
        }

        data = await response.json();
      }

      if (!data.result || !Array.isArray(data.result)) {
        throw new Error(t('dashboard.errors.invalidResponse'));
      }

      // プロンプトが含まれている場合、ログ出力
      if (data.prompts) {
        console.log('=== System Prompt ===');
        console.log(data.prompts.system);
        console.log('=== End System Prompt ===');
        console.log('=== User Prompt ===');
        console.log(data.prompts.user);
        console.log('=== End User Prompt ===');
      }

      // 校正APIを呼び出した時点のテキストを保存
      setOriginalEmailTextForCorrections(emailText);
      const processedCorrections = processApiResponse(data.result, emailText);
      setCorrections(processedCorrections);
      setShowResults(true);
      // 親コンポーネントに校正結果を通知
      if (onCorrectionsChange) {
        onCorrectionsChange(processedCorrections);
      }
    } catch (error) {
      console.error('校正処理でエラーが発生しました:', error);

      let errorMessage = t('dashboard.errors.correctionError');
      if (error instanceof Error) {
        if (
          error.message.includes('Failed to fetch') ||
          error.message.includes('NetworkError')
        ) {
          errorMessage = t('dashboard.errors.networkError');
        } else if (error.message.includes('API呼び出しエラー')) {
          errorMessage = t('dashboard.errors.serverError');
        } else if (error.message.includes('Service Busy')) {
          errorMessage = t('dashboard.errors.serviceBusy');
        } else if (error.message.includes('Service Configuration Error')) {
          errorMessage = t('dashboard.errors.serviceUnavailable');
        }
      }
      alert(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const acceptSuggestion = (correctionId: string, overrideText?: string) => {
    const targetCorrection = corrections.find(c => c.id === correctionId);
    if (!targetCorrection) return;

    const suggestionText =
      overrideText !== undefined ? overrideText : targetCorrection.suggestion;

    const sortedCorrections = [...corrections].sort(
      (a, b) => a.startIndex - b.startIndex
    );
    let searchIndex = 0;
    let foundIndex = -1;
    let lenToReplace = 0;

    for (const correction of sortedCorrections) {
      const isAccepted = correction.accepted === true;
      const currentText = isAccepted
        ? correction.selectedSuggestion || correction.suggestion
        : correction.original;

      if (correction.original === correction.suggestion) continue;

      const matchIndex = emailText.indexOf(currentText, searchIndex);
      if (matchIndex === -1) continue;

      if (correction.id === correctionId) {
        foundIndex = matchIndex;
        lenToReplace = currentText.length;
        break;
      }

      searchIndex = matchIndex + currentText.length;
    }

    if (foundIndex !== -1) {
      const newText =
        emailText.substring(0, foundIndex) +
        suggestionText +
        emailText.substring(foundIndex + lenToReplace);
      setEmailText(newText);
      if (onEmailTextChange) {
        onEmailTextChange(newText);
      }

      const updatedCorrections = corrections.map(c =>
        c.id === correctionId
          ? {
              ...c,
              accepted: true,
              selectedSuggestion: suggestionText,
            }
          : c
      );
      setCorrections(updatedCorrections);
      // 親コンポーネントに校正結果の変更を通知
      if (onCorrectionsChange) {
        onCorrectionsChange(updatedCorrections);
      }
    }
    setActiveCorrectionId(null);
  };

  const undoCorrection = (correctionId: string) => {
    const targetCorrection = corrections.find(c => c.id === correctionId);
    if (!targetCorrection || !targetCorrection.accepted) return;

    const originalText = targetCorrection.original;

    const sortedCorrections = [...corrections].sort(
      (a, b) => a.startIndex - b.startIndex
    );
    let searchIndex = 0;
    let foundIndex = -1;
    let lenToReplace = 0;

    for (const correction of sortedCorrections) {
      const isAccepted = correction.accepted === true;
      const textToFind = isAccepted
        ? correction.selectedSuggestion || correction.suggestion
        : correction.original;

      if (correction.original === correction.suggestion) continue;

      const matchIndex = emailText.indexOf(textToFind, searchIndex);
      if (matchIndex === -1) continue;

      if (correction.id === correctionId) {
        foundIndex = matchIndex;
        lenToReplace = textToFind.length;
        break;
      }

      searchIndex = matchIndex + textToFind.length;
    }

    if (foundIndex !== -1) {
      const newText =
        emailText.substring(0, foundIndex) +
        originalText +
        emailText.substring(foundIndex + lenToReplace);
      setEmailText(newText);
      if (onEmailTextChange) {
        onEmailTextChange(newText);
      }

      const updatedCorrections = corrections.map(c =>
        c.id === correctionId
          ? {
              ...c,
              accepted: false,
              selectedSuggestion: undefined,
            }
          : c
      );
      setCorrections(updatedCorrections);
      // 親コンポーネントに校正結果の変更を通知
      if (onCorrectionsChange) {
        onCorrectionsChange(updatedCorrections);
      }
    }
    setActiveCorrectionId(null);
  };

  const handleScroll = (e: React.UIEvent<HTMLTextAreaElement>) => {
    const top = e.currentTarget.scrollTop;
    if (highlightLayerRef.current) {
      highlightLayerRef.current.scrollTop = top;
    }
    // テキストエリア内スクロールでもマーカーの画面内位置が変わるため追従
    schedulePopupUpdate();
  };

  const handleCursorKey = () => {
    handleTextareaClick();
  };

  const handleTextareaClick = () => {
    if (!textareaRef.current) return;

    const cursor = textareaRef.current.selectionStart;
    let foundId: string | null = null;

    const sortedCorrections = [...corrections].sort(
      (a, b) => a.startIndex - b.startIndex
    );

    // 現在のテキストで実際の位置を計算
    let offset = 0;
    for (const correction of sortedCorrections) {
      const isAccepted = correction.accepted === true;
      const originalLength = correction.original.length;
      const currentLength = isAccepted
        ? (correction.selectedSuggestion || correction.suggestion).length
        : originalLength;

      // 修正箇所の実際の位置を計算（この時点のoffsetは、この修正より前の差分のみ）
      const actualStart = correction.startIndex + offset;
      const actualEnd = actualStart + currentLength;

      if (cursor >= actualStart && cursor <= actualEnd) {
        foundId = correction.id;
        break;
      }

      // この修正の差分をオフセットに加算（次の修正の計算に使用）
      offset += currentLength - originalLength;
    }

    setActiveCorrectionId(foundId);
  };

  const renderBackdrop = () => {
    const fragments: React.ReactNode[] = [];

    if (corrections.length === 0) {
      fragments.push(<span key="full-text">{emailText}</span>);
    } else {
      const sortedCorrections = [...corrections].sort(
        (a, b) => a.startIndex - b.startIndex
      );
      let lastIndex = 0;
      let searchStart = 0;

      sortedCorrections.forEach(correction => {
        const isAccepted = correction.accepted === true;
        const targetText = isAccepted
          ? correction.selectedSuggestion || correction.suggestion
          : correction.original;

        if (correction.original === correction.suggestion) {
          return;
        }

        const actualIndex = emailText.indexOf(targetText, searchStart);

        if (actualIndex === -1) {
          return;
        }

        if (actualIndex > lastIndex) {
          fragments.push(
            <span key={`text-${lastIndex}`}>
              {emailText.substring(lastIndex, actualIndex)}
            </span>
          );
        }

        const isActive = activeCorrectionId === correction.id;

        fragments.push(
          <span
            key={correction.id}
            className={cx(
              'highlight-marker',
              isActive && 'active',
              isAccepted && 'accepted'
            )}
            onClick={e => {
              e.stopPropagation();
              setActiveCorrectionId(correction.id);
            }}
            style={{ cursor: 'pointer' }}
          >
            {targetText}
          </span>
        );

        lastIndex = actualIndex + targetText.length;
        searchStart = lastIndex;
      });

      if (lastIndex < emailText.length) {
        fragments.push(
          <span key={`text-${lastIndex}`}>
            {emailText.substring(lastIndex)}
          </span>
        );
      }
    }

    if (emailText.endsWith('\n')) {
      fragments.push(<br key="trailing-break" />);
    }

    return (
      <div
        ref={highlightLayerRef}
        className={cx('demo-highlight-layer')}
        aria-hidden="true"
      >
        {fragments}
      </div>
    );
  };

  const getActiveCorrection = () =>
    corrections.find(c => c.id === activeCorrectionId);

  return (
    <div className={cx('hero-demo')}>
      <div className={cx('demo-card-container')}>
        <div className={cx('demo-card', showWindowUI && 'email-window')}>
          {showWindowUI && (
            <div className={cx('email-window-header')}>
              <div className={cx('window-controls')}>
                <div className={cx('control', 'red')}></div>
                <div className={cx('control', 'yellow')}></div>
                <div className={cx('control', 'green')}></div>
              </div>
              <div className={cx('window-title')}>
                {t('top.demo.windowTitle', {
                  defaultValue: '無料でお試し - New Message',
                })}
              </div>
            </div>
          )}
          {!hideRecipientSelector && (
            <div className={cx('email-meta-area')}>
              <div className={cx('meta-row')}>
                <span className={cx('meta-label')}>
                  {t('top.demo.toLabel', { defaultValue: 'To:' })}
                </span>
                <div className={cx('meta-content')}>
                  <select
                    id="demo-recipient"
                    value={recipient}
                    onChange={e => setRecipient(e.target.value)}
                    className={cx('meta-select')}
                  >
                    <option value="colleague">
                      {t('dashboard.inputSection.recipientOptions.colleague')}
                    </option>
                    <option value="superior">
                      {t('dashboard.inputSection.recipientOptions.superior')}
                    </option>
                    <option value="subordinate">
                      {t('dashboard.inputSection.recipientOptions.subordinate')}
                    </option>
                    <option value="customer">
                      {t('dashboard.inputSection.recipientOptions.customer')}
                    </option>
                    <option value="senior">
                      {t('dashboard.inputSection.recipientOptions.senior')}
                    </option>
                    <option value="professor">
                      {t('dashboard.inputSection.recipientOptions.professor')}
                    </option>
                  </select>
                  {showSignupCTA && (
                    <div className={cx('recipient-login-hint')}>
                      <a
                        href="/login"
                        onClick={e => {
                          e.preventDefault();
                          navigate({ to: '/login' });
                        }}
                      >
                        {t('top.inputSection.loginPrompt')}
                      </a>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          <div ref={inputWrapperRef} className={cx('demo-input-wrapper')}>
            {renderBackdrop()}
            <textarea
              ref={textareaRef}
              value={emailText}
              onChange={e => {
                const newValue = e.target.value;
                setEmailText(newValue);
                if (onEmailTextChange) {
                  onEmailTextChange(newValue);
                }
                // onChangeの後にも高さを再計算
                setTimeout(syncTextareaHeight, 0);
              }}
              onInput={syncTextareaHeight}
              onPaste={() => {
                // ペースト後に高さを再計算（ペースト内容が反映されるのを待つ）
                requestAnimationFrame(() => {
                  requestAnimationFrame(() => {
                    syncTextareaHeight();
                  });
                });
              }}
              onKeyDown={e => {
                // エンターキーを押したときに高さを再計算
                if (e.key === 'Enter') {
                  // 改行が反映されるのを待ってから高さを再計算
                  requestAnimationFrame(() => {
                    requestAnimationFrame(() => {
                      syncTextareaHeight();
                    });
                  });
                }
              }}
              onScroll={handleScroll}
              onClick={handleTextareaClick}
              onKeyUp={handleCursorKey}
              placeholder={t('top.inputSection.emailBodyPlaceholder')}
              className={cx('demo-textarea')}
            />

            {activeCorrectionId &&
              getActiveCorrection() &&
              createPortal(
                <>
                  <div
                    className={cx('correction-popup-overlay')}
                    onClick={() => {
                      setActiveCorrectionId(null);
                    }}
                  />
                  <div
                    className={cx('correction-popup-container')}
                    style={{
                      top: popupPosition ? `${popupPosition.top}px` : undefined,
                      left: popupPosition
                        ? `${popupPosition.left}px`
                        : undefined,
                      maxWidth: popupPosition
                        ? `${popupPosition.maxWidth}px`
                        : undefined,
                      visibility: popupPosition ? 'visible' : 'hidden',
                    }}
                  >
                    <div className={cx('correction-detail-card')}>
                      <button
                        className={cx('correction-close-btn')}
                        onClick={e => {
                          e.stopPropagation();
                          setActiveCorrectionId(null);
                        }}
                        aria-label={t('top.demo.close', {
                          defaultValue: 'Close',
                        })}
                      >
                        ×
                      </button>
                      {(() => {
                        const correction = getActiveCorrection()!;
                        return (
                          <>
                            <div className={cx('diff-view')}>
                              <span className={cx('diff-original')}>
                                {correction.original}
                              </span>
                              <span className={cx('diff-arrow')}>→</span>
                              <span className={cx('diff-suggestion')}>
                                {correction.suggestion}
                              </span>
                            </div>

                            <div className={cx('correction-explanation')}>
                              {correction.reason}
                            </div>

                            <div className={cx('correction-card-actions')}>
                              <button
                                className={cx(
                                  'use-suggestion-btn',
                                  correction.accepted &&
                                    correction.selectedSuggestion ===
                                      correction.suggestion &&
                                    'accepted'
                                )}
                                disabled={
                                  correction.accepted &&
                                  correction.selectedSuggestion ===
                                    correction.suggestion
                                }
                                onClick={() => {
                                  acceptSuggestion(
                                    correction.id,
                                    correction.suggestion
                                  );
                                }}
                              >
                                {correction.accepted &&
                                correction.selectedSuggestion ===
                                  correction.suggestion
                                  ? t('top.demo.applied', {
                                      defaultValue: 'Applied',
                                    })
                                  : t('top.demo.useSuggestion', {
                                      defaultValue: 'Use this suggestion',
                                    })}
                              </button>
                              {correction.accepted && (
                                <button
                                  className={cx('undo-correction-btn')}
                                  onClick={() => undoCorrection(correction.id)}
                                >
                                  {t('top.demo.undo', { defaultValue: 'Undo' })}
                                </button>
                              )}
                            </div>

                            {correction.suggestions &&
                              correction.suggestions.length > 0 && (
                                <div className={cx('other-suggestions-list')}>
                                  {correction.suggestions.map((s, idx) => {
                                    const isSelected =
                                      correction.accepted &&
                                      correction.selectedSuggestion === s.text;
                                    return (
                                      <button
                                        key={idx}
                                        className={cx(
                                          'other-suggestion-item',
                                          isSelected && 'selected'
                                        )}
                                        onClick={() => {
                                          acceptSuggestion(
                                            correction.id,
                                            s.text
                                          );
                                        }}
                                      >
                                        <div
                                          className={cx(
                                            'other-suggestion-icon'
                                          )}
                                        >
                                          <Check
                                            size={14}
                                            className={cx(
                                              'other-suggestion-check'
                                            )}
                                          />
                                        </div>
                                        <div
                                          className={cx(
                                            'other-suggestion-content'
                                          )}
                                        >
                                          <span
                                            className={cx(
                                              'other-suggestion-title'
                                            )}
                                          >
                                            {s.text}
                                          </span>
                                          <span
                                            className={cx(
                                              'other-suggestion-desc'
                                            )}
                                          >
                                            {s.reason}
                                          </span>
                                        </div>
                                      </button>
                                    );
                                  })}
                                </div>
                              )}

                            <div
                              className={cx('manual-edit-container')}
                              style={{ marginTop: '0.75rem' }}
                            >
                              <input
                                type="text"
                                className={cx('manual-edit-input')}
                                placeholder={t('top.demo.manualPlaceholder', {
                                  defaultValue:
                                    'Add your own edit (coming soon)',
                                })}
                                readOnly
                                style={{
                                  cursor: 'not-allowed',
                                  background: '#f1f5f9',
                                  width: '100%',
                                  padding: '0.6rem',
                                  boxSizing: 'border-box',
                                  border: '1px solid #e2e8f0',
                                  borderRadius: '6px',
                                  fontSize: '0.9rem',
                                }}
                                title={t('top.demo.manualTitle', {
                                  defaultValue:
                                    'Please edit directly in the textarea',
                                })}
                              />
                            </div>
                          </>
                        );
                      })()}
                    </div>
                  </div>
                </>,
                document.body
              )}
          </div>

          <div className={cx('demo-card-footer')}>
            <div className={cx('footer-left')}>
              <div className={cx('tooltip-wrapper')}>
                <button
                  className={cx('copy-btn-white')}
                  onMouseEnter={() => setShowPromptComingSoon(true)}
                  onMouseLeave={() => setShowPromptComingSoon(false)}
                  onClick={e => e.preventDefault()}
                >
                  <PenTool size={16} className={cx('copy-icon')} />
                  <span>
                    {t('top.demo.generateFromPrompt', {
                      defaultValue: 'Generate from prompt',
                    })}
                  </span>
                </button>
                {showPromptComingSoon && (
                  <div className={cx('custom-tooltip')}>
                    {t('top.demo.comingSoon', { defaultValue: 'Coming soon!' })}
                  </div>
                )}
              </div>
              <button
                className={cx('copy-btn-white')}
                onClick={() => {
                  navigator.clipboard.writeText(emailText);
                  setIsCopied(true);
                  setTimeout(() => setIsCopied(false), 8000);
                }}
                title={t('top.results.finalResult.copyButton')}
              >
                {isCopied ? (
                  <Check size={16} className={cx('copy-icon')} />
                ) : (
                  <Copy size={16} className={cx('copy-icon')} />
                )}
                <span>
                  {isCopied
                    ? t('top.demo.copied', { defaultValue: 'Copied' })
                    : t('top.demo.copy', { defaultValue: 'Copy' })}
                </span>
              </button>
            </div>
            <div className={cx('footer-right')}>
              <button
                className={cx(
                  'demo-correct-button',
                  emailText.trim() && 'active'
                )}
                onClick={handleCorrection}
                disabled={isLoading || !emailText.trim()}
              >
                {isLoading ? (
                  <>
                    <span className={cx('demo-loading-spinner')}></span>
                    {t('top.inputSection.analyzing')}
                  </>
                ) : (
                  <>
                    {showResults ? (
                      <RefreshCw size={16} className={cx('btn-icon')} />
                    ) : (
                      <Sparkles size={16} className={cx('btn-icon')} />
                    )}
                    <span>
                      {showResults
                        ? t('top.demo.recorrect', {
                            defaultValue: 'Re-run proofreading',
                          })
                        : t('top.demo.correct', { defaultValue: 'Proofread' })}
                    </span>
                  </>
                )}
              </button>
            </div>
          </div>

          {showResults && corrections.length === 0 && (
            <div className={cx('demo-no-corrections')}>
              {t('landing.demo.noCorrections')}
            </div>
          )}

          {showResults && showSignupCTA && (
            <div className={cx('demo-advanced-cta')}>
              <div className={cx('advanced-cta-content')}>
                <h4>{t('top.advancedCta.title')}</h4>
                <p>{t('top.advancedCta.description')}</p>
              </div>
              <div className={cx('email-input-group')}>
                <input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder={t('landing.hero.emailPlaceholder')}
                  className={cx('hero-email-input')}
                />
                <button
                  className={cx('hero-cta-button')}
                  onClick={handleStartFree}
                  disabled={!email.trim() || isSendingLink}
                >
                  {isSendingLink
                    ? t('top.demo.sendingLink', { defaultValue: '送信中...' })
                    : t('landing.hero.ctaButton')}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {showResults && showSignupCTA && (
        <p className={cx('ai-disclaimer')}>
          {t('top.demo.aiDisclaimer', {
            defaultValue:
              '生成AIは不正確な回答を生成することがあるため、重要な情報は自身で再確認するようにしてください。',
          })}
        </p>
      )}
    </div>
  );
};

export default DemoCard;
