import React, { useEffect, useState } from 'react';
import { useNavigate, useLocation } from '@tanstack/react-router';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';

import './visiter.css';
import Button from '../components/common/Button/Button.tsx';
import LayoutFrame from '../components/layout/LayoutFrame';
import LayoutMainContainer from '../components/layout/LayoutMainContainer';
import LanguageSwitcher from '../components/common/LanguageSwitcher/LanguageSwitcher';
import { useTranslation } from 'react-i18next';

interface DashboardLayoutProps {
  children: React.ReactNode;
  title?: string;
}

const DashboardLayout: React.FC<DashboardLayoutProps> = ({
  children,
  title = 'Email Formatter',
}) => {
  const { t } = useTranslation();
  const [, setSession] = useState<Session | null>(null);
  const [isSupportChatOpen, setIsSupportChatOpen] = useState(false);
  const [supportChatMode, setSupportChatMode] = useState<
    'feedback' | 'support'
  >('feedback');
  const [isSidebarOpen, setIsSidebarOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1100 : false
  );
  const [isSmallScreen, setIsSmallScreen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 1100 : false
  );
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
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
    if (typeof document !== 'undefined') {
      document.title = title;
    }
  }, [title]);

  useEffect(() => {
    const handleResize = () => {
      const isLargeScreen = window.innerWidth >= 1100;
      const smallScreen = window.innerWidth < 1100;
      setIsSmallScreen(smallScreen);
      setIsSidebarOpen(isLargeScreen);
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    if (isSidebarOpen && isSmallScreen) {
      document.body.style.overflow = 'hidden';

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
    }

    document.body.style.overflow = '';
  }, [isSidebarOpen, isSmallScreen]);

  const sidebarLinks = [
    {
      label: t('layout.sidebar.settings'),
      path: '/dashboard/settings',
      available: false,
    },
  ];

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setSession(null);
    navigate({ to: '/' });
  };

  return (
    <LayoutFrame
      className={`is-dashboard ${isSidebarOpen ? 'sidebar-open' : 'sidebar-collapsed'}`}
      supportChatProps={{
        externalOpen: isSupportChatOpen,
        onExternalOpenChange: setIsSupportChatOpen,
        mode: supportChatMode,
        showToggle: false,
      }}
    >
      <LayoutMainContainer>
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
          aria-label={t('dashboard.title')}
        >
          <div className="sidebar-top">
            <div className="sidebar-header">
              <h2 className="sidebar-title">{t('layout.sidebar.title')}</h2>
              <p className="sidebar-tagline">
                {t('layout.sidebar.tagline')}
                <br />
                {t('layout.sidebar.subtitle')}
              </p>
              <div className="sidebar-language-switcher">
                <LanguageSwitcher />
              </div>
            </div>
            <button
              type="button"
              className="sidebar-toggle"
              aria-label={t('layout.sidebar.sidebarToggle')}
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
              {sidebarLinks
                .filter(item => item.path !== '/dashboard')
                .map(item => {
                  const isActive = location.pathname.startsWith(item.path);
                  return (
                    <button
                      key={item.path}
                      type="button"
                      className={`sidebar-link${isActive ? ' is-active' : ''}`}
                      onClick={() => {
                        if (item.available && item.path === '/dashboard') {
                          navigate({ to: '/dashboard' });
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
                          {t('layout.sidebar.comingSoon')}
                        </span>
                      )}
                    </button>
                  );
                })}
            </nav>

            <div className="sidebar-section">
              <p className="sidebar-section-title">
                {t('layout.sidebar.account')}
              </p>
              <Button
                variant="outline"
                className="sidebar-logout"
                aria-label={t('auth.logout')}
                onClick={handleLogout}
              >
                {t('auth.logout')}
              </Button>
            </div>

            <div className="sidebar-section">
              <p className="sidebar-section-title">
                {t('layout.sidebar.support')}
              </p>
              <Button
                variant="outline"
                className="sidebar-logout"
                aria-label={t('layout.sidebar.supportAriaLabel')}
                onClick={() => {
                  setSupportChatMode('support');
                  setIsSupportChatOpen(true);
                }}
              >
                {t('layout.sidebar.support')}
              </Button>
            </div>

            <div className="sidebar-footer">
              <div className="sidebar-footer-links">
                <a href="/term" className="sidebar-footer-link">
                  {t('layout.footer.term')}
                </a>
                <a href="/policy" className="sidebar-footer-link">
                  {t('layout.footer.policy')}
                </a>
              </div>
              <div className="sidebar-footer-copy">
                {t('layout.footer.copyright')}
              </div>
            </div>
          </div>
        </aside>
        <main
          className="main-content"
          role="main"
          aria-label={t('layout.sidebar.mainContent')}
        >
          <button
            type="button"
            className="mobile-menu-button"
            aria-label={t('layout.sidebar.menuOpen')}
            aria-expanded={isSidebarOpen}
            onClick={() => setIsSidebarOpen(true)}
          >
            <span className="hamburger-icon" aria-hidden="true" />
          </button>
          {children}
        </main>
      </LayoutMainContainer>
    </LayoutFrame>
  );
};

export default DashboardLayout;
