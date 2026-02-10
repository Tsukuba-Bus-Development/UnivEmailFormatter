import { useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import Button from '../Button/Button';
import { supabase } from '../../../lib/supabase';
import './ForgotPasswordForm.css';

interface ForgotPasswordFormProps {
  onSuccess?: () => void;
  onCancel?: () => void;
}

const ForgotPasswordForm = ({ onSuccess }: ForgotPasswordFormProps) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });

      if (error) {
        throw new Error(error.message);
      }
      setSuccess(true);
      onSuccess?.();
    } catch (error: unknown) {
      const message =
        error instanceof Error
          ? error.message
          : t('auth.passwordResetError');
      setError(message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleBackToHome = () => {
    navigate({ to: '/' });
  };

  const handleBackToLogin = () => {
    navigate({ to: '/login' });
  };

  if (success) {
    return (
      <div className="forgot-password-container">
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
        <div className="forgot-password-success">
          <div className="success-icon">✓</div>
          <h3>{t('auth.emailSent')}</h3>
          <p className="success-message">
            {t('auth.passwordResetEmailSent')}
            <br />
            {t('auth.checkMailbox')}
            <br />
            {t('auth.clickLinkToResetPassword')}
          </p>
          <Button variant="primary" size="md" onClick={handleBackToLogin}>
            {t('auth.backToLogin')}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="forgot-password-container">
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
      <div className="forgot-password-form">
        <h2>{t('auth.resetPassword')}</h2>
        <p className="form-subtitle">
          {t('auth.enterRegisteredEmail')}
          <br />
          {t('auth.passwordResetLinkWillBeSent')}
        </p>

        <form onSubmit={handleSubmit}>
          <div className="input-group">
            <label htmlFor="email">{t('auth.email')}</label>
            <input
              type="email"
              id="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder={t('auth.emailPlaceholder')}
              required
              disabled={isLoading}
            />
          </div>

          {error && <div className="error-message">{error}</div>}

          <Button
            type="submit"
            variant="primary"
            size="lg"
            disabled={isLoading || !email}
            style={{ width: '100%', justifyContent: 'center' }}
          >
            {isLoading ? (
              <>
                <span className="loading-spinner"></span>
                {t('auth.sending')}
              </>
            ) : (
              t('auth.sendResetEmail')
            )}
          </Button>

          <div className="auth-switch">
            <p className="switch-text">{t('auth.rememberPassword')}</p>
            <Button
              variant="outline"
              size="md"
              onClick={handleBackToLogin}
              disabled={isLoading}
            >
              {t('auth.login')}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ForgotPasswordForm;
