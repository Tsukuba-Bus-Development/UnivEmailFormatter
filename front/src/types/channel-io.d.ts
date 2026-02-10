/**
 * Channel.io Type Definitions
 */

interface ChannelIOUser {
  id: string;
  memberId?: string;
  name?: string;
  email?: string;
  [key: string]: unknown;
}

interface ChannelIOBootOption {
  pluginKey: string;
  memberId?: string;
  memberHash?: string;
  profile?: {
    name?: string;
    email?: string;
    mobileNumber?: string;
    [key: string]: unknown;
  };
  customLauncherSelector?: string;
  hideChannelButtonOnBoot?: boolean;
  language?: string;
  trackDefaultEvent?: boolean;
  trackUtmSource?: boolean;
}

interface ChannelIO {
  (
    command: 'boot',
    option: ChannelIOBootOption,
    callback?: (error: Error | null, user: ChannelIOUser) => void
  ): void;
  (command: 'shutdown'): void;
  (command: 'showMessenger'): void;
  (command: 'hideMessenger'): void;
  (command: 'openChat', chatId?: string, message?: string): void;
  (
    command: 'track',
    eventName: string,
    eventProperty?: Record<string, unknown>
  ): void;
  (command: 'onShowMessenger', callback: () => void): void;
  (command: 'onHideMessenger', callback: () => void): void;
  (command: 'onBadgeChanged', callback: (count: number) => void): void;
  c: (args: unknown) => void;
  q: unknown[];
}

interface Window {
  ChannelIO?: ChannelIO;
  ChannelIOInitialized?: boolean;
}
