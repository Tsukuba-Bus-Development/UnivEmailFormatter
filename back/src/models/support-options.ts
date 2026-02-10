export type SupportChatMode = 'feedback' | 'support';

export type SupportQuickReplyOption = {
  id: string;
  label: string;
  value: string;
  modes: SupportChatMode[];
};

export const SUPPORT_QUICK_REPLIES: SupportQuickReplyOption[] = [
  {
    id: 'account-login',
    label: 'アカウント',
    value: 'アカウントについて質問があります。',
    modes: ['support'],
  },
  {
    id: 'proofreading-howto',
    label: '校正方法',
    value: '校正方法について質問があります。',
    modes: ['support'],
  },
  {
    id: 'mail-integration',
    label: 'メール連携',
    value: 'メール連携について質問があります。',
    modes: ['support'],
  },
  {
    id: 'extension-install',
    label: '拡張機能',
    value: '拡張機能について質問があります。',
    modes: ['support'],
  },
];
