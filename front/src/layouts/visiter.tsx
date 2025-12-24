import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useLocation } from '@tanstack/react-router';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';

import './visiter.css';
import Button from '../components/common/Button/Button.tsx';
import {
  DashboardSidebarRecipientContext,
  type DashboardSidebarRecipientContextValue,
  type SidebarRecipientOption,
  type SidebarRecipientConfig,
} from './dashboardSidebarRecipient';

interface VisiterLayoutProps {
  children: React.ReactNode;
  title?: string;
}

const VisiterLayout: React.FC<VisiterLayoutProps> = ({
  children,
  title = 'Email Formatter',
}) => {
  const [session, setSession] = useState<Session | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isSmallScreen, setIsSmallScreen] = useState(
    typeof window !== 'undefined' ? window.innerWidth < 1100 : false
  );
  const navigate = useNavigate();
  const location = useLocation();
  const isDashboardPage = location.pathname.startsWith('/dashboard');
  const isAuthenticated = Boolean(session);
  const isDashboardView = isAuthenticated && isDashboardPage;

  useEffect(() => {
    // Supabaseのセッション状態を監視
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!isDashboardView) {
      setIsSidebarOpen(false);
      setIsSmallScreen(false);
    } else {
      // 1100px以上の画面ではデフォルトで開く、それ以下では閉じる
      const isLargeScreen = window.innerWidth >= 1100;
      const smallScreen = window.innerWidth < 1100;
      setIsSmallScreen(smallScreen);
      setIsSidebarOpen(isLargeScreen);
    }
  }, [isDashboardView]);

  // ウィンドウリサイズ時の処理
  useEffect(() => {
    if (!isDashboardView) return;

    const handleResize = () => {
      const isLargeScreen = window.innerWidth >= 1100;
      const smallScreen = window.innerWidth < 1100;
      setIsSmallScreen(smallScreen);
      setIsSidebarOpen(isLargeScreen);
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [isDashboardView]);

  // モバイルでメニューが開いているときのスクロール防止とEscキー対応
  useEffect(() => {
    if (!isDashboardView) return;

    if (isSidebarOpen && isSmallScreen) {
      // スクロールを無効化
      document.body.style.overflow = 'hidden';

      // Escキーでメニューを閉じる
      const handleEscape = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          setIsSidebarOpen(false);
        }
      };

      document.addEventListener('keydown', handleEscape);

      return () => {
        document.body.style.overflow = '';
        document.removeEventListener('keydown', handleEscape);
      };
    } else {
      document.body.style.overflow = '';
    }
  }, [isSidebarOpen, isSmallScreen, isDashboardView]);

  useEffect(() => {
    const marketingTitle = `${title} - ログイン不要で試せる高機能メール校正ウェブアプリ`;
    const authenticatedTitle = title;

    if (typeof document !== 'undefined') {
      document.title = session ? authenticatedTitle : marketingTitle;
    }
  }, [session, title]);

  // 認証画面かどうかを判定
  const authPaths = [
    '/login',
    '/signup',
    '/forgot-password',
    '/reset-password',
    '/confirm-email',
  ];
  const isAuthPage = authPaths.includes(location.pathname);

  const sidebarLinks = [
    { label: '設定', path: '/dashboard/settings', available: false },
  ];

  const [recipientConfig, setRecipientConfig] =
    useState<SidebarRecipientConfig | null>(null);

  const registerRecipientConfig = useCallback(
    (config: SidebarRecipientConfig | null) => {
      setRecipientConfig(config);
    },
    []
  );

  useEffect(() => {
    if (!isDashboardView) {
      setRecipientConfig(null);
    }
  }, [isDashboardView]);

  const sidebarContextValue = useMemo<DashboardSidebarRecipientContextValue>(
    () => ({
      registerRecipientConfig,
    }),
    [registerRecipientConfig]
  );

  const handleRecipientChange = useCallback(
    (value: string) => {
      if (recipientConfig) {
        recipientConfig.onChange(value);
      }
    },
    [recipientConfig]
  );

  const handleMailFetch = useCallback(() => {
    navigate({ to: '/google/auth' });
    if (typeof window !== 'undefined' && window.innerWidth < 1100) {
      setIsSidebarOpen(false);
    }
  }, [navigate]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setSession(null);
    navigate({ to: '/' });
  };

  const formatRecipientOptionLabel = useCallback(
    (option: SidebarRecipientOption) => {
      const countLabel =
        typeof option.emailCount === 'number'
          ? `${option.emailCount}件の過去メール`
          : undefined;
      const meta = countLabel ?? option.description;
      return meta ? `${option.label} - ${meta}` : option.label;
    },
    []
  );

  return (
    <DashboardSidebarRecipientContext.Provider value={sidebarContextValue}>
      <div
        className={`visiter-layout${isDashboardView ? ' is-dashboard' : ''} ${
          isSidebarOpen ? 'sidebar-open' : 'sidebar-collapsed'
        }`}
      >
        {/* ヘッダー */}
        {!isDashboardView && (
          <header className="visiter-header" role="banner">
            <div className="header-container">
              <div className="header-content">
                <div className="brand-section">
                  <h1 className="app-title">{title}</h1>
                  <p className="app-subtitle">
                    あなたの文章を、適切な敬語でより丁寧に。
                  </p>
                </div>
                {!isAuthPage && (
                  <nav
                    className="auth-nav"
                    role="navigation"
                    aria-label="認証メニュー"
                  >
                    <>
                      <Button
                        variant="primary"
                        aria-label="ログイン"
                        onClick={() => {
                          navigate({ to: '/login' });
                        }}
                      >
                        ログイン
                      </Button>
                      <Button
                        variant="outline"
                        aria-label="新規登録"
                        onClick={() => {
                          navigate({ to: '/signup' });
                        }}
                      >
                        新規登録
                      </Button>
                    </>
                  </nav>
                )}
              </div>
            </div>
          </header>
        )}

        {/* メインコンテンツエリア */}
        <div className="visiter-main">
          <div className="main-container">
            <div className="layout-content">
              {isDashboardView && (
                <>
                  {/* オーバーレイ（1100px以下でメニューが開いている時のみ表示） */}
                  {isSidebarOpen && isSmallScreen && (
                    <div
                      className="sidebar-overlay"
                      onClick={() => setIsSidebarOpen(false)}
                      aria-hidden="true"
                    />
                  )}
                  <aside
                    className="sidebar"
                    role="navigation"
                    aria-label="ダッシュボードメニュー"
                  >
                  <div className="sidebar-top">
                    <div className="sidebar-header">
                      <h2 className="sidebar-title">Email Formatter</h2>
                      <p className="sidebar-tagline">
                        ~AI文章構成ツール~
                        <br />
                        あなたの文章を、適切な敬語でより丁寧に。
                      </p>
                    </div>
                    <button
                      type="button"
                      className="sidebar-toggle"
                      aria-label="サイドバーを開閉"
                      aria-expanded={isSidebarOpen}
                      onClick={() => setIsSidebarOpen(prev => !prev)}
                    >
                      <span
                        className={`hamburger-icon${isSidebarOpen ? ' is-open' : ''}`}
                        aria-hidden="true"
                      />
                    </button>
                  </div>
                  <div className="sidebar-content">
                    <nav className="sidebar-nav">
                      {/* ダッシュボードリンク */}
                      {sidebarLinks
                        .filter(item => item.path === '/dashboard')
                        .map(item => {
                          const isActive = location.pathname.startsWith(
                            item.path
                          );
                          return (
                            <button
                              key={item.path}
                              type="button"
                              className={`sidebar-link${isActive ? ' is-active' : ''}`}
                              onClick={() => {
                                if (
                                  item.available &&
                                  item.path === '/dashboard'
                                ) {
                                  navigate({ to: '/dashboard' });
                                  // モバイルでメニューを閉じる
                                  if (window.innerWidth < 1100) {
                                    setIsSidebarOpen(false);
                                  }
                                }
                              }}
                              disabled={!item.available}
                              aria-current={isActive ? 'page' : undefined}
                            >
                              {item.label}
                              {!item.available && (
                                <span className="sidebar-comingsoon">
                                  近日公開
                                </span>
                              )}
                            </button>
                          );
                        })}

                      {/* 送信先セクション - ダッシュボードと設定の間 */}
                      {recipientConfig && (
                        <div className="sidebar-section sidebar-recipient">
                          <label
                            htmlFor="recipient-select"
                            className="sidebar-section-title"
                          >
                            送信先
                          </label>
                          <select
                            id="recipient-select"
                            className="sidebar-recipient-select"
                            value={recipientConfig.currentValue}
                            onChange={e =>
                              handleRecipientChange(e.target.value)
                            }
                            aria-label="送信先を選択"
                          >
                            {recipientConfig.placeholder && (
                              <option value="">
                                {recipientConfig.placeholder}
                              </option>
                            )}
                            {recipientConfig.options.map(option => (
                              <option key={option.value} value={option.value}>
                                {formatRecipientOptionLabel(option)}
                              </option>
                            ))}
                          </select>
                          {recipientConfig.helperText && (
                            <small className="sidebar-recipient-helper">
                              {recipientConfig.helperText}
                            </small>
                          )}
                        </div>
                      )}

                      <div className="sidebar-section sidebar-mail">
                        <p className="sidebar-section-title">メール取得</p>
                        <Button
                          variant="primary"
                          className="sidebar-mail-button"
                          aria-label="メールを取得"
                          onClick={handleMailFetch}
                        >
                          メールを取得
                        </Button>
                        <p className="sidebar-mail-helper">
                          Gmail連携画面を開いて過去メールを取得します
                        </p>
                      </div>

                      {/* 設定リンク */}
                      {sidebarLinks
                        .filter(item => item.path !== '/dashboard')
                        .map(item => {
                          const isActive = location.pathname.startsWith(
                            item.path
                          );
                          return (
                            <button
                              key={item.path}
                              type="button"
                              className={`sidebar-link${isActive ? ' is-active' : ''}`}
                              onClick={() => {
                                if (
                                  item.available &&
                                  item.path === '/dashboard'
                                ) {
                                  navigate({ to: '/dashboard' });
                                  // モバイルでメニューを閉じる
                                  if (window.innerWidth < 1100) {
                                    setIsSidebarOpen(false);
                                  }
                                }
                              }}
                              disabled={!item.available}
                              aria-current={isActive ? 'page' : undefined}
                            >
                              {item.label}
                              {!item.available && (
                                <span className="sidebar-comingsoon">
                                  近日公開
                                </span>
                              )}
                            </button>
                          );
                        })}
                    </nav>

                    <div className="sidebar-section">
                      <p className="sidebar-section-title">アカウント</p>
                      <Button
                        variant="outline"
                        className="sidebar-logout"
                        aria-label="ログアウト"
                        onClick={handleLogout}
                      >
                        ログアウト
                      </Button>
                    </div>
                    <div className="sidebar-footer">
                      <p className="sidebar-support-title">サポート</p>
                      <p className="sidebar-support-text">
                        ご不明点はお気軽にお問い合わせください。
                      </p>
                      <Button
                        variant="outline"
                        aria-label="ヘルプセンター"
                        onClick={() => {
                          alert('ヘルプセンター機能は現在準備中です。');
                        }}
                      >
                        ヘルプセンター
                      </Button>
                    </div>
                  </div>
                </aside>
                </>
              )}
              {/* メインコンテンツ */}
              <main
                className="main-content"
                role="main"
                aria-label="メインコンテンツ"
              >
                {/* モバイル用ハンバーガーボタン */}
                {isDashboardView && (
                  <button
                    type="button"
                    className="mobile-menu-button"
                    aria-label="メニューを開く"
                    aria-expanded={isSidebarOpen}
                    onClick={() => setIsSidebarOpen(true)}
                  >
                    <span className="hamburger-icon" aria-hidden="true" />
                  </button>
                )}
                {children}
              </main>
            </div>
          </div>
        </div>

        <footer>
          <div className="footer-links">
            <a href="/term" className="footer-link">
              利用規約
            </a>
            <a href="/policy" className="footer-link">
              プライバシーポリシー
            </a>
          </div>
          <div className="footer-copy">&copy; 2025 つくばバス開発 (仮)</div>
        </footer>
      </div>
    </DashboardSidebarRecipientContext.Provider>
  );
};

export default VisiterLayout;
