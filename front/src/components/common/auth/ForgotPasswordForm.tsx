import { useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import Button from '../Button/Button';
import { supabase } from '../../../lib/supabase';
import './ForgotPasswordForm.css';

interface ForgotPasswordFormProps {
  onSuccess?: () => void;
  onCancel?: () => void;
}

const ForgotPasswordForm = ({ onSuccess }: ForgotPasswordFormProps) => {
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
          : 'パスワードリセット中にエラーが発生しました。';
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
            ← トップページに戻る
          </Button>
        </div>
        <div className="forgot-password-success">
          <div className="success-icon">✓</div>
          <h3>メールを送信しました</h3>
          <p className="success-message">
            パスワードリセット用のメールを送信しました。
            <br />
            メールボックスをご確認いただき、
            <br />
            メール内のリンクをクリックしてパスワードをリセットしてください。
          </p>
          <Button variant="primary" size="md" onClick={handleBackToLogin}>
            ログイン画面に戻る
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
          ← トップページに戻る
        </Button>
      </div>
      <div className="forgot-password-form">
        <h2>パスワードリセット</h2>
        <p className="form-subtitle">
          登録済みのメールアドレスを入力してください。
          <br />
          パスワードリセット用のリンクを送信します。
        </p>

        <form onSubmit={handleSubmit}>
          <div className="input-group">
            <label htmlFor="email">メールアドレス</label>
            <input
              type="email"
              id="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="example@example.com"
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
                送信中...
              </>
            ) : (
              'リセット用メールを送信'
            )}
          </Button>

          <div className="auth-switch">
            <p className="switch-text">パスワードを思い出した方</p>
            <Button
              variant="outline"
              size="md"
              onClick={handleBackToLogin}
              disabled={isLoading}
            >
              ログイン
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ForgotPasswordForm;
