import React, { useMemo, useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { X, Plus, Edit2, Trash2, GripVertical, Search } from 'lucide-react';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { Email } from '../../services/gmailOverServerService';
import { useOriginalQuery } from '../../hooks/useOriginalQuery';
import { supabase } from '../../lib/supabase';
import type { Profile } from '../../types/profile';
import { BASIC_PROFILES } from '../../types/profile';
import Button from '../common/Button/Button';
import ProfileEditModal from './ProfileEditModal';
import styles from './RecipientSelectModal.module.scss';

const cx = (...classes: Array<string | false | null | undefined>) =>
  classes
    .filter(Boolean)
    .map(cls => styles[cls as string])
    .filter(Boolean)
    .join(' ');

// SortableItemコンポーネント
interface SortableItemProps {
  profile: Profile;
  isEditing: boolean;
  isHistory: boolean;
  inlineEditForm: {
    name: string;
    email: string;
    relationship: string;
    description: string;
  };
  inlineRelationshipSuggestions: string[];
  showInlineSuggestions: boolean;
  inlineRelationshipInputRef: React.RefObject<HTMLInputElement | null>;
  inlineSuggestionsRef: React.RefObject<HTMLDivElement | null>;
  onSelect: (profile: Profile) => void;
  onEdit: (profile: Profile, e: React.MouseEvent) => void;
  onDelete: (profileId: string) => void;
  onCancelEdit: () => void;
  onSaveEdit: (profileId: string) => void;
  onInlineRelationshipChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onSelectInlineSuggestion: (suggestion: string) => void;
  onSetInlineEditForm: (
    updater: (prev: {
      name: string;
      email: string;
      relationship: string;
      description: string;
    }) => {
      name: string;
      email: string;
      relationship: string;
      description: string;
    }
  ) => void;
  onSetShowInlineSuggestions: (show: boolean) => void;
  t: (key: string) => string;
}

const SortableItem: React.FC<SortableItemProps & { id: string }> = ({
  id,
  profile,
  isEditing,
  isHistory,
  inlineEditForm,
  inlineRelationshipSuggestions,
  showInlineSuggestions,
  inlineRelationshipInputRef,
  inlineSuggestionsRef,
  onSelect,
  onEdit,
  onDelete,
  onCancelEdit,
  onSaveEdit,
  onInlineRelationshipChange,
  onSelectInlineSuggestion,
  onSetInlineEditForm,
  onSetShowInlineSuggestions,
  t,
}) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id, disabled: isHistory || isEditing });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cx(
        'profile-item',
        'profile-item-custom',
        isEditing && 'profile-item-editing',
        isDragging && 'profile-item-dragging'
      )}
      onClick={e => {
        if (
          !isEditing &&
          !(e.target as HTMLElement).closest('.profile-actions') &&
          !(e.target as HTMLElement).closest('.drag-handle')
        ) {
          onSelect(profile);
        }
      }}
    >
      {isEditing ? (
        <div className={cx('inline-edit-form')}>
          <div className={cx('form-group')}>
            <label className={cx('form-label')}>
              {t('dashboard.profileEditModal.displayNameLabel')}
              <span className={cx('required')}>*</span>
            </label>
            <input
              type="text"
              className={cx('form-input')}
              value={inlineEditForm.name}
              onChange={e =>
                onSetInlineEditForm(prev => ({ ...prev, name: e.target.value }))
              }
              placeholder={t(
                'dashboard.profileEditModal.displayNamePlaceholder'
              )}
              onClick={e => e.stopPropagation()}
            />
          </div>
          <div className={cx('form-group')}>
            <label className={cx('form-label')}>
              {t('dashboard.profileEditModal.emailLabel')}
            </label>
            <input
              type="email"
              className={cx('form-input')}
              value={inlineEditForm.email}
              onChange={e =>
                onSetInlineEditForm(prev => ({
                  ...prev,
                  email: e.target.value,
                }))
              }
              placeholder={t('dashboard.profileEditModal.emailPlaceholder')}
              onClick={e => e.stopPropagation()}
            />
          </div>
          <div className={cx('form-group', 'form-group-suggest')}>
            <label className={cx('form-label')}>
              {t('dashboard.profileEditModal.relationshipLabel')}
            </label>
            <div className={cx('suggest-wrapper')}>
              <input
                ref={inlineRelationshipInputRef}
                type="text"
                className={cx('form-input')}
                value={inlineEditForm.relationship}
                onChange={onInlineRelationshipChange}
                onFocus={() => {
                  if (inlineRelationshipSuggestions.length > 0) {
                    onSetShowInlineSuggestions(true);
                  }
                }}
                placeholder={t(
                  'dashboard.profileEditModal.relationshipPlaceholder'
                )}
                onClick={e => e.stopPropagation()}
              />
              {showInlineSuggestions &&
                inlineRelationshipSuggestions.length > 0 && (
                  <div ref={inlineSuggestionsRef} className={cx('suggestions')}>
                    {inlineRelationshipSuggestions.map((suggestion, index) => (
                      <button
                        key={index}
                        type="button"
                        className={cx('suggestion-item')}
                        onClick={e => {
                          e.stopPropagation();
                          onSelectInlineSuggestion(suggestion);
                        }}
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
              value={inlineEditForm.description}
              onChange={e =>
                onSetInlineEditForm(prev => ({
                  ...prev,
                  description: e.target.value,
                }))
              }
              placeholder={t(
                'dashboard.profileEditModal.descriptionPlaceholder'
              )}
              rows={2}
              onClick={e => e.stopPropagation()}
            />
          </div>
          <div className={cx('inline-edit-actions')}>
            <Button
              variant="secondary"
              size="sm"
              onClick={e => {
                e.stopPropagation();
                onCancelEdit();
              }}
            >
              {t('common.cancel')}
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={e => {
                e.stopPropagation();
                onSaveEdit(profile.id);
              }}
            >
              {t('common.save')}
            </Button>
          </div>
        </div>
      ) : (
        <>
          {!isHistory && (
            <div
              className={cx('drag-handle')}
              {...attributes}
              {...listeners}
              onMouseDown={e => e.stopPropagation()}
              onClick={e => e.stopPropagation()}
            >
              <GripVertical size={16} />
            </div>
          )}
          <div className={cx('profile-content')}>
            {isHistory && (
              <div className={cx('profile-history-badge')}>
                {t('dashboard.recipientSelectModal.fromHistory')}
              </div>
            )}
            <div className={cx('profile-name')}>{profile.name}</div>
            {profile.email && (
              <div className={cx('profile-email')}>{profile.email}</div>
            )}
            {profile.description && (
              <div className={cx('profile-description')}>
                {profile.description}
              </div>
            )}
          </div>
          <div className={cx('profile-actions')}>
            <button
              className={cx('action-button')}
              onClick={e => onEdit(profile, e)}
              aria-label={t('common.edit')}
              type="button"
            >
              <Edit2 size={14} />
            </button>
            {!isHistory && (
              <button
                className={cx('action-button', 'delete-button')}
                onClick={e => {
                  e.stopPropagation();
                  onDelete(profile.id);
                }}
                aria-label={t('common.delete')}
                type="button"
              >
                <Trash2 size={14} />
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
};

interface RecipientSelectModalProps {
  isOpen: boolean;
  emails: Email[];
  onClose: () => void;
  onSelect: (profile: Profile) => void;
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

// メールアドレスを抽出（"名前 <email@example.com>" 形式から）
const extractEmailAddress = (recipient: string): string => {
  // "名前 <email@example.com>" 形式からメールアドレスを抽出
  const match = recipient.match(/<(.+?)>/);
  if (match) {
    return match[1].trim();
  }
  // メールアドレスのみの場合はそのまま返す
  return recipient.trim();
};

// 受信者名を抽出（メールアドレスから名前を抽出）
const extractRecipientName = (recipient: string): string => {
  // "名前 <email@example.com>" 形式から名前を抽出
  const match = recipient.match(/^(.+?)\s*<.+>$/);
  if (match) {
    return match[1].trim();
  }
  // メールアドレスのみの場合は、@の前の部分を返す
  if (recipient.includes('@')) {
    return recipient.split('@')[0];
  }
  return recipient;
};

interface RecipientGroup {
  emailAddress: string;
  displayName: string;
  emailCount: number;
}

const RecipientSelectModal: React.FC<RecipientSelectModalProps> = ({
  isOpen,
  emails,
  onClose,
  onSelect,
  onNavigateToGoogleAuth,
}) => {
  const { t } = useTranslation();
  const { post, get } = useOriginalQuery();
  const { mutate: googleLogin, isPending: isGoogleLoading } = post<
    AuthResponse,
    AuthRequest
  >('/api/v1/user/google/auth');

  // カスタムプロフィールの状態管理
  const [customProfiles, setCustomProfiles] = useState<Profile[]>([]);
  const [isProfileEditModalOpen, setIsProfileEditModalOpen] = useState(false);
  const [editingProfile, setEditingProfile] = useState<Profile | null>(null);
  // インライン編集用の状態管理
  const [inlineEditingId, setInlineEditingId] = useState<string | null>(null);
  const [inlineEditForm, setInlineEditForm] = useState<{
    name: string;
    email: string;
    relationship: string;
    description: string;
  }>({
    name: '',
    email: '',
    relationship: '',
    description: '',
  });
  // dnd kit用のセンサー
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );
  // インライン編集の関係性サジェスト
  const [inlineRelationshipSuggestions, setInlineRelationshipSuggestions] =
    useState<string[]>([]);
  const [showInlineSuggestions, setShowInlineSuggestions] = useState(false);
  const inlineRelationshipInputRef = useRef<HTMLInputElement>(null);
  const inlineSuggestionsRef = useRef<HTMLDivElement>(null);
  // 検索クエリ
  const [searchQuery, setSearchQuery] = useState('');

  // カスタムプロフィールを取得
  const profilesQuery = get<{
    success: boolean;
    profiles: Profile[];
  }>(['profiles'], '/api/v1/user/profiles');

  useEffect(() => {
    if (isOpen && profilesQuery.data?.profiles) {
      const custom = profilesQuery.data.profiles.filter(
        p => p.type === 'custom'
      );
      // display_orderでソート（ない場合はcreated_atでソート）
      const sorted = custom.sort((a, b) => {
        const aProfile = a as Profile & { display_order?: number };
        const bProfile = b as Profile & { display_order?: number };
        if (
          aProfile.display_order !== undefined &&
          bProfile.display_order !== undefined
        ) {
          return aProfile.display_order - bProfile.display_order;
        }
        if (a.createdAt && b.createdAt) {
          return (
            new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
          );
        }
        return 0;
      });
      setCustomProfiles(sorted);
    }
  }, [isOpen, profilesQuery.data]);

  // モーダルが閉じられたときに検索クエリをリセット
  useEffect(() => {
    if (!isOpen) {
      setSearchQuery('');
    }
  }, [isOpen]);

  // プロフィール作成用のAPI
  const { mutate: createProfile } = post<
    { success: boolean; profile: Profile },
    Omit<Profile, 'id' | 'createdAt' | 'updatedAt'>
  >('/api/v1/user/profiles', {
    invalidateKeys: [['profiles']],
  });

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

  // 受信者のメールアドレスでグループ化（履歴ベースプロフィール用）
  const historyProfiles = useMemo(() => {
    const groups = new Map<string, RecipientGroup>();

    emails.forEach(email => {
      const emailAddress = extractEmailAddress(email.recipient);
      if (!emailAddress) return; // メールアドレスが取得できない場合はスキップ

      if (groups.has(emailAddress)) {
        groups.get(emailAddress)!.emailCount += 1;
      } else {
        const displayName = extractRecipientName(email.recipient);
        groups.set(emailAddress, {
          emailAddress,
          displayName,
          emailCount: 1,
        });
      }
    });

    // メール件数が多い順にソートしてプロフィール形式に変換
    return Array.from(groups.values())
      .sort((a, b) => b.emailCount - a.emailCount)
      .map(
        (group): Profile => ({
          id: `history-${group.emailAddress}`,
          type: 'history',
          name: group.displayName,
          email: group.emailAddress,
        })
      );
  }, [emails]);

  // 履歴ベースプロフィールをフィルタリング（既存のカスタムプロフィールのメールアドレスを除外）
  const filteredHistoryProfiles = useMemo(() => {
    const customEmails = new Set(
      customProfiles
        .map(p => p.email)
        .filter((email): email is string => !!email)
    );
    return historyProfiles.filter(profile => {
      // メールアドレスがない、またはカスタムプロフィールに存在しないもののみ
      return !profile.email || !customEmails.has(profile.email);
    });
  }, [customProfiles, historyProfiles]);

  // カスタムプロフィールと履歴ベースプロフィールを統合
  const allCustomAndHistoryProfiles = useMemo(() => {
    const custom = customProfiles;
    const history = filteredHistoryProfiles;
    // カスタムプロフィールと履歴ベースプロフィールを統合（履歴ベースを後ろに）
    return [...custom, ...history];
  }, [customProfiles, filteredHistoryProfiles]);

  // 検索クエリでフィルタリング（基本プロフィールは常に表示）
  const filteredCustomAndHistoryProfiles = useMemo(() => {
    if (!searchQuery.trim()) {
      return allCustomAndHistoryProfiles;
    }
    const query = searchQuery.toLowerCase().trim();
    return allCustomAndHistoryProfiles.filter(profile => {
      const name = (profile.name || '').toLowerCase();
      const email = (profile.email || '').toLowerCase();
      const relationship = (profile.relationship || '').toLowerCase();
      const description = (profile.description || '').toLowerCase();

      return (
        name.includes(query) ||
        email.includes(query) ||
        relationship.includes(query) ||
        description.includes(query)
      );
    });
  }, [allCustomAndHistoryProfiles, searchQuery]);

  const handleCreateProfile = () => {
    setEditingProfile(null);
    setIsProfileEditModalOpen(true);
  };

  const handleEditProfile = (profile: Profile, e?: React.MouseEvent) => {
    if (e) {
      e.stopPropagation();
    }
    setInlineEditingId(profile.id);
    setInlineEditForm({
      name: profile.name || '',
      email: profile.email || '',
      relationship: profile.relationship || '',
      description: profile.description || '',
    });
    setShowInlineSuggestions(false);
    setInlineRelationshipSuggestions([]);
  };

  // 履歴ベースプロフィールかどうかを判定
  const isHistoryProfile = (profile: Profile) => {
    return profile.type === 'history' || profile.id?.startsWith('history-');
  };

  // インライン編集の関係性サジェストを更新
  const updateInlineRelationshipSuggestions = (value: string) => {
    if (!value.trim()) {
      setInlineRelationshipSuggestions([]);
      setShowInlineSuggestions(false);
      return;
    }

    const BASIC_PROFILE_LABELS = [
      '同期・同僚',
      '上司',
      '部下',
      '取引先・顧客',
      '先輩',
      '教授',
    ];

    const filtered = BASIC_PROFILE_LABELS.filter(label =>
      label.toLowerCase().includes(value.toLowerCase())
    ).slice(0, 5); // 最大5件まで表示

    setInlineRelationshipSuggestions(filtered);
    setShowInlineSuggestions(filtered.length > 0);
  };

  // インライン編集の関係性入力ハンドラー
  const handleInlineRelationshipChange = (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const value = e.target.value;
    setInlineEditForm(prev => ({ ...prev, relationship: value }));
    updateInlineRelationshipSuggestions(value);
  };

  // インライン編集のサジェストを選択
  const handleSelectInlineSuggestion = (suggestion: string) => {
    setInlineEditForm(prev => ({ ...prev, relationship: suggestion }));
    setShowInlineSuggestions(false);
    setInlineRelationshipSuggestions([]);
    if (inlineRelationshipInputRef.current) {
      inlineRelationshipInputRef.current.focus();
    }
  };

  // インライン編集の外部クリックでサジェストを閉じる
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        inlineSuggestionsRef.current &&
        !inlineSuggestionsRef.current.contains(event.target as Node) &&
        inlineRelationshipInputRef.current &&
        !inlineRelationshipInputRef.current.contains(event.target as Node)
      ) {
        setShowInlineSuggestions(false);
      }
    };

    if (showInlineSuggestions) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => {
        document.removeEventListener('mousedown', handleClickOutside);
      };
    }
  }, [showInlineSuggestions]);

  const handleCancelInlineEdit = () => {
    setInlineEditingId(null);
    setInlineEditForm({
      name: '',
      email: '',
      relationship: '',
      description: '',
    });
  };

  const handleSaveInlineEdit = async (profileId: string) => {
    const profile = allCustomAndHistoryProfiles.find(p => p.id === profileId);
    if (!profile) return;

    if (!inlineEditForm.name.trim()) {
      alert(
        t('dashboard.profileEditModal.displayNameRequired') ||
          '表示名を入力してください'
      );
      return;
    }

    const isHistory = isHistoryProfile(profile);

    // 履歴ベースプロフィールの場合は新規作成、カスタムプロフィールの場合は更新
    if (isHistory) {
      // 新規作成（プロフィール化）
      const createProfileRequest = async () => {
        const {
          data: { session },
        } = await supabase.auth.getSession();

        const headers: HeadersInit = {
          'Content-Type': 'application/json',
        };

        if (session?.access_token) {
          headers['Authorization'] = `Bearer ${session.access_token}`;
        }

        const response = await fetch(
          `${import.meta.env.VITE_API_BASE_URL}/api/v1/user/profiles`,
          {
            method: 'POST',
            headers,
            body: JSON.stringify({
              type: 'custom',
              name: inlineEditForm.name.trim(),
              email: inlineEditForm.email.trim() || null,
              relationship: inlineEditForm.relationship.trim() || null,
              description: inlineEditForm.description.trim() || null,
            }),
          }
        );

        if (!response.ok) {
          throw new Error('プロフィールの作成に失敗しました');
        }

        return response.json();
      };

      try {
        const data = await createProfileRequest();
        if (data.profile) {
          setCustomProfiles(prev => [...prev, data.profile]);
          setInlineEditingId(null);
          profilesQuery.refetch();
        }
      } catch (error) {
        console.error('プロフィール作成エラー:', error);
        alert(
          t('dashboard.errors.profileCreateFailed') ||
            'プロフィールの作成に失敗しました'
        );
      }
    } else {
      // 更新
      const updateProfileRequest = async () => {
        const {
          data: { session },
        } = await supabase.auth.getSession();

        const headers: HeadersInit = {
          'Content-Type': 'application/json',
        };

        if (session?.access_token) {
          headers['Authorization'] = `Bearer ${session.access_token}`;
        }

        const response = await fetch(
          `${import.meta.env.VITE_API_BASE_URL}/api/v1/user/profiles/${profileId}`,
          {
            method: 'PUT',
            headers,
            body: JSON.stringify({
              type: 'custom',
              name: inlineEditForm.name.trim(),
              email: inlineEditForm.email.trim() || null,
              relationship: inlineEditForm.relationship.trim() || null,
              description: inlineEditForm.description.trim() || null,
            }),
          }
        );

        if (!response.ok) {
          throw new Error('プロフィールの更新に失敗しました');
        }

        return response.json();
      };

      try {
        const data = await updateProfileRequest();
        if (data.profile) {
          setCustomProfiles(prev =>
            prev.map(p => (p.id === profileId ? data.profile : p))
          );
          setInlineEditingId(null);
          profilesQuery.refetch();
        }
      } catch (error) {
        console.error('プロフィール更新エラー:', error);
        alert(
          t('dashboard.errors.profileUpdateFailed') ||
            'プロフィールの更新に失敗しました'
        );
      }
    }
  };

  const handleDeleteProfile = (profileId: string) => {
    if (
      confirm(
        t('dashboard.recipientSelectModal.confirmDelete') ||
          'このプロフィールを削除しますか？'
      )
    ) {
      // DELETEリクエストを直接送信
      const deleteProfileRequest = async () => {
        const {
          data: { session },
        } = await supabase.auth.getSession();

        const headers: HeadersInit = {
          'Content-Type': 'application/json',
        };

        if (session?.access_token) {
          headers['Authorization'] = `Bearer ${session.access_token}`;
        }

        const response = await fetch(
          `${import.meta.env.VITE_API_BASE_URL}/api/v1/user/profiles/${profileId}`,
          {
            method: 'DELETE',
            headers,
          }
        );

        if (!response.ok) {
          throw new Error('プロフィールの削除に失敗しました');
        }

        return response.json();
      };

      deleteProfileRequest()
        .then(() => {
          setCustomProfiles(prev => prev.filter(p => p.id !== profileId));
          profilesQuery.refetch();
        })
        .catch(error => {
          console.error('プロフィール削除エラー:', error);
          alert(
            t('dashboard.errors.profileDeleteFailed') ||
              'プロフィールの削除に失敗しました'
          );
        });
    }
  };

  const handleSaveProfile = (
    profileData: Omit<Profile, 'id' | 'createdAt' | 'updatedAt'>
  ) => {
    if (editingProfile) {
      // 更新リクエストを直接送信
      const updateProfileRequest = async () => {
        const {
          data: { session },
        } = await supabase.auth.getSession();

        const headers: HeadersInit = {
          'Content-Type': 'application/json',
        };

        if (session?.access_token) {
          headers['Authorization'] = `Bearer ${session.access_token}`;
        }

        const response = await fetch(
          `${import.meta.env.VITE_API_BASE_URL}/api/v1/user/profiles/${editingProfile.id}`,
          {
            method: 'PUT',
            headers,
            body: JSON.stringify(profileData),
          }
        );

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          throw new Error(
            errorData.error || 'プロフィールの更新に失敗しました'
          );
        }

        return response.json();
      };

      updateProfileRequest()
        .then(data => {
          if (data.profile) {
            setCustomProfiles(prev =>
              prev.map(p => (p.id === editingProfile.id ? data.profile : p))
            );
          }
          profilesQuery.refetch();
        })
        .catch((error: unknown) => {
          console.error('プロフィール更新エラー:', error);
          const errorMessage =
            error instanceof Error ? error.message : String(error);
          alert(
            errorMessage ||
              t('dashboard.errors.profileUpdateFailed') ||
              'プロフィールの更新に失敗しました'
          );
        });
    } else {
      // 新規作成
      createProfile(profileData, {
        onSuccess: data => {
          if (data.profile) {
            setCustomProfiles(prev => [...prev, data.profile]);
          }
          profilesQuery.refetch();
        },
        onError: error => {
          console.error('プロフィール作成エラー:', error);
          alert(
            t('dashboard.errors.profileCreateFailed') ||
              'プロフィールの作成に失敗しました'
          );
        },
      });
    }
  };

  const handleSelectProfile = (profile: Profile) => {
    onSelect(profile);
    onClose();
  };

  // ドラッグ&ドロップ終了時のハンドラー
  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;

    if (!over || active.id === over.id) {
      return;
    }

    const oldIndex = customProfiles.findIndex(p => p.id === active.id);
    const newIndex = customProfiles.findIndex(p => p.id === over.id);

    if (oldIndex === -1 || newIndex === -1) {
      return;
    }

    const newProfiles = arrayMove(customProfiles, oldIndex, newIndex);
    setCustomProfiles(newProfiles);

    // バックエンドに順序を保存
    await saveProfileOrder(newProfiles.map((profile: Profile) => profile.id));
  };

  // プロフィールの順序を保存
  const saveProfileOrder = async (profileIds: string[]) => {
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      const headers: HeadersInit = {
        'Content-Type': 'application/json',
      };

      if (session?.access_token) {
        headers['Authorization'] = `Bearer ${session.access_token}`;
      }

      const response = await fetch(
        `${import.meta.env.VITE_API_BASE_URL}/api/v1/user/profiles/order`,
        {
          method: 'PUT',
          headers,
          body: JSON.stringify({ profileIds }),
        }
      );

      if (!response.ok) {
        throw new Error('プロフィールの順序の保存に失敗しました');
      }

      profilesQuery.refetch();
    } catch (error) {
      console.error('プロフィール順序保存エラー:', error);
      // エラーが発生してもUIは更新済みなので、ユーザーには通知しない
    }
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
              {t('dashboard.recipientSelectModal.title')}
            </h2>
            <button
              className={cx('close-button')}
              onClick={onClose}
              aria-label={t('common.close')}
            >
              <X size={20} />
            </button>
          </div>

          <div className={cx('search-container')}>
            <Search size={18} className={cx('search-icon')} />
            <input
              type="text"
              className={cx('search-input')}
              placeholder={t(
                'dashboard.recipientSelectModal.searchPlaceholder'
              )}
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
            />
          </div>

          <div className={cx('recipient-list')}>
            {/* 基本プロフィールセクション */}
            <div className={cx('profile-section')}>
              <div className={cx('section-header')}>
                <h3 className={cx('section-title')}>
                  {t('dashboard.recipientSelectModal.basicProfiles')}
                </h3>
              </div>
              <div className={cx('profile-items', 'profile-items-basic')}>
                {BASIC_PROFILES.map(profile => (
                  <button
                    key={profile.id}
                    className={cx('profile-item', 'profile-item-basic')}
                    onClick={() => handleSelectProfile(profile)}
                  >
                    <div className={cx('profile-content')}>
                      <div className={cx('profile-name')}>{profile.name}</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* カスタムプロフィールと履歴ベースプロフィールセクション（統合） */}
            <div className={cx('profile-section')}>
              <div className={cx('section-header')}>
                <h3 className={cx('section-title')}>
                  {t('dashboard.recipientSelectModal.customProfiles')}
                </h3>
                <button
                  className={cx('add-button')}
                  onClick={handleCreateProfile}
                  aria-label={t('dashboard.recipientSelectModal.createProfile')}
                >
                  <Plus size={16} />
                  {t('dashboard.recipientSelectModal.createProfile')}
                </button>
              </div>
              {allCustomAndHistoryProfiles.length === 0 ? (
                <div className={cx('empty-profiles')}>
                  <p>{t('dashboard.recipientSelectModal.noCustomProfiles')}</p>
                </div>
              ) : filteredCustomAndHistoryProfiles.length === 0 ? (
                <div className={cx('empty-profiles')}>
                  <p>検索結果が見つかりませんでした</p>
                </div>
              ) : (
                <DndContext
                  sensors={sensors}
                  collisionDetection={closestCenter}
                  onDragEnd={handleDragEnd}
                >
                  <SortableContext
                    items={customProfiles.map(p => p.id)}
                    strategy={verticalListSortingStrategy}
                  >
                    <div className={cx('profile-items')}>
                      {filteredCustomAndHistoryProfiles.map(profile => {
                        const isEditing = inlineEditingId === profile.id;
                        const isHistory = isHistoryProfile(profile);
                        // カスタムプロフィールのみソート可能
                        if (!isHistory) {
                          return (
                            <SortableItem
                              key={profile.id}
                              id={profile.id}
                              profile={profile}
                              isEditing={isEditing}
                              isHistory={isHistory}
                              inlineEditForm={inlineEditForm}
                              inlineRelationshipSuggestions={
                                inlineRelationshipSuggestions
                              }
                              showInlineSuggestions={showInlineSuggestions}
                              inlineRelationshipInputRef={
                                inlineRelationshipInputRef
                              }
                              inlineSuggestionsRef={inlineSuggestionsRef}
                              onSelect={handleSelectProfile}
                              onEdit={handleEditProfile}
                              onDelete={handleDeleteProfile}
                              onCancelEdit={handleCancelInlineEdit}
                              onSaveEdit={handleSaveInlineEdit}
                              onInlineRelationshipChange={
                                handleInlineRelationshipChange
                              }
                              onSelectInlineSuggestion={
                                handleSelectInlineSuggestion
                              }
                              onSetInlineEditForm={setInlineEditForm}
                              onSetShowInlineSuggestions={
                                setShowInlineSuggestions
                              }
                              t={t}
                            />
                          );
                        }
                        // 履歴プロフィールは通常のdivとして表示
                        return (
                          <div
                            key={profile.id}
                            className={cx(
                              'profile-item',
                              'profile-item-custom',
                              isEditing && 'profile-item-editing'
                            )}
                            onClick={e => {
                              if (
                                !isEditing &&
                                !(e.target as HTMLElement).closest(
                                  '.profile-actions'
                                )
                              ) {
                                handleSelectProfile(profile);
                              }
                            }}
                          >
                            {isEditing ? (
                              <div className={cx('inline-edit-form')}>
                                <div className={cx('form-group')}>
                                  <label className={cx('form-label')}>
                                    {t(
                                      'dashboard.profileEditModal.displayNameLabel'
                                    )}
                                    <span className={cx('required')}>*</span>
                                  </label>
                                  <input
                                    type="text"
                                    className={cx('form-input')}
                                    value={inlineEditForm.name}
                                    onChange={e =>
                                      setInlineEditForm(prev => ({
                                        ...prev,
                                        name: e.target.value,
                                      }))
                                    }
                                    placeholder={t(
                                      'dashboard.profileEditModal.displayNamePlaceholder'
                                    )}
                                    onClick={e => e.stopPropagation()}
                                  />
                                </div>
                                <div className={cx('form-group')}>
                                  <label className={cx('form-label')}>
                                    {t('dashboard.profileEditModal.emailLabel')}
                                  </label>
                                  <input
                                    type="email"
                                    className={cx('form-input')}
                                    value={inlineEditForm.email}
                                    onChange={e =>
                                      setInlineEditForm(prev => ({
                                        ...prev,
                                        email: e.target.value,
                                      }))
                                    }
                                    placeholder={t(
                                      'dashboard.profileEditModal.emailPlaceholder'
                                    )}
                                    onClick={e => e.stopPropagation()}
                                  />
                                </div>
                                <div
                                  className={cx(
                                    'form-group',
                                    'form-group-suggest'
                                  )}
                                >
                                  <label className={cx('form-label')}>
                                    {t(
                                      'dashboard.profileEditModal.relationshipLabel'
                                    )}
                                  </label>
                                  <div className={cx('suggest-wrapper')}>
                                    <input
                                      ref={inlineRelationshipInputRef}
                                      type="text"
                                      className={cx('form-input')}
                                      value={inlineEditForm.relationship}
                                      onChange={handleInlineRelationshipChange}
                                      onFocus={() => {
                                        if (
                                          inlineRelationshipSuggestions.length >
                                          0
                                        ) {
                                          setShowInlineSuggestions(true);
                                        }
                                      }}
                                      placeholder={t(
                                        'dashboard.profileEditModal.relationshipPlaceholder'
                                      )}
                                      onClick={e => e.stopPropagation()}
                                    />
                                    {showInlineSuggestions &&
                                      inlineRelationshipSuggestions.length >
                                        0 && (
                                        <div
                                          ref={inlineSuggestionsRef}
                                          className={cx('suggestions')}
                                        >
                                          {inlineRelationshipSuggestions.map(
                                            (suggestion, index) => (
                                              <button
                                                key={index}
                                                type="button"
                                                className={cx(
                                                  'suggestion-item'
                                                )}
                                                onClick={e => {
                                                  e.stopPropagation();
                                                  handleSelectInlineSuggestion(
                                                    suggestion
                                                  );
                                                }}
                                              >
                                                {suggestion}
                                              </button>
                                            )
                                          )}
                                        </div>
                                      )}
                                  </div>
                                </div>
                                <div className={cx('form-group')}>
                                  <label className={cx('form-label')}>
                                    {t(
                                      'dashboard.profileEditModal.descriptionLabel'
                                    )}
                                  </label>
                                  <textarea
                                    className={cx('form-textarea')}
                                    value={inlineEditForm.description}
                                    onChange={e =>
                                      setInlineEditForm(prev => ({
                                        ...prev,
                                        description: e.target.value,
                                      }))
                                    }
                                    placeholder={t(
                                      'dashboard.profileEditModal.descriptionPlaceholder'
                                    )}
                                    rows={2}
                                    onClick={e => e.stopPropagation()}
                                  />
                                </div>
                                <div className={cx('inline-edit-actions')}>
                                  <Button
                                    variant="secondary"
                                    size="sm"
                                    onClick={e => {
                                      e.stopPropagation();
                                      handleCancelInlineEdit();
                                    }}
                                  >
                                    {t('common.cancel')}
                                  </Button>
                                  <Button
                                    variant="primary"
                                    size="sm"
                                    onClick={e => {
                                      e.stopPropagation();
                                      handleSaveInlineEdit(profile.id);
                                    }}
                                  >
                                    {t('common.save')}
                                  </Button>
                                </div>
                              </div>
                            ) : (
                              <>
                                <div className={cx('profile-content')}>
                                  <div className={cx('profile-history-badge')}>
                                    {t(
                                      'dashboard.recipientSelectModal.fromHistory'
                                    )}
                                  </div>
                                  <div className={cx('profile-name')}>
                                    {profile.name}
                                  </div>
                                  {profile.email && (
                                    <div className={cx('profile-email')}>
                                      {profile.email}
                                    </div>
                                  )}
                                  {profile.description && (
                                    <div className={cx('profile-description')}>
                                      {profile.description}
                                    </div>
                                  )}
                                </div>
                                <div className={cx('profile-actions')}>
                                  <button
                                    className={cx('action-button')}
                                    onClick={e => handleEditProfile(profile, e)}
                                    aria-label={t('common.edit')}
                                    type="button"
                                  >
                                    <Edit2 size={14} />
                                  </button>
                                </div>
                              </>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </SortableContext>
                </DndContext>
              )}
            </div>

            {/* メールが取得できない場合の表示 */}
            {allCustomAndHistoryProfiles.length === 0 && (
              <div className={cx('empty-state')}>
                <p>{t('dashboard.recipientSelectModal.noRecipients')}</p>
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
                      {t('dashboard.recipientSelectModal.connecting')}
                    </>
                  ) : (
                    <>
                      <GoogleIcon />
                      {t('dashboard.recipientSelectModal.connectGoogle')}
                    </>
                  )}
                </Button>
              </div>
            )}
          </div>

          {/* プロフィール編集モーダル */}
          <ProfileEditModal
            isOpen={isProfileEditModalOpen}
            profile={editingProfile}
            onClose={() => {
              setIsProfileEditModalOpen(false);
              setEditingProfile(null);
            }}
            onSave={handleSaveProfile}
          />
        </div>
      </div>
    </>,
    document.body
  );
};

export default RecipientSelectModal;
