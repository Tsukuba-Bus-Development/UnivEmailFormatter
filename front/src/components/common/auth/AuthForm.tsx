import { useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import Button from '../Button/Button';
import { supabase } from '../../../lib/supabase';
import './AuthForm.css';

interface AuthFormProps {
  onAuthSuccess?: () => void;
}

const AuthForm = ({ onAuthSuccess }: AuthFormProps) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        throw new Error(error.message);
      }

      onAuthSuccess?.();
      // ログイン成功時にダッシュボードにリダイレクト
      navigate({ to: '/dashboard' });
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : t('auth.loginError');
      setError(message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSwitchToSignup = () => {
    navigate({ to: '/signup' });
  };

  const handleBackToHome = () => {
    navigate({ to: '/' });
  };

  const handleForgotPassword = () => {
    navigate({ to: '/forgot-password' });
  };

  return (
    <div className="login-container">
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
      <form className="login-form" onSubmit={handleSubmit}>
        <h2>{t('auth.login')}</h2>
        <p className="form-subtitle">{t('auth.loginSubtitle')}</p>

        <div className="input-group">
          <label htmlFor="email">{t('auth.email')}</label>
          <input
            type="email"
            id="email"
            name="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            placeholder={t('auth.emailPlaceholder')}
            required
            disabled={isLoading}
          />
        </div>

        <div className="input-group">
          <label htmlFor="password">{t('auth.password')}</label>
          <input
            type="password"
            id="password"
            name="password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            placeholder={t('auth.passwordPlaceholder')}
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
          disabled={isLoading || !email || !password}
          style={{ width: '100%', justifyContent: 'center' }}
        >
          {isLoading ? (
            <>
              <span className="loading-spinner"></span>
              {t('auth.loggingIn')}
            </>
          ) : (
            t('auth.loginButton')
          )}
        </Button>

        <div className="forgot-password-link">
          <button
            type="button"
            onClick={handleForgotPassword}
            className="forgot-password-button"
            disabled={isLoading}
          >
            {t('auth.forgotPassword')}
          </button>
        </div>

        <div className="auth-switch">
          <p className="switch-text">{t('auth.noAccount')}</p>
          <Button
            variant="outline"
            size="md"
            onClick={handleSwitchToSignup}
            disabled={isLoading}
          >
            {t('auth.signupButton')}
          </Button>
        </div>
      </form>
    </div>
  );
};

export default AuthForm;
