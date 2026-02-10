import { useState, useEffect, useRef, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useChannelIO } from '../../hooks/useChannelIO';
import { supabase } from '../../lib/supabase';
import './SupportChat.css';

type SupportMessage = {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  requestContent?: string;
  suggestions?: SupportQuickReply[];
  timestamp: string;
  actions?: {
    type: 'channel-io-switch';
    message?: string;
  };
};

type SupportToolType = 'feedback' | 'inquiry';

type SupportChatMode = 'feedback' | 'support';

type SupportQuickReply = {
  id: string;
  label: string;
  value: string;
};

type SupportResponse = {
  ticketId: string;
  status: 'ok' | 'fallback';
  receivedAt: string;
  tool?: {
    type: SupportToolType;
    handled: boolean;
    error?: string;
    message?: string;
  };
  feedback?: {
    sentToDiscord: boolean;
    discordError?: string;
    threadId?: string;
  };
  message: string;
  userMessage: string;
  suggestions?: SupportQuickReply[];
};

const STORAGE_KEY = 'support-chat-history';

type SupportChatStorage = {
  messages: SupportMessage[];
  ticketId: string | null;
  discordThreadId: string | null;
  isInquiryMode?: boolean;
};

const getInitialMessages = (mode: SupportChatMode): SupportMessage[] => [
  {
    id: `welcome-${mode}`,
    role: 'assistant',
    content:
      mode === 'support'
        ? 'お問い合わせありがとうございます。こちらはサポート担当の自動アシスタントでございます。\nお困りのことやご質問をご入力いただくか、下のボタンから該当するものをお選びください。'
        : '気になった点やご要望、ご感想など、どんなことでも教えてください！',
    timestamp: new Date().toISOString(),
  },
];

const normalizeLanguage = (lang?: string): 'ja' | 'en' =>
  lang?.startsWith('en') ? 'en' : 'ja';

export interface SupportChatProps {
  externalOpen?: boolean;
  onExternalOpenChange?: (open: boolean) => void;
  mode?: SupportChatMode;
  variant?: 'floating' | 'sidebar';
  showToggle?: boolean;
}

const SupportChat = ({
  externalOpen,
  onExternalOpenChange,
  mode = 'feedback',
  variant = 'floating',
  showToggle = true,
}: SupportChatProps) => {
  const { t, i18n } = useTranslation();
  const uiLanguage = normalizeLanguage(i18n.language);
  const [internalIsOpen, setInternalIsOpen] = useState(false);
  const isOpen = externalOpen ?? internalIsOpen;
  const setIsOpen = onExternalOpenChange ?? setInternalIsOpen;
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const messageEndRef = useRef<HTMLDivElement | null>(null);
  const hasRestoredOpenStateRef = useRef(false);
  const [messages, setMessages] = useState<SupportMessage[]>(() => {
    if (typeof window === 'undefined') return getInitialMessages(mode);
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (!stored) return getInitialMessages(mode);
    try {
      const parsed = JSON.parse(stored) as SupportChatStorage;
      if (Array.isArray(parsed?.messages) && parsed.messages.length > 0) {
        return parsed.messages;
      }
      return getInitialMessages(mode);
    } catch (storageError) {
      console.warn('Failed to load support chat history:', storageError);
      return getInitialMessages(mode);
    }
  });
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isChannelIOOpen, setIsChannelIOOpen] = useState(false);
  const isChannelIOOpenRef = useRef(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [quickReplies, setQuickReplies] = useState<SupportQuickReply[]>([]);
  const [isInquiryMode, setIsInquiryMode] = useState(() => {
    if (typeof window === 'undefined') return false;
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (!stored) return false;
    try {
      const parsed = JSON.parse(stored) as SupportChatStorage;
      return parsed?.isInquiryMode ?? false;
    } catch (storageError) {
      console.warn('Failed to load support inquiry mode:', storageError);
      return false;
    }
  });
  const [ticketId, setTicketId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (!stored) return null;
    try {
      const parsed = JSON.parse(stored) as SupportChatStorage;
      return parsed?.ticketId ?? null;
    } catch (storageError) {
      console.warn('Failed to load support ticketId:', storageError);
      return null;
    }
  });
  const [discordThreadId, setDiscordThreadId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (!stored) return null;
    try {
      const parsed = JSON.parse(stored) as SupportChatStorage;
      return parsed?.discordThreadId ?? null;
    } catch (storageError) {
      console.warn('Failed to load support discordThreadId:', storageError);
      return null;
    }
  });
  const [showClearHistoryButton, setShowClearHistoryButton] = useState(false);
  const [showClearConfirmDialog, setShowClearConfirmDialog] = useState(false);

  useEffect(() => {
    if (hasRestoredOpenStateRef.current) return;
    if (typeof window === 'undefined') return;
    hasRestoredOpenStateRef.current = true;
  }, [externalOpen, onExternalOpenChange]);

  useEffect(() => {
    if (!hasRestoredOpenStateRef.current) return;
    if (typeof window === 'undefined') return;
    const payload: SupportChatStorage = {
      messages,
      ticketId,
      discordThreadId,
      isInquiryMode,
    };
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch (storageError) {
      console.warn('Failed to save support chat history:', storageError);
    }
  }, [messages, ticketId, discordThreadId, isInquiryMode, isOpen]);

  const apiBase = import.meta.env.VITE_API_BASE_URL ?? '';
  const channelIOKey = import.meta.env.VITE_CHANNEL_IO_PLUGIN_KEY ?? '';

  useEffect(() => {
    let isCancelled = false;

    const fetchQuickReplies = async () => {
      try {
        const response = await fetch(
          `${apiBase}/api/v1/support/options?mode=${mode}&language=${uiLanguage}`
        );
        if (!response.ok) {
          throw new Error('Failed to load quick replies');
        }
        const data = (await response.json()) as {
          options?: SupportQuickReply[];
        };
        if (!isCancelled) {
          setQuickReplies(Array.isArray(data.options) ? data.options : []);
        }
      } catch (fetchError) {
        console.warn('Failed to load support quick replies:', fetchError);
        if (!isCancelled) {
          setQuickReplies([]);
        }
      }
    };

    void fetchQuickReplies();

    return () => {
      isCancelled = true;
    };
  }, [apiBase, mode, uiLanguage]);

  // 外部制御の場合、externalOpenが変更されたら同期
  useEffect(() => {
    if (externalOpen !== undefined && externalOpen !== isOpen) {
      setInternalIsOpen(externalOpen);
    }
  }, [externalOpen, isOpen]);

  useEffect(() => {
    if (isOpen && !isInquiryMode) {
      inputRef.current?.focus();
    }
  }, [isOpen, isInquiryMode]);

  useEffect(() => {
    if (!isOpen) return;
    messageEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    if (!isInquiryMode) {
      inputRef.current?.focus();
    }
  }, [messages, isOpen, isInquiryMode]);

  useEffect(() => {
    setIsInquiryMode(false);
  }, [mode]);

  useEffect(() => {
    const shouldResetMessages =
      messages.length === 1 && messages[0]?.id?.startsWith('welcome-');
    if (!shouldResetMessages) return;
    if (messages[0]?.id === `welcome-${mode}`) return;
    setMessages(getInitialMessages(mode));
  }, [mode, messages]);

  // チャットが開かれた時に履歴があるかチェックし、ボタン表示状態を更新
  useEffect(() => {
    if (!isOpen) {
      setShowClearHistoryButton(false);
      return;
    }
    // 履歴があるかチェック（welcomeメッセージ以外のメッセージがあるか）
    const hasHistory =
      messages.length > 1 || messages.some(m => !m.id?.startsWith('welcome-'));
    setShowClearHistoryButton(hasHistory);
  }, [isOpen, messages]);

  // ユーザーが入力したらボタンを非表示にする
  useEffect(() => {
    if (input.trim().length > 0) {
      setShowClearHistoryButton(false);
    }
  }, [input]);

  // ユーザーセッションからメールアドレスを取得
  useEffect(() => {
    const getUser = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (session?.user?.email) {
        setUserEmail(session.user.email);
      }
    };
    void getUser();
  }, []);

  // Channel.io初期化
  const { openChat: openChannelIO, showMessenger } = useChannelIO({
    pluginKey: channelIOKey,
    autoHide: true, // 標準のChannel.ioボタンは非表示
    userEmail: userEmail ?? undefined,
    onHideMessenger: () => {
      // Channel.ioが閉じたらサポートチャットを再表示
      // ただし、isChannelIOOpenRef.currentがtrueの場合のみ（意図的に開いた場合）
      if (isChannelIOOpenRef.current) {
        console.log('Channel.io messenger closed, showing support chat');
        setIsChannelIOOpen(false);
        setIsOpen(true);
      }
    },
  });

  // isChannelIOOpenの変更をrefに同期
  useEffect(() => {
    isChannelIOOpenRef.current = isChannelIOOpen;
  }, [isChannelIOOpen]);

  const clearActionButtons = (currentMessages: SupportMessage[]) =>
    currentMessages.map(message =>
      message.actions?.type === 'channel-io-switch'
        ? { ...message, actions: undefined }
        : message
    );

  // 入力テキストの言語を検出（簡易版：日本語文字が含まれているかで判定）
  const detectLanguage = (text: string): 'ja' | 'en' => {
    // 日本語文字（ひらがな、カタカナ、漢字）が含まれているかチェック
    const japanesePattern = /[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FAF]/;
    return japanesePattern.test(text) ? 'ja' : 'en';
  };

  const sendMessage = async (override?: {
    display: string;
    value?: string;
  }) => {
    const displayText = (override?.display ?? input).trim();
    const requestText = (override?.value ?? displayText).trim();
    if (!displayText || isSending) return;

    setError(null);
    setIsSending(true);
    setInput('');

    const userMessage: SupportMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: displayText,
      requestContent: requestText,
      timestamp: new Date().toISOString(),
    };

    const nextMessages = [...clearActionButtons(messages), userMessage];
    setMessages(nextMessages);

    // ユーザーの入力言語を検出（入力が英語の場合は英語で返信）
    const detectedLanguage = detectLanguage(requestText);
    // UI言語と入力言語の両方を考慮（入力が英語の場合は英語を優先）
    const responseLanguage = detectedLanguage === 'en' ? 'en' : uiLanguage;

    try {
      const response = await fetch(`${apiBase}/api/v1/support`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: requestText,
          messages: nextMessages.map(message => ({
            role: message.role,
            content: message.requestContent ?? message.content,
          })),
          subject: t('support.subject'),
          email: userEmail,
          mode,
          language: responseLanguage,
          uiLanguage,
          inputLanguage: detectedLanguage,
          ...(ticketId ? { ticketId } : {}),
          ...(discordThreadId ? { discordThreadId } : {}),
          url: window.location.href,
          userAgent: navigator.userAgent,
        }),
      });

      if (!response.ok) {
        const body = await response.text();
        throw new Error(body || t('support.errorSendFailed'));
      }

      const data = (await response.json()) as SupportResponse;

      // アシスタントからの返信を追加
      const toolType = data.tool?.type;
      const toolMessage = data.tool?.message ?? requestText;
      const assistantMessage: SupportMessage = {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        content: data.message,
        timestamp: data.receivedAt,
        suggestions: data.suggestions,
        // フィードバックの場合は、メッセージにアクションボタンを付ける
        ...(toolType === 'feedback' && {
          actions: {
            type: 'channel-io-switch',
            message: toolMessage,
          },
        }),
      };
      setMessages(prev => [...prev, assistantMessage]);

      if (toolType === 'feedback') {
        setTicketId(data.ticketId);
      }
      if (data.feedback?.threadId) {
        setDiscordThreadId(data.feedback.threadId);
      }

      // 問い合わせの場合の処理
      if (toolType === 'inquiry') {
        // 入力欄を「サポートチャットを開く」ボタンに変更
        setIsInquiryMode(true);
        // すぐにChannel.ioを開く
        handleOpenChannelIO(toolMessage);
      }
    } catch (sendError) {
      const message =
        sendError instanceof Error
          ? sendError.message
          : t('support.errorSendFailed');
      setError(message);
    } finally {
      setIsSending(false);
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void sendMessage();
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // IME変換中は送信しない
    if (event.nativeEvent.isComposing) {
      return;
    }
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void sendMessage();
    }
  };

  const handleQuickReplyOption = (option: SupportQuickReply) => {
    if (isSending) return;
    setInput(option.label);
    void sendMessage({ display: option.label, value: option.value });
  };

  const handleOpenChannelIO = (prefilledMessage?: string) => {
    if (!channelIOKey) {
      console.error('Channel.io plugin key is not configured');
      setError(t('support.errorNotAvailable'));
      return;
    }

    // Channel.ioを開く前にサポートチャットを非表示
    setIsOpen(false);
    setIsChannelIOOpen(true);

    // Channel.ioを開く
    const ticketLine = ticketId ? t('support.ticketId', { id: ticketId }) : '';
    const message = [prefilledMessage, ticketLine].filter(Boolean).join('\n');

    // openChannelIOは同期的にエラーをthrowしないため、try-catchは不要
    // ただし、エラーが発生した場合は、onHideMessengerコールバックで処理される
    openChannelIO(message || undefined);
  };

  const notifyChannelIOSwitch = async () => {
    if (!discordThreadId) return;
    try {
      await fetch(`${apiBase}/api/v1/support`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'channelio-switch',
          language: uiLanguage,
          ...(ticketId ? { ticketId } : {}),
          discordThreadId,
          url: window.location.href,
          userAgent: navigator.userAgent,
        }),
      });
    } catch (notifyError) {
      console.warn('Failed to notify Channel.io switch:', notifyError);
    }
  };

  const handleSwitchToChannelIO = (message?: string) => {
    setMessages(prev => clearActionButtons(prev));
    setIsInquiryMode(true);
    void notifyChannelIOSwitch();
    handleOpenChannelIO(message);
  };

  const handleShowChannelIO = () => {
    if (!channelIOKey) {
      console.error('Channel.io plugin key is not configured');
      setError(t('support.errorNotAvailable'));
      return;
    }

    try {
      // Channel.ioを開く前にサポートチャットを非表示
      setIsOpen(false);
      setIsChannelIOOpen(true);
      // メッセンジャーを表示（チャット一覧を表示、新しいチャットは開かない）
      showMessenger();
    } catch (err) {
      console.error('Failed to open Channel.io:', err);
      // エラー時はサポートチャットを再表示（エラーメッセージは表示しない）
      setIsOpen(true);
      setIsChannelIOOpen(false);
    }
  };

  const handleClearHistory = () => {
    // localStorageから履歴を削除
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.removeItem(STORAGE_KEY);
      } catch (storageError) {
        console.warn('Failed to clear support chat history:', storageError);
      }
    }
    // メッセージを初期化
    setMessages(getInitialMessages(mode));
    // 関連データもリセット
    setTicketId(null);
    setDiscordThreadId(null);
    // ボタンとモーダルを非表示
    setShowClearHistoryButton(false);
    setShowClearConfirmDialog(false);
  };

  const shouldShowQuickReplies =
    mode === 'support' &&
    !isInquiryMode &&
    !messages.some(message => message.role === 'user') &&
    quickReplies.length > 0;

  const inputPlaceholder =
    mode === 'support'
      ? t('support.placeholderSupport')
      : t('support.placeholderFeedback');

  return (
    <>
      <div className="support-chat" data-open={isOpen} data-variant={variant}>
        {isOpen && (
          <section
            className="support-chat-panel"
            aria-label={t('support.ariaLabelPanel')}
          >
            <header className="support-chat-header">
              <div>
                <p className="support-chat-title">{t('support.title')}</p>
                <p className="support-chat-subtitle">{t('support.subtitle')}</p>
              </div>
              <button
                type="button"
                className="support-chat-close"
                onClick={() => setIsOpen(false)}
                aria-label={t('support.close')}
              >
                ×
              </button>
            </header>
            <div className="support-chat-body" role="log" aria-live="polite">
              {messages.map(message => (
                <div
                  key={message.id}
                  className={`support-chat-message is-${message.role}`}
                >
                  <p className="support-chat-text">{message.content}</p>
                  {message.actions?.type === 'channel-io-switch' && (
                    <button
                      type="button"
                      className="support-chat-switch-button"
                      onClick={() =>
                        handleSwitchToChannelIO(message.actions?.message)
                      }
                    >
                      {t('support.switchToSupport')}
                    </button>
                  )}
                  {message.suggestions && message.suggestions.length > 0 && (
                    <div className="support-chat-actions">
                      {message.suggestions.map(option => (
                        <button
                          key={option.id}
                          type="button"
                          className="support-chat-action-button secondary"
                          onClick={() => handleQuickReplyOption(option)}
                          disabled={isSending}
                        >
                          {option.label}
                        </button>
                      ))}
                    </div>
                  )}
                  <span className="support-chat-time">
                    {new Date(message.timestamp).toLocaleTimeString(
                      i18n.language === 'ja' ? 'ja-JP' : 'en-US',
                      {
                        hour: '2-digit',
                        minute: '2-digit',
                      }
                    )}
                  </span>
                </div>
              ))}
              {shouldShowQuickReplies && (
                <div className="support-chat-actions">
                  {quickReplies.map(option => (
                    <button
                      key={option.id}
                      type="button"
                      className="support-chat-action-button secondary"
                      onClick={() => handleQuickReplyOption(option)}
                      disabled={isSending}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              )}
              {error && (
                <div className="support-chat-error" role="alert">
                  {error}
                </div>
              )}
              <div ref={messageEndRef} />
            </div>
            {!isInquiryMode && showClearHistoryButton && (
              <div className="support-chat-clear-container">
                <button
                  type="button"
                  className="support-chat-clear-button"
                  onClick={() => setShowClearConfirmDialog(true)}
                >
                  {t('support.clearHistory')}
                </button>
              </div>
            )}
            {!isInquiryMode ? (
              <form className="support-chat-input" onSubmit={handleSubmit}>
                <textarea
                  ref={inputRef}
                  rows={2}
                  placeholder={inputPlaceholder}
                  value={input}
                  onChange={event => setInput(event.target.value)}
                  onKeyDown={handleKeyDown}
                  disabled={isSending}
                  aria-label={t('support.ariaLabel')}
                />
                <button type="submit" disabled={isSending || !input.trim()}>
                  {isSending ? t('support.sending') : t('support.send')}
                </button>
              </form>
            ) : (
              <div className="support-chat-footer">
                <button
                  type="button"
                  className="support-chat-open-button"
                  onClick={handleShowChannelIO}
                >
                  {t('support.openSupportChat')}
                </button>
              </div>
            )}
          </section>
        )}
        {showToggle && !isChannelIOOpen && (
          <button
            type="button"
            className="support-chat-toggle"
            onClick={() => setIsOpen(!isOpen)}
            aria-label={isOpen ? t('support.close') : t('support.open')}
            aria-expanded={isOpen}
          >
            <span className="support-chat-toggle-label">
              {t('support.toggleLabel')}
            </span>
            <span className="support-chat-toggle-icon" aria-hidden="true">
              💬
            </span>
          </button>
        )}
      </div>
      {showClearConfirmDialog && (
        <div
          className="support-dialog-overlay"
          onClick={() => setShowClearConfirmDialog(false)}
        >
          <div className="support-dialog" onClick={e => e.stopPropagation()}>
            <h3>{t('support.clearHistoryConfirm')}</h3>
            <p>{t('support.clearHistoryConfirmMessage')}</p>
            <div className="support-dialog-actions">
              <button
                type="button"
                className="support-dialog-button secondary"
                onClick={() => setShowClearConfirmDialog(false)}
              >
                {t('support.clearHistoryCancel')}
              </button>
              <button
                type="button"
                className="support-dialog-button primary"
                onClick={handleClearHistory}
              >
                {t('support.clearHistoryYes')}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default SupportChat;
