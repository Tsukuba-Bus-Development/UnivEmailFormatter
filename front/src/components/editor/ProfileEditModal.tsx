import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import type { Profile, BasicProfileType } from '../../types/profile';
import Button from '../common/Button/Button';
import styles from './ProfileEditModal.module.scss';

const cx = (...classes: Array<string | false | null | undefined>) =>
  classes
    .filter(Boolean)
    .map(cls => styles[cls as string])
    .filter(Boolean)
    .join(' ');

interface ProfileEditModalProps {
  isOpen: boolean;
  profile?: Profile | null; // 編集時は既存のプロフィール、新規作成時はnull
  onClose: () => void;
  onSave: (profile: Omit<Profile, 'id' | 'createdAt' | 'updatedAt'>) => void;
}

const BASIC_PROFILE_OPTIONS: Array<{ value: BasicProfileType; label: string }> =
  [
    { value: 'colleague', label: '同期・同僚' },
    { value: 'superior', label: '上司' },
    { value: 'subordinate', label: '部下' },
    { value: 'customer', label: '取引先・顧客' },
    { value: 'senior', label: '先輩' },
    { value: 'professor', label: '教授' },
  ];

const ProfileEditModal: React.FC<ProfileEditModalProps> = ({
  isOpen,
  profile,
  onClose,
  onSave,
}) => {
  const { t } = useTranslation();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [relationship, setRelationship] = useState<BasicProfileType | string>(
    ''
  );
  const [description, setDescription] = useState('');
  const [relationshipSuggestions, setRelationshipSuggestions] = useState<
    string[]
  >([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const relationshipInputRef = useRef<HTMLInputElement>(null);
  const suggestionsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (profile) {
      setName(profile.name || '');
      setEmail(profile.email || '');
      setRelationship(profile.relationship || '');
      setDescription(profile.description || '');
    } else {
      // 新規作成時は空にする
      setName('');
      setEmail('');
      setRelationship('');
      setDescription('');
    }
    setShowSuggestions(false);
    setRelationshipSuggestions([]);
  }, [profile, isOpen]);

  // 関係性のサジェストを更新
  const updateRelationshipSuggestions = (value: string) => {
    if (!value.trim()) {
      setRelationshipSuggestions([]);
      setShowSuggestions(false);
      return;
    }

    const filtered = BASIC_PROFILE_OPTIONS.map(option => option.label)
      .filter(label => label.toLowerCase().includes(value.toLowerCase()))
      .slice(0, 5); // 最大5件まで表示

    setRelationshipSuggestions(filtered);
    setShowSuggestions(filtered.length > 0);
  };

  // 関係性入力のハンドラー
  const handleRelationshipChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setRelationship(value);
    updateRelationshipSuggestions(value);
  };

  // サジェストを選択
  const handleSelectSuggestion = (suggestion: string) => {
    setRelationship(suggestion);
    setShowSuggestions(false);
    setRelationshipSuggestions([]);
    if (relationshipInputRef.current) {
      relationshipInputRef.current.focus();
    }
  };

  // 外部クリックでサジェストを閉じる
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        suggestionsRef.current &&
        !suggestionsRef.current.contains(event.target as Node) &&
        relationshipInputRef.current &&
        !relationshipInputRef.current.contains(event.target as Node)
      ) {
        setShowSuggestions(false);
      }
    };

    if (showSuggestions) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => {
        document.removeEventListener('mousedown', handleClickOutside);
      };
    }
  }, [showSuggestions]);

  const handleSave = () => {
    if (!name.trim()) {
      alert(
        t('dashboard.profileEditModal.displayNameRequired') ||
          '表示名を入力してください'
      );
      return;
    }

    onSave({
      type: 'custom',
      name: name.trim(),
      email: email.trim() || undefined,
      relationship: relationship || undefined,
      description: description.trim() || undefined,
    });
    onClose();
  };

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
              {profile
                ? t('dashboard.profileEditModal.editTitle')
                : t('dashboard.profileEditModal.createTitle')}
            </h2>
            <button
              className={cx('close-button')}
              onClick={onClose}
              aria-label={t('common.close')}
            >
              <X size={20} />
            </button>
          </div>

          <div className={cx('modal-body')}>
            <div className={cx('form-group')}>
              <label className={cx('form-label')}>
                {t('dashboard.profileEditModal.displayNameLabel')}
                <span className={cx('required')}>*</span>
              </label>
              <input
                type="text"
                className={cx('form-input')}
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder={t(
                  'dashboard.profileEditModal.displayNamePlaceholder'
                )}
              />
            </div>

            <div className={cx('form-group')}>
              <label className={cx('form-label')}>
                {t('dashboard.profileEditModal.emailLabel')}
              </label>
              <input
                type="email"
                className={cx('form-input')}
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder={t('dashboard.profileEditModal.emailPlaceholder')}
              />
            </div>

            <div className={cx('form-group', 'form-group-suggest')}>
              <label className={cx('form-label')}>
                {t('dashboard.profileEditModal.relationshipLabel')}
              </label>
              <div className={cx('suggest-wrapper')}>
                <input
                  ref={relationshipInputRef}
                  type="text"
                  className={cx('form-input')}
                  value={relationship}
                  onChange={handleRelationshipChange}
                  onFocus={() => {
                    if (relationshipSuggestions.length > 0) {
                      setShowSuggestions(true);
                    }
                  }}
                  placeholder={t(
                    'dashboard.profileEditModal.relationshipPlaceholder'
                  )}
                />
                {showSuggestions && relationshipSuggestions.length > 0 && (
                  <div ref={suggestionsRef} className={cx('suggestions')}>
                    {relationshipSuggestions.map((suggestion, index) => (
                      <button
                        key={index}
                        type="button"
                        className={cx('suggestion-item')}
                        onClick={() => handleSelectSuggestion(suggestion)}
                      >
                        {suggestion}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className={cx('form-group')}>
              <label className={cx('form-label')}>
                {t('dashboard.profileEditModal.descriptionLabel')}
              </label>
              <textarea
                className={cx('form-textarea')}
                value={description}
                onChange={e => setDescription(e.target.value)}
                placeholder={t(
                  'dashboard.profileEditModal.descriptionPlaceholder'
                )}
                rows={3}
              />
            </div>
          </div>

          <div className={cx('modal-footer')}>
            <Button variant="secondary" size="md" onClick={onClose}>
              {t('common.cancel')}
            </Button>
            <Button variant="primary" size="md" onClick={handleSave}>
              {t('common.save')}
            </Button>
          </div>
        </div>
      </div>
    </>,
    document.body
  );
};

export default ProfileEditModal;
