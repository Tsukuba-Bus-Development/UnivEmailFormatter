import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import type { Email, EmailMetadata } from '../../services/gmailOverServerService';
import { useOriginalQuery } from '../../hooks/useOriginalQuery';
import styles from './ReplyCreateModal.module.scss';

const cx = (...classes: Array<string | false | null | undefined>) =>
  classes
    .filter(Boolean)
    .map(cls => styles[cls as string])
    .filter(Boolean)
    .join(' ');

interface ReplyCreateModalProps {
  isOpen: boolean;
  email: Email | null;
  emails: Email[];
  onClose: () => void;
  onUseReply: (replyBody: string) => void;
}

// 件名からスレッドプレフィックスを除去して正規化
const normalizeSubject = (subject: string): string => {
  // Re:, Re: , Fw:, Fwd:, などのプレフィックスを除去
  const prefixes = /^(Re|Fw|Fwd):\s*/i;
  let normalized = subject.trim();
  while (prefixes.test(normalized)) {
    normalized = normalized.replace(prefixes, '').trim();
  }
  return normalized;
}

// 送信者名を抽出（メールアドレスから名前を抽出）
const extractSenderName = (sender: string): string => {
  // "名前 <email@example.com>" 形式から名前を抽出
  const match = sender.match(/^(.+?)\s*<.+>$/);
  if (match) {
    return match[1].trim();
  }
  // メールアドレスのみの場合は、@の前の部分を返す
  if (sender.includes('@')) {
    return sender.split('@')[0];
  }
  return sender;
};

// シンプルな返信本文テンプレートを生成
const generateFallbackReply = ({
  email,
  summary,
  points,
  qa,
  actions,
  tone,
  additionalMessage,
}: {
  email: Email;
  summary?: string | null;
  points?: string[];
  qa?: Array<{ question: string; answer?: string }>;
  actions?: string[];
  tone?: string | null;
  additionalMessage?: string;
}): string => {
  const senderName = extractSenderName(email.sender);
  const sections: string[] = [];

  sections.push(`お世話になっております。${senderName}です。`);

  if (summary) {
    sections.push(summary);
  }

  if (points && points.length > 0) {
    sections.push(
      ['返信で触れるべきポイント:', ...points.map(p => `・${p}`)].join('\n')
    );
  }

  if (qa && qa.length > 0) {
    sections.push(
      [
        'ご質問への回答:',
        ...qa.map(item =>
          item.answer
            ? `Q: ${item.question}\nA: ${item.answer}`
            : `Q: ${item.question}`
        ),
      ].join('\n')
    );
  }

  if (actions && actions.length > 0) {
    sections.push(['言及するアクション:', ...actions.map(a => `・${a}`)].join('\n'));
  }

  if (tone) {
    sections.push(`トーン: ${tone}`);
  }

  if (additionalMessage?.trim()) {
    sections.push(additionalMessage.trim());
  }

  sections.push('以上、よろしくお願いいたします。');

  return sections.join('\n\n');
};

type GenerateReplyRequest = {
  email: {
    subject: string;
    body: string;
    sender: string;
    recipient: string;
    date: string;
  };
  metadata?: Email['metadata'];
  answers?: string[];
  additionalMessage?: string;
};

type GenerateReplyResponse = {
  replyBody: string;
};

const ReplyCreateModal: React.FC<ReplyCreateModalProps> = ({
  isOpen,
  email,
  emails,
  onClose,
  onUseReply,
}) => {
  const { t } = useTranslation();
  const { post } = useOriginalQuery();

  const [replyBody, setReplyBody] = useState('');
  const [additionalNotes, setAdditionalNotes] = useState('');
  const [questionAnswers, setQuestionAnswers] = useState<string[]>([]);

  const generateReplyMutation = post<GenerateReplyResponse, GenerateReplyRequest>(
    '/api/v1/user/genReplay'
  );
  const isGenerating = generateReplyMutation.isPending;

  // 選択されたメールと同じスレッド内の最新メールを取得
  const latestEmailInThread = useMemo(() => {
    if (!email) return null;

    const normalizedSubject = normalizeSubject(email.subject);
    
    // 同じスレッド（同じ正規化された件名）のメールをフィルタリング
    const threadEmails = emails.filter(e => 
      normalizeSubject(e.subject) === normalizedSubject
    );

    if (threadEmails.length === 0) return email;

    // 日付順にソート（新しい順）
    const sortedEmails = threadEmails.sort((a, b) => {
      const dateA = new Date(a.date).getTime();
      const dateB = new Date(b.date).getTime();
      return dateB - dateA;
    });

    // 最新のメールを返す
    return sortedEmails[0];
  }, [email, emails]);

  // 最新メールのメタデータを使用（should_replyとshould_reply_contentsのみ）
  const metadataToUse = useMemo<EmailMetadata | null>(() => {
    const metadata = latestEmailInThread?.metadata;
    if (!metadata) return null;

    return {
      ...metadata,
      // 最新メールのshould_replyとshould_reply_contentsを使用
      should_reply: metadata.should_reply ?? null,
      should_reply_contents: metadata.should_reply_contents ?? null,
    };
  }, [latestEmailInThread]);

  const questionsToAnswer = useMemo(
    () => metadataToUse?.should_reply_contents?.questions_to_answer ?? [],
    [metadataToUse]
  );

  // メールが変更されたら入力をリセット
  useEffect(() => {
    if (email && isOpen) {
      setReplyBody('');
      setAdditionalNotes('');
      setQuestionAnswers(
        questionsToAnswer && questionsToAnswer.length > 0
          ? questionsToAnswer.map(() => '')
          : []
      );
    }
  }, [email, isOpen, questionsToAnswer]);

  // 返信本文を生成
  const handleGenerateReply = () => {
    if (!email) return;
    generateReplyMutation
      .mutateAsync({
        email: {
          subject: email.subject,
          body: email.body,
          sender: email.sender,
          recipient: email.recipient,
          date: email.date,
        },
        metadata: metadataToUse ?? undefined,
        answers: questionAnswers,
        additionalMessage: additionalNotes,
      })
      .then(res => {
        if (res.replyBody) {
          setReplyBody(res.replyBody);
        } else {
          const fallback = generateFallbackReply({
            email,
            summary: metadataToUse?.summary,
            points: metadataToUse?.should_reply_contents?.points || [],
            qa: questionsToAnswer.map((q, idx) => ({
              question: q,
              answer: questionAnswers[idx],
            })),
            actions: metadataToUse?.should_reply_contents?.actions_to_mention || [],
            tone: metadataToUse?.should_reply_contents?.tone,
            additionalMessage: additionalNotes,
          });
          setReplyBody(fallback);
        }
      })
      .catch(err => {
        console.error('返信生成に失敗しました:', err);
        alert(t('dashboard.replyCreateModal.generateFailed'));
        const fallback = generateFallbackReply({
          email,
          summary: metadataToUse?.summary,
          points: metadataToUse?.should_reply_contents?.points || [],
          qa: questionsToAnswer.map((q, idx) => ({
            question: q,
            answer: questionAnswers[idx],
          })),
          actions: metadataToUse?.should_reply_contents?.actions_to_mention || [],
          tone: metadataToUse?.should_reply_contents?.tone,
          additionalMessage: additionalNotes,
        });
        setReplyBody(fallback);
      });
  };

  // 返信本文を使用
  const handleUseReply = () => {
    if (replyBody.trim()) {
      onUseReply(replyBody);
      onClose();
    }
  };

  if (!isOpen || !email) {
    return null;
  }

  const senderName = extractSenderName(email.sender);

  return createPortal(
    <>
      <div
        className={cx('modal-overlay')}
        onClick={onClose}
        aria-hidden="true"
      />
      <div className={cx('modal-container')}>
        <div className={cx('modal-card')}>
          <div className={cx('modal-header')}>
            <h2 className={cx('modal-title')}>
              {t('dashboard.replyCreateModal.title')}
            </h2>
            <button
              className={cx('close-button')}
              onClick={onClose}
              aria-label={t('common.close')}
            >
              <X size={20} />
            </button>
          </div>

          <div className={cx('modal-content')}>
            {/* 元のメール情報 */}
            <div className={cx('original-email-section')}>
              <h3 className={cx('section-title')}>
                {t('dashboard.replyCreateModal.originalEmail')}
              </h3>
              <div className={cx('email-info')}>
                <div className={cx('info-row')}>
                  <span className={cx('info-label')}>
                    {t('dashboard.replyCreateModal.sender')}:
                  </span>
                  <span className={cx('info-value')}>{senderName}</span>
                </div>
                <div className={cx('info-row')}>
                  <span className={cx('info-label')}>
                    {t('dashboard.replyCreateModal.subject')}:
                  </span>
                  <span className={cx('info-value')}>
                    {email.subject || t('dashboard.emailSelectModal.noSubject')}
                  </span>
                </div>
                <div className={cx('info-row', 'summary-row')}>
                  <span className={cx('info-label')}>
                    {t('dashboard.replyCreateModal.summary')}:
                  </span>
                  <div className={cx('email-summary')}>
                    {email.metadata?.summary || '-'}
                  </div>
                </div>
                <div className={cx('info-row', 'should-reply-row')}>
                  <span className={cx('info-label')}>
                    {t('dashboard.replyCreateModal.instructions')}
                  </span>
                  <div className={cx('should-reply-content')}>
                    {metadataToUse?.should_reply_contents ? (
                      <div className={cx('instruction-list')}>
                        {metadataToUse.should_reply_contents.points &&
                          metadataToUse.should_reply_contents.points.length > 0 && (
                            <div className={cx('instruction-block')}>
                              <div className={cx('instruction-label')}>
                                {t('dashboard.replyCreateModal.points')}
                              </div>
                              <ul className={cx('instruction-items')}>
                                {metadataToUse.should_reply_contents.points.map(point => (
                                  <li key={point}>{point}</li>
                                ))}
                              </ul>
                            </div>
                          )}
                        {metadataToUse.should_reply_contents.actions_to_mention &&
                          metadataToUse.should_reply_contents.actions_to_mention.length >
                            0 && (
                            <div className={cx('instruction-block')}>
                              <div className={cx('instruction-label')}>
                                {t('dashboard.replyCreateModal.actionsToMention')}
                              </div>
                              <ul className={cx('instruction-items')}>
                                {metadataToUse.should_reply_contents.actions_to_mention.map(
                                  action => (
                                    <li key={action}>{action}</li>
                                  )
                                )}
                              </ul>
                            </div>
                          )}
                        {metadataToUse.should_reply_contents.questions_to_answer &&
                          metadataToUse.should_reply_contents.questions_to_answer.length >
                            0 && (
                            <div className={cx('instruction-block')}>
                              <div className={cx('instruction-label')}>
                                {t('dashboard.replyCreateModal.questionsToAnswer')}
                              </div>
                              <ul className={cx('instruction-items')}>
                                {metadataToUse.should_reply_contents.questions_to_answer.map(
                                  question => (
                                    <li key={question}>{question}</li>
                                  )
                                )}
                              </ul>
                            </div>
                          )}
                        {metadataToUse.should_reply_contents.tone && (
                          <div className={cx('instruction-block')}>
                            <div className={cx('instruction-label')}>
                              {t('dashboard.replyCreateModal.tone')}
                            </div>
                            <div className={cx('instruction-text')}>
                              {metadataToUse.should_reply_contents.tone}
                            </div>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className={cx('should-reply-content', 'not-needed')}>
                        {t('dashboard.replyCreateModal.noInstructions')}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* 質問への回答エリア */}
            {questionsToAnswer.length > 0 && (
              <div className={cx('questions-section')}>
                <h3 className={cx('section-title')}>
                  {t('dashboard.replyCreateModal.answers')}
                </h3>
                <div className={cx('questions-list')}>
                  {questionsToAnswer.map((question, index) => (
                    <div key={question} className={cx('question-item')}>
                      <div className={cx('question-label')}>{question}</div>
                      <textarea
                        className={cx('question-input')}
                        value={questionAnswers[index] ?? ''}
                        onChange={e => {
                          const next = [...questionAnswers];
                          next[index] = e.target.value;
                          setQuestionAnswers(next);
                        }}
                        placeholder={t('dashboard.replyCreateModal.answerPlaceholder')}
                        rows={3}
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 追記事項 */}
            <div className={cx('questions-section')}>
              <h3 className={cx('section-title')}>
                {t('dashboard.replyCreateModal.additionalNotes')}
              </h3>
              <textarea
                className={cx('questions-textarea')}
                value={additionalNotes}
                onChange={e => setAdditionalNotes(e.target.value)}
                placeholder={t('dashboard.replyCreateModal.additionalNotesPlaceholder')}
                rows={4}
              />
            </div>

            {/* 返信本文エリア */}
            <div className={cx('reply-section')}>
              <div className={cx('reply-header')}>
                <h3 className={cx('section-title')}>
                  {t('dashboard.replyCreateModal.replyBody')}
                </h3>
                <button
                  type="button"
                  className={cx('generate-button')}
                  onClick={handleGenerateReply}
                  disabled={isGenerating}
                >
                  {isGenerating
                    ? t('dashboard.replyCreateModal.generating')
                    : t('dashboard.replyCreateModal.generateReply')}
                </button>
              </div>
              <textarea
                className={cx('reply-textarea')}
                value={replyBody}
                onChange={e => setReplyBody(e.target.value)}
                placeholder={t('dashboard.replyCreateModal.replyBody')}
                rows={10}
              />
            </div>
          </div>

          {/* アクションボタン */}
          <div className={cx('modal-footer')}>
            <button
              type="button"
              className={cx('cancel-button')}
              onClick={onClose}
            >
              {t('dashboard.replyCreateModal.cancel')}
            </button>
            <button
              type="button"
              className={cx('use-button')}
              onClick={handleUseReply}
              disabled={!replyBody.trim()}
            >
              {t('dashboard.replyCreateModal.useReply')}
            </button>
          </div>
        </div>
      </div>
    </>,
    document.body
  );
};

export default ReplyCreateModal;
