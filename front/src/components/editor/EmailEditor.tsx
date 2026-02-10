import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';
import {
  Reply,
  User,
  Sparkles,
  Copy,
  FileText,
  Paperclip,
  X,
} from 'lucide-react';
import styles from './EmailEditor.module.scss';
import demoCardStyles from '../../pages/top/demo-card.module.scss';
import CorrectionModal from './CorrectionModal';
import EmailSelectModal from './EmailSelectModal';
import type { Email } from '../../services/gmailOverServerService';

const cx = (...classes: Array<string | false | null | undefined>) =>
  classes
    .filter(Boolean)
    .map(cls => styles[cls as string])
    .filter(Boolean)
    .join(' ');

const demoCx = (...classes: Array<string | false | null | undefined>) =>
  classes
    .filter(Boolean)
    .map(cls => demoCardStyles[cls as string])
    .filter(Boolean)
    .join(' ');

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

interface EmailEditorProps {
  emailText?: string;
  onEmailTextChange?: (text: string) => void;
  onCorrect?: () => void;
  onCopy?: () => void;
  onAddReplyTo?: () => void;
  onSelectRecipient?: () => void;
  onGenerateFromPrompt?: () => void;
  onCreateReply?: () => void;
  onSelectTemplate?: (template: string) => void;
  onSelectEmail?: (email: Email | null) => void;
  isLoading?: boolean;
  corrections?: CorrectionSuggestion[];
  onCorrectionsChange?: (corrections: CorrectionSuggestion[]) => void;
  emails?: Email[];
  selectedEmail?: Email | null;
  selectedRecipient?: string | null;
  onSelectRecipientChange?: (recipient: string | null) => void;
  onNavigateToGoogleAuth?: () => void;
  isLoadingEmails?: boolean;
}

const EmailEditor: React.FC<EmailEditorProps> = ({
  emailText: externalEmailText = '',
  onEmailTextChange,
  onCorrect,
  onCopy,
  onAddReplyTo,
  onSelectRecipient,
  onGenerateFromPrompt,
  onCreateReply,
  onSelectTemplate,
  onSelectEmail,
  isLoading = false,
  corrections: externalCorrections,
  onCorrectionsChange,
  emails = [],
  selectedEmail = null,
  selectedRecipient = null,
  onSelectRecipientChange,
  onNavigateToGoogleAuth,
  isLoadingEmails = false,
}) => {
  const { t } = useTranslation();

  const [internalEmailText, setInternalEmailText] = useState(externalEmailText);
  const emailText = externalEmailText || internalEmailText;
  const setEmailText = onEmailTextChange
    ? (text: string) => {
        setInternalEmailText(text);
        onEmailTextChange(text);
      }
    : setInternalEmailText;

  const [internalCorrections, setInternalCorrections] = useState<
    CorrectionSuggestion[]
  >([]);
  const corrections = externalCorrections ?? internalCorrections;
  const setCorrections = onCorrectionsChange
    ? (newCorrections: CorrectionSuggestion[]) => {
        setInternalCorrections(newCorrections);
        onCorrectionsChange(newCorrections);
      }
    : setInternalCorrections;

  const [activeCorrectionId, setActiveCorrectionId] = useState<string | null>(
    null
  );
  const [popupPosition, setPopupPosition] = useState<{
    top: number;
    left: number;
    maxWidth: number;
  } | null>(null);
  const [isEmailSelectModalOpen, setIsEmailSelectModalOpen] = useState(false);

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
      `.${demoCx('highlight-marker')}.${demoCx('active')}`
    ) as HTMLElement | null;

    if (!activeMarker) {
      setPopupPosition(null);
      return;
    }

    const markerRect = activeMarker.getBoundingClientRect();
    const wrapperRect = inputWrapperRef.current.getBoundingClientRect();

    const horizontalPadding = 12;
    const maxWidth = Math.min(860, window.innerWidth - horizontalPadding * 2);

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

  const syncTextareaHeight = useCallback(() => {
    if (!textareaRef.current || !highlightLayerRef.current) return;

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (!textareaRef.current || !highlightLayerRef.current) return;

        const highlightHeight = highlightLayerRef.current.scrollHeight;
        textareaRef.current.style.height = `${highlightHeight}px`;
      });
    });
  }, []);

  useLayoutEffect(() => {
    syncTextareaHeight();
  }, [emailText, corrections, syncTextareaHeight]);

  useLayoutEffect(() => {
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

  const handleScroll = (e: React.UIEvent<HTMLTextAreaElement>) => {
    const top = e.currentTarget.scrollTop;
    if (highlightLayerRef.current) {
      highlightLayerRef.current.scrollTop = top;
    }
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

    let offset = 0;
    for (const correction of sortedCorrections) {
      const isAccepted = correction.accepted === true;
      const originalLength = correction.original.length;
      const currentLength = isAccepted
        ? (correction.selectedSuggestion || correction.suggestion).length
        : originalLength;

      const actualStart = correction.startIndex + offset;
      const actualEnd = actualStart + currentLength;

      if (cursor >= actualStart && cursor <= actualEnd) {
        foundId = correction.id;
        break;
      }

      offset += currentLength - originalLength;
    }

    setActiveCorrectionId(foundId);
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
    }
    setActiveCorrectionId(null);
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
            className={demoCx(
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
        className={demoCx('demo-highlight-layer')}
        aria-hidden="true"
      >
        {fragments}
      </div>
    );
  };

  const getActiveCorrection = () =>
    corrections.find(c => c.id === activeCorrectionId);

  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const newValue = e.target.value;
    setEmailText(newValue);
    setTimeout(syncTextareaHeight, 0);
  };

  const handleCopy = () => {
    if (onCopy) {
      onCopy();
    } else {
      navigator.clipboard.writeText(emailText);
    }
  };

  // よく使用されているテンプレートの例
  const templates = [
    '平素は大変お世話になっております。株式会社AAAの佐藤です。以上、何卒よろしくお願いいたします。',
    '平素は弊社製品をご愛顧くださり、誠にありがとうございます。また、この度はご連絡いただきましたこと、重ねて御礼申し上げます。',
  ];

  return (
    <div className={cx('email-editor')}>
      {/* ヘッダー/アクションボタンエリア */}
      <div className={cx('editor-header')}>
        {selectedEmail ? (
          <button
            type="button"
            className={cx('header-button', 'selected-email-button')}
            onClick={() => {
              setIsEmailSelectModalOpen(true);
            }}
            aria-label={t('dashboard.emailEditor.changeSelectedEmail')}
          >
            <Paperclip size={18} />
            <span className={cx('selected-email-subject')}>
              {selectedEmail.subject ||
                t('dashboard.emailSelectModal.noSubject')}
            </span>
            <button
              type="button"
              className={cx('remove-email-button')}
              onClick={e => {
                e.stopPropagation();
                if (onSelectEmail) {
                  onSelectEmail(null);
                }
              }}
              aria-label={t('dashboard.emailEditor.removeSelectedEmail')}
            >
              <X size={14} />
            </button>
          </button>
        ) : (
          <button
            type="button"
            className={cx('header-button')}
            onClick={() => {
              if (isLoadingEmails) {
                // メール取得中は何もしない（ローディング表示）
                return;
              }
              if (onAddReplyTo) {
                onAddReplyTo();
              } else {
                // メール選択モーダルを開く（メールが空の場合はモーダル内でGoogle連携ボタンが表示される）
                setIsEmailSelectModalOpen(true);
              }
            }}
            disabled={isLoadingEmails}
            aria-label={t('dashboard.emailEditor.addReplyTo')}
          >
            <Reply size={18} />
            <span>
              {isLoadingEmails
                ? t('dashboard.emailEditor.loadingEmails')
                : t('dashboard.emailEditor.addReplyTo')}
            </span>
          </button>
        )}
        {selectedRecipient ? (
          <button
            type="button"
            className={cx('header-button', 'selected-recipient-button')}
            onClick={onSelectRecipient}
            aria-label={t('dashboard.emailEditor.changeSelectedRecipient')}
          >
            <User size={18} />
            <span className={cx('selected-recipient-email')}>
              {selectedRecipient}
            </span>
            <button
              type="button"
              className={cx('remove-recipient-button')}
              onClick={e => {
                e.stopPropagation();
                if (onSelectRecipientChange) {
                  onSelectRecipientChange(null);
                }
              }}
              aria-label={t('dashboard.emailEditor.removeSelectedRecipient')}
            >
              <X size={14} />
            </button>
          </button>
        ) : (
          <button
            type="button"
            className={cx('header-button')}
            onClick={onSelectRecipient}
            disabled={isLoadingEmails}
            aria-label={t('dashboard.emailEditor.selectRecipient')}
          >
            <User size={18} />
            <span>
              {isLoadingEmails
                ? t('dashboard.emailEditor.loadingEmails')
                : t('dashboard.emailEditor.selectRecipient')}
            </span>
          </button>
        )}
      </div>

      {/* メール入力エリア（LPと同じ実装） */}
      <div className={cx('editor-input-wrapper')}>
        <div ref={inputWrapperRef} className={demoCx('demo-input-wrapper')}>
          {renderBackdrop()}
          <textarea
            ref={textareaRef}
            value={emailText}
            onChange={handleTextChange}
            onInput={syncTextareaHeight}
            onPaste={() => {
              requestAnimationFrame(() => {
                requestAnimationFrame(() => {
                  syncTextareaHeight();
                });
              });
            }}
            onKeyDown={e => {
              if (e.key === 'Enter') {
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
            placeholder={t('dashboard.inputSection.emailBodyPlaceholder')}
            className={demoCx('demo-textarea')}
          />
        </div>
      </div>

      {/* サジェスト/テンプレート選択エリア */}
      <div
        className={cx('editor-suggestions', emailText.trim() && 'collapsed')}
      >
        <button
          type="button"
          className={cx('prompt-button')}
          onClick={onGenerateFromPrompt}
        >
          <Sparkles size={18} />
          <span>{t('dashboard.emailEditor.generateFromPrompt')}</span>
        </button>

        <button
          type="button"
          className={cx('prompt-button')}
          onClick={onCreateReply}
        >
          <Reply size={18} />
          <span>{t('dashboard.emailEditor.createReply')}</span>
        </button>

        {emailText.trim() ? (
          <button
            type="button"
            className={cx('template-button')}
            onClick={() => {
              if (onSelectTemplate && templates.length > 0) {
                // 最初のテンプレートを選択
                onSelectTemplate(templates[0]);
              }
            }}
          >
            <FileText size={18} />
            <span>{t('dashboard.emailEditor.autoGenerateTemplate')}</span>
          </button>
        ) : (
          templates.map((template, index) => (
            <div
              key={index}
              className={cx('template-card')}
              onClick={() => {
                if (onSelectTemplate) {
                  onSelectTemplate(template);
                }
              }}
            >
              <div className={cx('template-header')}>
                <FileText size={18} />
                <span>{t('dashboard.emailEditor.commonTemplate')}</span>
              </div>
              <div className={cx('template-content')}>
                <p>{template}</p>
              </div>
            </div>
          ))
        )}
      </div>

      {/* アクションボタンエリア */}
      <div className={cx('editor-footer')}>
        <button
          type="button"
          className={cx('copy-button')}
          onClick={handleCopy}
        >
          <Copy size={16} />
          <span>{t('common.copy')}</span>
        </button>
        <button
          type="button"
          className={cx('correct-button')}
          onClick={onCorrect}
          disabled={isLoading || !emailText.trim()}
        >
          <Sparkles size={16} />
          <span>
            {isLoading
              ? t('dashboard.inputSection.analyzing')
              : t('dashboard.emailEditor.correct')}
          </span>
        </button>
      </div>

      {/* 校正結果モーダル */}
      {activeCorrectionId && getActiveCorrection() && (
        <CorrectionModal
          isOpen={!!activeCorrectionId}
          correction={getActiveCorrection() || null}
          position={popupPosition || undefined}
          onClose={() => setActiveCorrectionId(null)}
          onAccept={acceptSuggestion}
          onUndo={undoCorrection}
        />
      )}

      {/* メール選択モーダル */}
      <EmailSelectModal
        isOpen={isEmailSelectModalOpen}
        emails={emails}
        onClose={() => setIsEmailSelectModalOpen(false)}
        onSelect={email => {
          if (onSelectEmail) {
            onSelectEmail(email);
          }
          setIsEmailSelectModalOpen(false);
        }}
        onNavigateToGoogleAuth={onNavigateToGoogleAuth}
      />
    </div>
  );
};

export default EmailEditor;
