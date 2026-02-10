// プロフィールの種類
export type ProfileType = 'basic' | 'custom' | 'history';

// 基本プロフィールの種類
export type BasicProfileType =
  | 'colleague'
  | 'superior'
  | 'subordinate'
  | 'customer'
  | 'senior'
  | 'professor';

// プロフィールインターフェース
export interface Profile {
  id: string;
  type: ProfileType;
  name: string; // 表示名
  email?: string; // メールアドレス（履歴ベースまたはカスタムの場合）
  relationship?: BasicProfileType | string; // 関係性
  description?: string; // 説明（カスタムプロフィール用）
  createdAt?: string;
  updatedAt?: string;
}

// 基本プロフィールの定義
export const BASIC_PROFILES: Profile[] = [
  {
    id: 'basic-colleague',
    type: 'basic',
    name: '同期・同僚',
    relationship: 'colleague',
  },
  {
    id: 'basic-superior',
    type: 'basic',
    name: '上司',
    relationship: 'superior',
  },
  {
    id: 'basic-subordinate',
    type: 'basic',
    name: '部下',
    relationship: 'subordinate',
  },
  {
    id: 'basic-customer',
    type: 'basic',
    name: '取引先・顧客',
    relationship: 'customer',
  },
  {
    id: 'basic-senior',
    type: 'basic',
    name: '先輩',
    relationship: 'senior',
  },
  {
    id: 'basic-professor',
    type: 'basic',
    name: '教授',
    relationship: 'professor',
  },
];
