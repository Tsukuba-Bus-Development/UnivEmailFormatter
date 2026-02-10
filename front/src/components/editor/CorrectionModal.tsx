import React from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { Check, X } from 'lucide-react';
import styles from './CorrectionModal.module.scss';

const cx = (...classes: Array<string | false | null | undefined>) =>
  classes
    .filter(Boolean)
    .map(cls => styles[cls as string])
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

interface CorrectionModalProps {
  isOpen: boolean;
  correction: CorrectionSuggestion | null;
  position?: {
    top: number;
    left: number;
    maxWidth: number;
  };
  onClose: () => void;
  onAccept: (correctionId: string, overrideText?: string) => void;
  onUndo: (correctionId: string) => void;
}

const CorrectionModal: React.FC<CorrectionModalProps> = ({
  isOpen,
  correction,
  position,
  onClose,
  onAccept,
  onUndo,
}) => {
  const { t } = useTranslation();

  if (!isOpen || !correction) {
    return null;
  }

  return createPortal(
    <>
      <div
        className={cx('modal-overlay')}
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        className={cx('modal-container')}
        style={{
          top: position ? `${position.top}px` : undefined,
          left: position ? `${position.left}px` : undefined,
          maxWidth: position ? `${position.maxWidth}px` : undefined,
          visibility: position ? 'visible' : 'hidden',
        }}
      >
        <div className={cx('modal-card')}>
          <button
            className={cx('close-button')}
            onClick={onClose}
            aria-label={t('common.close')}
          >
            <X size={20} />
          </button>

          <div className={cx('diff-view')}>
            <span className={cx('diff-original')}>{correction.original}</span>
            <span className={cx('diff-arrow')}>→</span>
            <span className={cx('diff-suggestion')}>
              {correction.suggestion}
            </span>
          </div>

          <div className={cx('correction-explanation')}>
            {correction.reason}
          </div>

          <div className={cx('correction-actions')}>
            <button
              className={cx(
                'use-suggestion-btn',
                correction.accepted &&
                  correction.selectedSuggestion === correction.suggestion &&
                  'accepted'
              )}
              disabled={
                correction.accepted &&
                correction.selectedSuggestion === correction.suggestion
              }
              onClick={() => {
                onAccept(correction.id, correction.suggestion);
              }}
            >
              {correction.accepted &&
              correction.selectedSuggestion === correction.suggestion
                ? t('dashboard.correctionModal.applied')
                : t('dashboard.correctionModal.useSuggestion')}
            </button>
            {correction.accepted && (
              <button
                className={cx('undo-btn')}
                onClick={() => onUndo(correction.id)}
              >
                {t('dashboard.correctionModal.undo')}
              </button>
            )}
          </div>

          {correction.suggestions && correction.suggestions.length > 0 && (
            <div className={cx('other-suggestions')}>
              {correction.suggestions.map((s, idx) => {
                const isSelected =
                  correction.accepted &&
                  correction.selectedSuggestion === s.text;
                return (
                  <button
                    key={idx}
                    className={cx('suggestion-item', isSelected && 'selected')}
                    onClick={() => {
                      onAccept(correction.id, s.text);
                    }}
                  >
                    <div className={cx('suggestion-icon')}>
                      <Check size={14} className={cx('suggestion-check')} />
                    </div>
                    <div className={cx('suggestion-content')}>
                      <span className={cx('suggestion-title')}>{s.text}</span>
                      <span className={cx('suggestion-desc')}>{s.reason}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </>,
    document.body
  );
};

export default CorrectionModal;
