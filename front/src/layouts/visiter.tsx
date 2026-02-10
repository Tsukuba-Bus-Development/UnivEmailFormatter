import React, { useEffect, useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';

import './visiter.css';
import Button from '../components/common/Button/Button.tsx';
import LayoutFrame from '../components/layout/LayoutFrame';
import LayoutMainContainer from '../components/layout/LayoutMainContainer';
import LanguageSwitcher from '../components/common/LanguageSwitcher/LanguageSwitcher';
import { useTranslation } from 'react-i18next';

interface VisiterLayoutProps {
  children: React.ReactNode;
  title?: string;
}

const VisiterLayout: React.FC<VisiterLayoutProps> = ({
  children,
  title = 'Email Formatter',
}) => {
  const { t } = useTranslation();
  const [session, setSession] = useState<Session | null>(null);
  const navigate = useNavigate();
  const isAuthenticated = Boolean(session);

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
    const marketingTitle = `${title} - ${t('top.marketingTitle')}`;
    const authenticatedTitle = title;

    if (typeof document !== 'undefined') {
      document.title = session ? authenticatedTitle : marketingTitle;
    }
  }, [session, title, t]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setSession(null);
    navigate({ to: '/' });
  };

  return (
    <LayoutFrame>
      <header className="visiter-header" role="banner">
        <div className="header-container">
          <div className="header-content">
            <a href="/" className="brand-section brand-link">
              <h1 className="app-title">{title}</h1>
            </a>
            <nav
              className="auth-nav"
              role="navigation"
              aria-label="認証メニュー"
            >
              <LanguageSwitcher />
              {isAuthenticated ? (
                <Button
                  variant="outline"
                  aria-label={t('auth.logout')}
                  onClick={handleLogout}
                >
                  {t('auth.logout')}
                </Button>
              ) : (
                <>
                  <Button
                    variant="outline"
                    aria-label={t('auth.login')}
                    onClick={() => {
                      navigate({ to: '/login' });
                    }}
                  >
                    {t('auth.login')}
                  </Button>
                  <Button
                    variant="primary"
                    aria-label={t('auth.signup')}
                    onClick={() => {
                      navigate({ to: '/signup' });
                    }}
                  >
                    {t('auth.signup')}
                  </Button>
                </>
              )}
            </nav>
          </div>
        </div>
      </header>

      <LayoutMainContainer>
        <main
          className="main-content"
          role="main"
          aria-label="メインコンテンツ"
        >
          {children}
        </main>
      </LayoutMainContainer>

      <footer className="visiter-footer">
        <div className="footer-links">
          <a href="/term" className="footer-link">
            {t('layout.footer.term')}
          </a>
          <a href="/policy" className="footer-link">
            {t('layout.footer.policy')}
          </a>
        </div>
        <div className="footer-copy">{t('layout.footer.copyright')}</div>
      </footer>
    </LayoutFrame>
  );
};

export default VisiterLayout;
