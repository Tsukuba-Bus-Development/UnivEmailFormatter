import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { createClient } from '@supabase/supabase-js';
import VisiterLayout from '../layouts/visiter.tsx';
import Button from '../components/common/Button/Button';
import './confirm-email.css';

const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
);

const ConfirmEmail = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>(
    'loading'
  );
  const [message, setMessage] = useState('');
  const [isLogin, setIsLogin] = useState(false);

  useEffect(() => {
    const handleEmailConfirmation = async () => {
      try {
        // URLパラメータからトークンを取得
        const urlParams = new URLSearchParams(window.location.search);
        const accessToken = urlParams.get('access_token');
        const refreshToken = urlParams.get('refresh_token');
        const tokenType = urlParams.get('token_type');
        const type = urlParams.get('type');

        console.log('URL params:', {
          accessToken,
          refreshToken,
          tokenType,
          type,
        });

        // メール確認またはマジックリンクログインの場合
        if (
          (type === 'signup' || type === 'magiclink' || type === 'email') &&
          accessToken &&
          refreshToken
        ) {
          // セッションを設定
          const { data, error } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });

          if (error) {
            console.error('Session setting error:', error);
            throw error;
          }

          if (data.session?.user) {
            console.log('User confirmed:', data.session.user);
            setIsLogin(type === 'magiclink' || type === 'email');
            setStatus('success');
            setMessage(
              type === 'magiclink' || type === 'email'
                ? t('auth.loginComplete')
                : t('auth.emailConfirmed')
            );
          } else {
            throw new Error(t('auth.userInfoError'));
          }
        } else if (type === 'recovery' && accessToken && refreshToken) {
          // パスワードリセット用の確認の場合
          const { error } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });

          if (error) {
            console.error('Password reset session error:', error);
            throw error;
          }

          // パスワードリセット画面にリダイレクト
          navigate({ to: '/reset-password' });
          return;
        } else {
          // パラメータが不足している場合、現在のセッションを確認
          const { data, error } = await supabase.auth.getSession();
          if (error) throw error;

          if (data.session?.user?.email_confirmed_at) {
            const isMagicLink = type === 'magiclink' || type === 'email';
            setIsLogin(isMagicLink);
            setStatus('success');
            setMessage(
              isMagicLink
                ? t('auth.loginComplete')
                : t('auth.emailConfirmed')
            );
          } else {
            setStatus('error');
            setMessage(t('auth.invalidConfirmationLink'));
          }
        }
      } catch (error: unknown) {
        console.error('Email confirmation error:', error);
        setStatus('error');
        const message =
          error instanceof Error
            ? error.message
            : t('auth.confirmationError');
        setMessage(message);
      }
    };

    handleEmailConfirmation();
  }, [navigate]);

  const handleBackToHome = () => {
    navigate({ to: '/' });
  };

  const handleGoToLogin = () => {
    navigate({ to: '/login' });
  };

  const handleGoToDashboard = () => {
    navigate({ to: '/dashboard' });
  };

  if (status === 'loading') {
    return (
      <div className="confirm-email-container">
        <div className="loading-state">
          <div className="loading-spinner"></div>
          <h2>{t('auth.confirmingEmail')}</h2>
          <p>{t('auth.pleaseWait')}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="confirm-email-container">
      <div className="back-button-container">
        <Button variant="secondary" size="sm" onClick={handleBackToHome}>
          ← {t('auth.backToHome')}
        </Button>
      </div>

      <div className={`confirm-email-form ${status}`}>
        <div className={`status-icon ${status}`}>
          {status === 'success' ? '✓' : '✗'}
        </div>

        <h2>
          {status === 'success'
            ? isLogin
              ? t('auth.loginCompleteTitle')
              : t('auth.emailConfirmationComplete')
            : t('auth.emailConfirmationError')}
        </h2>

        <p className="status-message">{message}</p>

        <div className="action-buttons">
          {status === 'success' ? (
            <>
              <Button variant="primary" size="lg" onClick={handleGoToDashboard}>
                {t('auth.goToDashboard')}
              </Button>
              <Button variant="outline" size="lg" onClick={handleGoToLogin}>
                {t('auth.backToLogin')}
              </Button>
            </>
          ) : (
            <Button variant="primary" size="lg" onClick={handleGoToLogin}>
              {t('auth.backToLogin')}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};

export const Route = createFileRoute('/confirm-email')({
  component: () => (
    <VisiterLayout>
      <ConfirmEmail />
    </VisiterLayout>
  ),
});
