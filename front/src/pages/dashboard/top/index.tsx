import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from '@tanstack/react-router';
import '../../../App.css';
import {
  type Email,
  type EmailMetadata,
} from '../../../services/gmailOverServerService';
import EmailEditor from '../../../components/editor/EmailEditor';
import EmailSelectModal from '../../../components/editor/EmailSelectModal';
import RecipientSelectModal from '../../../components/editor/RecipientSelectModal';
import ReplyCreateModal from '../../../components/editor/ReplyCreateModal';
import { useOriginalQuery } from '../../../hooks/useOriginalQuery';
import type { Profile, BasicProfileType } from '../../../types/profile';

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

interface CallbackResponse {
  emails: {
    id: string;
    subject: string;
    body: string;
    sender: string;
    recipient: string;
    date: string;
    metadata?: EmailMetadata;
  }[];
}

const DashboardTop = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [emailText, setEmailText] = useState('');

  // メール取得をページ内のローカルステートで管理
  const [emails, setEmails] = useState<Email[]>([]);
  const [isLoadingEmails, setIsLoadingEmails] = useState(false);

  const { get, post } = useOriginalQuery();
  const emailQuery = get<CallbackResponse>(
    ['dashboard', 'emails'],
    '/api/v1/user/google/email'
  );

  // 校正APIリクエスト用の型定義
  interface AnalyticsWithContextRequest {
    body: string;
    threadId: string | null;
    recipientId: string | null;
    recipientEmail: string | null;
    recipientBasicType: string | null;
  }

  interface AnalyticsWithContextResponse {
    result: ApiCorrectionResult[];
    prompts?: {
      system: string;
      user: string;
    };
  }

  const { mutate: sendAnalyticsRequest, isPending: isSendingAnalytics } = post<
    AnalyticsWithContextResponse,
    AnalyticsWithContextRequest
  >('/api/v1/user/analyticsWithContext');

  // メールデータをローカルステートに同期
  useEffect(() => {
    if (emailQuery.data?.emails) {
      const mappedEmails = emailQuery.data.emails.map(email => ({
        ...email,
        category: 'unspecified' as const,
        tone: 'unspecified' as const,
      }));
      setEmails(mappedEmails);
    } else if (emailQuery.isError) {
      setEmails([]);
    }
    setIsLoadingEmails(emailQuery.isLoading);
  }, [emailQuery.data, emailQuery.isLoading, emailQuery.isError]);

  // ページアンマウント時にステートをクリア（ログアウト時など）
  useEffect(() => {
    return () => {
      setEmails([]);
      setSelectedEmail(null);
      setIsLoadingEmails(false);
    };
  }, []);

  const [selectedEmail, setSelectedEmail] = useState<Email | null>(null);
  // 宛先選択の状態管理（プロフィール全体を保存）
  const [selectedRecipient, setSelectedRecipient] = useState<Profile | null>(
    null
  );
  const [isRecipientSelectModalOpen, setIsRecipientSelectModalOpen] =
    useState(false);
  // 返信作成の状態管理
  const [isReplyCreateModalOpen, setIsReplyCreateModalOpen] = useState(false);
  const [selectedEmailForReply, setSelectedEmailForReply] =
    useState<Email | null>(null);
  const [isEmailSelectModalOpenForReply, setIsEmailSelectModalOpenForReply] =
    useState(false);
  // 校正結果の状態管理
  const [corrections, setCorrections] = useState<CorrectionSuggestion[]>([]);
  // 校正APIを呼び出した時点のテキストを保存（校正結果はこのテキストに基づく）
  const [
    _originalEmailTextForCorrections,
    _setOriginalEmailTextForCorrections,
  ] = useState('');
  // 未使用変数の警告を抑制（将来使用予定）
  void _originalEmailTextForCorrections;
  void _setOriginalEmailTextForCorrections;

  // APIレスポンスをCorrectionSuggestion配列に変換する関数
  const processApiResponse = useCallback(
    (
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

          const endIndex =
            startIndex >= 0 ? startIndex + result.text.length : -1;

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
    },
    []
  );

  return (
    <div className="app">
      <main className="main-content">
        {/* メール文章入力セクション */}
        <section className="input-section">
          <EmailEditor
            emailText={emailText}
            onEmailTextChange={setEmailText}
            isLoading={isSendingAnalytics}
            corrections={corrections}
            onCorrectionsChange={setCorrections}
            onCorrect={() => {
              if (!emailText.trim()) {
                return;
              }

              // 校正APIを呼び出した時点のテキストを保存（将来の機能拡張用）
              // _setOriginalEmailTextForCorrections(emailText);

              // プロフィールの種類に応じてrecipientId、recipientEmail、recipientBasicTypeを設定
              const isHistoryProfile =
                selectedRecipient?.type === 'history' ||
                selectedRecipient?.id?.startsWith('history-');
              let recipientId: string | null = null;
              let recipientEmail: string | null = null;
              let recipientBasicType: BasicProfileType | null = null;

              if (selectedRecipient) {
                if (isHistoryProfile && selectedRecipient.email) {
                  // 受信履歴からの場合はメールアドレスのみを送る
                  recipientEmail = selectedRecipient.email;
                } else if (
                  selectedRecipient.type === 'custom' &&
                  selectedRecipient.id
                ) {
                  // カスタムプロフィールの場合はprofileIdを送る
                  recipientId = selectedRecipient.id;
                  if (selectedRecipient.email) {
                    recipientEmail = selectedRecipient.email;
                  }
                } else if (
                  selectedRecipient.type === 'basic' &&
                  selectedRecipient.relationship
                ) {
                  // 基本プロフィールの場合は関係性をrecipientBasicTypeに送る（BasicProfileTypeに一致する場合のみ）
                  const basicProfileTypes: BasicProfileType[] = [
                    'colleague',
                    'superior',
                    'subordinate',
                    'customer',
                    'senior',
                    'professor',
                  ];
                  if (
                    basicProfileTypes.includes(
                      selectedRecipient.relationship as BasicProfileType
                    )
                  ) {
                    recipientBasicType =
                      selectedRecipient.relationship as BasicProfileType;
                  }
                } else if (selectedRecipient.email) {
                  // その他の場合はメールアドレスを送る
                  recipientEmail = selectedRecipient.email;
                }
              }

              sendAnalyticsRequest(
                {
                  body: emailText,
                  threadId: selectedEmail?.id || null,
                  recipientId,
                  recipientEmail,
                  recipientBasicType,
                },
                {
                  onSuccess: data => {
                    console.log('校正リクエストが送信されました:', data);

                    // プロンプトが含まれている場合、ログ出力
                    if (data.prompts) {
                      console.log('=== System Prompt ===');
                      console.log(data.prompts.system);
                      console.log('=== End System Prompt ===');
                      console.log('=== User Prompt ===');
                      console.log(data.prompts.user);
                      console.log('=== End User Prompt ===');
                    }

                    if (data.result && Array.isArray(data.result)) {
                      const processedCorrections = processApiResponse(
                        data.result,
                        emailText
                      );
                      setCorrections(processedCorrections);
                    } else {
                      console.warn('校正レスポンスの形式が不正です:', data);
                      setCorrections([]);
                    }
                  },
                  onError: error => {
                    console.error('校正リクエストの送信に失敗しました:', error);
                    alert(
                      t('dashboard.errors.correctionRequestFailed') ||
                        '校正リクエストの送信に失敗しました'
                    );
                    setCorrections([]);
                  },
                }
              );
            }}
            onCopy={() => {
              navigator.clipboard.writeText(emailText);
            }}
            onSelectEmail={(email: Email | null) => {
              // 選択されたメールをステートに保持
              setSelectedEmail(email);
            }}
            emails={emails}
            selectedEmail={selectedEmail}
            selectedRecipient={
              selectedRecipient
                ? selectedRecipient.email ||
                  selectedRecipient.name ||
                  selectedRecipient.relationship ||
                  null
                : null
            }
            onSelectRecipientChange={value => {
              // 選択解除の場合（nullが渡された場合）
              if (value === null) {
                setSelectedRecipient(null);
              }
              // その他の変更はRecipientSelectModalから行うため無視
            }}
            isLoadingEmails={isLoadingEmails}
            onNavigateToGoogleAuth={() => {
              navigate({ to: '/google/auth' });
            }}
            onSelectRecipient={() => {
              setIsRecipientSelectModalOpen(true);
            }}
            onGenerateFromPrompt={() => {
              // TODO: プロンプトから生成ロジックを実装
              console.log('プロンプトから生成ボタンがクリックされました');
            }}
            onCreateReply={() => {
              // 返信作成用のメール選択モーダルを開く
              setIsEmailSelectModalOpenForReply(true);
            }}
            onSelectTemplate={template => {
              // TODO: テンプレート選択ロジックを実装
              setEmailText(template);
            }}
          />
        </section>

        {/* インライン校正結果セクションはDemoCardが表示するため削除 */}
        {/* 既存の校正結果表示セクションはDemoCardに統合されました */}
      </main>

      {/* 宛先選択モーダル */}
      <RecipientSelectModal
        isOpen={isRecipientSelectModalOpen}
        emails={emails}
        onClose={() => setIsRecipientSelectModalOpen(false)}
        onSelect={profile => {
          // プロフィール全体を保存
          setSelectedRecipient(profile);
        }}
        onNavigateToGoogleAuth={() => {
          navigate({ to: '/google/auth' });
        }}
      />

      {/* 返信作成用のメール選択モーダル */}
      <EmailSelectModal
        isOpen={isEmailSelectModalOpenForReply}
        emails={emails}
        onClose={() => setIsEmailSelectModalOpenForReply(false)}
        onSelect={email => {
          // 選択されたメールを保存して返信作成モーダルを開く
          setSelectedEmailForReply(email);
          setIsEmailSelectModalOpenForReply(false);
          setIsReplyCreateModalOpen(true);
        }}
        onNavigateToGoogleAuth={() => {
          navigate({ to: '/google/auth' });
        }}
      />

      {/* 返信作成モーダル */}
      <ReplyCreateModal
        isOpen={isReplyCreateModalOpen}
        email={selectedEmailForReply}
        emails={emails}
        onClose={() => {
          setIsReplyCreateModalOpen(false);
          setSelectedEmailForReply(null);
        }}
        onUseReply={replyBody => {
          // 生成された返信本文をEmailEditorに設定
          setEmailText(replyBody);
        }}
      />
    </div>
  );
};

export default DashboardTop;
