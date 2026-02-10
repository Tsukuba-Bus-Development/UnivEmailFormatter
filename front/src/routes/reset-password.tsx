import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import VisiterLayout from '../layouts/visiter.tsx';
import Button from '../components/common/Button/Button';
import { supabase } from '../lib/supabase';
import './reset-password.css';

const ResetPassword = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    // URLパラメータからアクセストークンを取得（confirm-emailからリダイレクトされた場合）
    const urlParams = new URLSearchParams(window.location.search);
    const accessToken = urlParams.get('access_token');
    const refreshToken = urlParams.get('refresh_token');

    // ハッシュパラメータからも確認（直接アクセスの場合）
    const hashParams = new URLSearchParams(window.location.hash.substring(1));
    const hashAccessToken = hashParams.get('access_token');
    const hashRefreshToken = hashParams.get('refresh_token');

    const finalAccessToken = accessToken || hashAccessToken;
    const finalRefreshToken = refreshToken || hashRefreshToken;

    if (finalAccessToken && finalRefreshToken) {
      // セッションを設定
      supabase.auth.setSession({
        access_token: finalAccessToken,
        refresh_token: finalRefreshToken,
      });
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      if (password !== confirmPassword) {
        throw new Error(t('auth.passwordMismatch'));
      }

      if (password.length < 6) {
        throw new Error(t('auth.passwordMinLength'));
      }

      const { error } = await supabase.auth.updateUser({
        password: password,
      });

      if (error) {
        throw new Error(error.message);
      }

      setSuccess(true);
    } catch (error: unknown) {
      const message =
        error instanceof Error
          ? error.message
          : t('auth.passwordUpdateError');
      setError(message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleBackToHome = () => {
    navigate({ to: '/' });
  };

  const handleGoToLogin = () => {
    navigate({ to: '/login' });
  };

  if (success) {
    return (
      <div className="reset-password-container">
        <div className="back-button-container">
          <Button variant="secondary" size="sm" onClick={handleBackToHome}>
            ← {t('auth.backToHome')}
          </Button>
        </div>

        <div className="reset-password-form success">
          <div className="success-icon">✓</div>
          <h2>{t('auth.passwordResetComplete')}</h2>
          <p className="success-message">
            {t('auth.passwordUpdatedSuccessfully')}
            <br />
            {t('auth.loginWithNewPassword')}
          </p>
          <Button variant="primary" size="lg" onClick={handleGoToLogin}>
            {t('auth.login')}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="reset-password-container">
      <div className="back-button-container">
        <Button
          variant="secondary"
          size="sm"
          onClick={handleBackToHome}
          disabled={isLoading}
        >
          ← {t('auth.backToHome')}
        </Button>
      </div>

      <div className="reset-password-form">
        <h2>{t('auth.setNewPassword')}</h2>
        <p className="form-subtitle">{t('auth.enterNewPassword')}</p>

        <form onSubmit={handleSubmit}>
          <div className="input-group">
            <label htmlFor="password">{t('auth.newPassword')}</label>
            <input
              type="password"
              id="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder={t('auth.newPasswordPlaceholder')}
              required
              disabled={isLoading}
              minLength={6}
            />
          </div>

          <div className="input-group">
            <label htmlFor="confirmPassword">{t('auth.confirmPassword')}</label>
            <input
              type="password"
              id="confirmPassword"
              value={confirmPassword}
              onChange={e => setConfirmPassword(e.target.value)}
              placeholder={t('auth.confirmPasswordPlaceholder')}
              required
              disabled={isLoading}
              minLength={6}
            />
          </div>

          {error && <div className="error-message">{error}</div>}

          <Button
            type="submit"
            variant="primary"
            size="lg"
            disabled={isLoading || !password || password !== confirmPassword}
            style={{ width: '100%', justifyContent: 'center' }}
          >
            {isLoading ? (
              <>
                <span className="loading-spinner"></span>
                {t('auth.updating')}
              </>
            ) : (
              t('auth.updatePassword')
            )}
          </Button>
        </form>
      </div>
    </div>
  );
};

export const Route = createFileRoute('/reset-password')({
  component: () => (
    <VisiterLayout>
      <ResetPassword />
    </VisiterLayout>
  ),
});
