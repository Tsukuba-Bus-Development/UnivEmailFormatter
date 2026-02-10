import { useEffect, useRef, useState } from 'react';

export interface UseChannelIOOptions {
  pluginKey: string;
  autoHide?: boolean; // 自動でボタンを非表示にするか
  userEmail?: string; // ユーザーのメールアドレス
  onHideMessenger?: () => void; // メッセンジャーが閉じたときのコールバック
}

interface ChannelIOError extends Error {
  type?: string;
  status?: number;
  language?: string;
}

export interface UseChannelIOReturn {
  isReady: boolean;
  openChat: (message?: string) => void;
  showMessenger: () => void;
  shutdown: () => void;
}

/**
 * Channel.io SDKを初期化・制御するフック
 */
export function useChannelIO(options: UseChannelIOOptions): UseChannelIOReturn {
  const { pluginKey, autoHide = true, userEmail, onHideMessenger } = options;
  const isReadyRef = useRef(false);
  const [isReady, setIsReady] = useState(false);
  const onHideMessengerRef = useRef(onHideMessenger);

  // コールバック関数を最新の状態に保つ
  useEffect(() => {
    onHideMessengerRef.current = onHideMessenger;
  }, [onHideMessenger]);

  useEffect(() => {
    if (!pluginKey) {
      console.warn('Channel.io plugin key is not provided');
      return;
    }

    if (typeof window === 'undefined' || !window.ChannelIO) {
      console.error('Channel.io SDK not loaded');
      return;
    }

    // Channel.ioを初期化
    const bootOptions: ChannelIOBootOption = {
      pluginKey,
      hideChannelButtonOnBoot: autoHide,
      language: 'ja',
      ...(userEmail && {
        profile: {
          email: userEmail,
        },
      }),
    };

    window.ChannelIO('boot', bootOptions, (error, user) => {
      if (error) {
        const channelError = error as ChannelIOError;
        // URL制約エラー（403）の場合は警告のみ（開発環境でよく発生）
        if (
          channelError.type === 'constraintUrlError' ||
          channelError.status === 403
        ) {
          console.warn(
            'Channel.io URL constraint error (likely localhost not allowed):',
            channelError
          );
          // 開発環境ではChannel.ioを無効化して続行
          return;
        }
        // その他のエラーは通常通りログ出力
        console.error('Channel.io boot error:', error);
      } else {
        console.log('Channel.io booted successfully:', user);
        isReadyRef.current = true;
        setIsReady(true);
      }
    });

    // メッセンジャーが閉じたときのイベントリスナー
    // refを使用して最新のコールバックを呼び出す
    window.ChannelIO('onHideMessenger', () => {
      if (onHideMessengerRef.current) {
        onHideMessengerRef.current();
      }
    });

    // クリーンアップ: コンポーネントアンマウント時にシャットダウン
    return () => {
      if (window.ChannelIO) {
        window.ChannelIO('shutdown');
        isReadyRef.current = false;
        setIsReady(false);
      }
    };
  }, [pluginKey, autoHide, userEmail]);

  const openChat = (message?: string) => {
    if (!window.ChannelIO) {
      console.error('Channel.io is not available');
      return;
    }

    if (!isReadyRef.current) {
      console.warn('Channel.io is not ready yet');
    }

    window.ChannelIO('openChat', undefined, message);
  };

  const showMessenger = () => {
    if (!window.ChannelIO) {
      console.error('Channel.io is not available');
      return;
    }

    if (!isReadyRef.current) {
      console.warn('Channel.io is not ready yet');
    }

    window.ChannelIO('showMessenger');
  };

  const shutdown = () => {
    if (window.ChannelIO) {
      window.ChannelIO('shutdown');
      isReadyRef.current = false;
    }
  };

  return {
    isReady,
    openChat,
    showMessenger,
    shutdown,
  };
}
