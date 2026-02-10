import React, { useMemo, useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { X, Search } from 'lucide-react';
import type { Email } from '../../services/gmailOverServerService';
import { useOriginalQuery } from '../../hooks/useOriginalQuery';
import Button from '../common/Button/Button';
import styles from './EmailSelectModal.module.scss';

const cx = (...classes: Array<string | false | null | undefined>) =>
  classes
    .filter(Boolean)
    .map(cls => styles[cls as string])
    .filter(Boolean)
    .join(' ');

interface EmailSelectModalProps {
  isOpen: boolean;
  emails: Email[];
  onClose: () => void;
  onSelect: (email: Email) => void;
  onNavigateToGoogleAuth?: () => void;
}

// APIレスポンスの型定義
interface AuthResponse {
  authUrl: string;
}

// APIリクエストの型定義
type AuthRequest = Record<string, never>;

// Googleアイコンコンポーネント
const GoogleIcon = () => (
  <svg
    width="18"
    height="18"
    viewBox="0 0 18 18"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    style={{ marginRight: '12px' }}
  >
    <path
      d="M17.64 9.20454C17.64 8.56636 17.5827 7.95272 17.4764 7.36363H9V10.845H13.8436C13.635 11.97 13.0009 12.9231 12.0477 13.5613V15.8195H14.9564C16.6582 14.2527 17.64 11.9454 17.64 9.20454Z"
      fill="#4285F4"
    />
    <path
      d="M9 18C11.43 18 13.467 17.1941 14.9564 15.8195L12.0477 13.5613C11.2418 14.1013 10.2109 14.4204 9 14.4204C6.65455 14.4204 4.67182 12.8372 3.96409 10.71H0.957275V13.0418C2.43818 15.9831 5.48182 18 9 18Z"
      fill="#34A853"
    />
    <path
      d="M3.96409 10.71C3.78409 10.17 3.68182 9.59318 3.68182 9C3.68182 8.40681 3.78409 7.83 3.96409 7.29V4.95818H0.957273C0.347727 6.17318 0 7.54772 0 9C0 10.4523 0.347727 11.8268 0.957273 13.0418L3.96409 10.71Z"
      fill="#FBBC05"
    />
    <path
      d="M9 3.57955C10.3214 3.57955 11.5077 4.03364 12.4405 4.92545L15.0218 2.34409C13.4632 0.891818 11.4259 0 9 0C5.48182 0 2.43818 2.01682 0.957275 4.95818L3.96409 7.29C4.67182 5.16273 6.65455 3.57955 9 3.57955Z"
      fill="#EA4335"
    />
  </svg>
);

// 件名からスレッドプレフィックスを除去して正規化
const normalizeSubject = (subject: string): string => {
  // Re:, Re: , Fw:, Fwd:, などのプレフィックスを除去
  const prefixes = /^(Re|Fw|Fwd):\s*/i;
  let normalized = subject.trim();
  while (prefixes.test(normalized)) {
    normalized = normalized.replace(prefixes, '').trim();
  }
  return normalized;
};

// 送信者名を抽出（メールアドレスから名前を抽出）
const extractSenderName = (sender: string): string => {
  // "名前 <email@example.com>" 形式から名前を抽出
  const match = sender.match(/^(.+?)\s*<.+>$/);
  if (match) {
    return match[1].trim();
  }
  // メールアドレスのみの場合は、メールアドレス全体を返す
  return sender;
};

interface ThreadGroup {
  normalizedSubject: string;
  emails: Email[];
  representativeEmail: Email;
}

const EmailSelectModal: React.FC<EmailSelectModalProps> = ({
  isOpen,
  emails,
  onClose,
  onSelect,
  onNavigateToGoogleAuth,
}) => {
  const { t } = useTranslation();
  const { post } = useOriginalQuery();
  const { mutate: googleLogin, isPending: isGoogleLoading } = post<
    AuthResponse,
    AuthRequest
  >('/api/v1/user/google/auth');
  const [searchQuery, setSearchQuery] = useState('');

  const handleGoogleLogin = () => {
    if (onNavigateToGoogleAuth) {
      onNavigateToGoogleAuth();
      return;
    }
    googleLogin(
      {},
      {
        onSuccess: data => {
          // 取得したcallbackURLにリダイレクト
          window.location.href = data.authUrl;
        },
        onError: error => {
          console.error('Google認証の取得に失敗しました:', error);
        },
      }
    );
  };

  // モーダルが閉じられたときに検索クエリをリセット
  useEffect(() => {
    if (!isOpen) {
      setSearchQuery('');
    }
  }, [isOpen]);

  // 同一スレッドのメールをグループ化
  const threadGroups = useMemo(() => {
    const groups = new Map<string, ThreadGroup>();

    emails.forEach(email => {
      const normalized = normalizeSubject(email.subject);
      if (groups.has(normalized)) {
        groups.get(normalized)!.emails.push(email);
      } else {
        groups.set(normalized, {
          normalizedSubject: normalized,
          emails: [email],
          representativeEmail: email, // 一時的な値、後で更新される
        });
      }
    });

    // 各グループ内で日付順にソート（新しい順）
    const sortedGroups = Array.from(groups.values()).map(group => {
      const sortedEmails = group.emails.sort((a, b) => {
        const dateA = new Date(a.date).getTime();
        const dateB = new Date(b.date).getTime();
        return dateB - dateA; // 新しい順
      });

      // 相手のメール（is_from_me === false のメール）を探す
      const otherPartyEmail =
        sortedEmails.find(email => email.is_from_me === false) || null;

      // 相手のメールが見つからない場合は最新のメールを使用
      const representativeEmail = otherPartyEmail || sortedEmails[0];

      return {
        ...group,
        emails: sortedEmails,
        representativeEmail,
      };
    });

    // グループを代表メールの日付でソート（新しい順）
    return sortedGroups.sort((a, b) => {
      const dateA = new Date(a.representativeEmail.date).getTime();
      const dateB = new Date(b.representativeEmail.date).getTime();
      return dateB - dateA;
    });
  }, [emails]);

  // 検索クエリでフィルタリング
  const filteredThreadGroups = useMemo(() => {
    if (!searchQuery.trim()) {
      return threadGroups;
    }

    const query = searchQuery.toLowerCase().trim();
    return threadGroups.filter(group => {
      const senderName = extractSenderName(
        group.representativeEmail.sender
      ).toLowerCase();
      const subject = group.normalizedSubject.toLowerCase();

      return senderName.includes(query) || subject.includes(query);
    });
  }, [threadGroups, searchQuery]);

  if (!isOpen) {
    return null;
  }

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
              {t('dashboard.emailSelectModal.title')}
            </h2>
            <button
              className={cx('close-button')}
              onClick={onClose}
              aria-label={t('common.close')}
            >
              <X size={20} />
            </button>
          </div>

          {threadGroups.length > 0 && (
            <div className={cx('search-container')}>
              <Search size={18} className={cx('search-icon')} />
              <input
                type="text"
                className={cx('search-input')}
                placeholder={t('dashboard.emailSelectModal.searchPlaceholder')}
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
              />
            </div>
          )}

          <div className={cx('email-list')}>
            {threadGroups.length === 0 ? (
              <div className={cx('empty-state')}>
                <p>{t('dashboard.emailSelectModal.noEmails')}</p>
                <Button
                  variant="secondary"
                  size="lg"
                  onClick={handleGoogleLogin}
                  disabled={isGoogleLoading}
                  className={cx('google-signin-button')}
                >
                  {isGoogleLoading ? (
                    <>
                      <span className={cx('loading-spinner')}></span>
                      {t('dashboard.emailSelectModal.connecting')}
                    </>
                  ) : (
                    <>
                      <GoogleIcon />
                      {t('dashboard.emailSelectModal.connectGoogle')}
                    </>
                  )}
                </Button>
              </div>
            ) : filteredThreadGroups.length === 0 ? (
              <div className={cx('empty-state')}>
                <p>検索結果が見つかりませんでした</p>
              </div>
            ) : (
              filteredThreadGroups.map((group, groupIndex) => {
                // グループ内の相手のメールを代表として表示
                const representativeEmail = group.representativeEmail;
                const senderName = extractSenderName(
                  representativeEmail.sender
                );
                const emailCount = group.emails.length;

                return (
                  <button
                    key={groupIndex}
                    className={cx('email-item')}
                    onClick={() => {
                      onSelect(representativeEmail);
                      onClose();
                    }}
                  >
                    <div className={cx('email-content')}>
                      <div className={cx('email-sender')}>{senderName}</div>
                      <div className={cx('email-subject')}>
                        {group.normalizedSubject ||
                          t('dashboard.emailSelectModal.noSubject')}
                      </div>
                      {emailCount > 1 && (
                        <div className={cx('email-count')}>
                          {t('dashboard.emailSelectModal.threadCount', {
                            count: emailCount,
                          })}
                        </div>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>
    </>,
    document.body
  );
};

export default EmailSelectModal;
