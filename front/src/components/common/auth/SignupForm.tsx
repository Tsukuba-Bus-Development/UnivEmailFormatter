import { useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import Button from '../Button/Button';
import { authService } from '../../../services/authService';
import './SignupForm.css';

interface SignupFormProps {
  onSignupSuccess?: () => void;
  onSwitchToLogin?: () => void;
}

const SignupForm = ({ onSignupSuccess, onSwitchToLogin }: SignupFormProps) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [showDeliveryHelp, setShowDeliveryHelp] = useState(false);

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

      const result = await authService.signUp(email, password);

      if (!result.success) {
        throw new Error(result.error || t('auth.signupError'));
      }

      setSuccess(true);
      setShowDeliveryHelp(false);
      onSignupSuccess?.();
    } catch (error: unknown) {
      const message =
        error instanceof Error
          ? error.message
          : t('auth.signupError');
      setError(message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSwitchToLogin = () => {
    onSwitchToLogin?.();
  };

  const handleBackToHome = () => {
    navigate({ to: '/' });
  };

  if (success) {
    return (
      <div className="signup-container">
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
        <div className="signup-form success-state">
          <div className="success-icon">✓</div>
          <h2>{t('auth.signupComplete')}</h2>
          <p className="success-message">
            {t('auth.confirmationEmailSent')}
            <br />
            {t('auth.checkMailbox')}
            <br />
            {t('auth.clickLinkToActivate')}
            <br />
            <br />
            {t('auth.loginAfterConfirmation')}
          </p>
          <div className="delivery-help">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowDeliveryHelp(prev => !prev)}
            >
              {t('auth.emailNotReceived')}
            </Button>
            {showDeliveryHelp && (
              <p className="delivery-help-message">
                {t('auth.checkSpamFolder')}
              </p>
            )}
          </div>
          <Button variant="primary" size="md" onClick={handleSwitchToLogin}>
            {t('auth.backToLogin')}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="signup-container">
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
      <div className="signup-form">
        <div className="form-header">
          <h2>{t('auth.signup')}</h2>
          <p className="form-subtitle">
            {t('auth.signupSubtitle')}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="signup-form-content">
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
              placeholder={t('auth.passwordPlaceholderSignup')}
              required
              disabled={isLoading}
              minLength={6}
            />
            <small className="password-hint">{t('auth.passwordMinLengthHint')}</small>
          </div>

          <div className="input-group">
            <label htmlFor="confirmPassword">{t('auth.confirmPassword')}</label>
            <input
              type="password"
              id="confirmPassword"
              name="confirmPassword"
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
            disabled={
              isLoading || !email || !password || password !== confirmPassword
            }
            style={{ width: '100%', justifyContent: 'center' }}
          >
            {isLoading ? (
              <>
                <span className="loading-spinner"></span>
                {t('auth.signingUp')}
              </>
            ) : (
              t('auth.createAccount')
            )}
          </Button>

          <div className="form-footer">
            <p className="switch-text">{t('auth.alreadyHaveAccount')}</p>
            <Button
              variant="outline"
              size="md"
              onClick={handleSwitchToLogin}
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

export default SignupForm;
