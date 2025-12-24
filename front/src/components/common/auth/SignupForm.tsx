import { useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import Button from '../Button/Button';
import { supabase } from '../../../lib/supabase';
import './SignupForm.css';

interface SignupFormProps {
  onSignupSuccess?: () => void;
  onSwitchToLogin?: () => void;
}

const SignupForm = ({ onSignupSuccess, onSwitchToLogin }: SignupFormProps) => {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      if (password !== confirmPassword) {
        throw new Error('パスワードが一致しません');
      }

      if (password.length < 6) {
        throw new Error('パスワードは6文字以上で入力してください');
      }

      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/confirm-email`,
        },
      });

      if (error) {
        throw new Error(error.message);
      }

      setSuccess(true);
      onSignupSuccess?.();
    } catch (error: unknown) {
      const message =
        error instanceof Error
          ? error.message
          : '登録処理中にエラーが発生しました。';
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
            ← トップページに戻る
          </Button>
        </div>
        <div className="signup-form success-state">
          <div className="success-icon">✓</div>
          <h2>登録完了</h2>
          <p className="success-message">
            確認メールを送信しました。
            <br />
            メールボックスをご確認いただき、
            <br />
            メール内のリンクをクリックしてアカウントを有効化してください。
            <br />
            <br />
            確認後はログイン画面からログインできます。
          </p>
          <Button variant="primary" size="md" onClick={handleSwitchToLogin}>
            ログイン画面に戻る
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
          ← トップページに戻る
        </Button>
      </div>
      <div className="signup-form">
        <div className="form-header">
          <h2>新規登録</h2>
          <p className="form-subtitle">
            新しいアカウントを作成してご利用ください
          </p>
        </div>

        <form onSubmit={handleSubmit} className="signup-form-content">
          <div className="input-group">
            <label htmlFor="email">メールアドレス</label>
            <input
              type="email"
              id="email"
              name="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="example@example.com"
              required
              disabled={isLoading}
            />
          </div>

          <div className="input-group">
            <label htmlFor="password">パスワード</label>
            <input
              type="password"
              id="password"
              name="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="6文字以上のパスワード"
              required
              disabled={isLoading}
              minLength={6}
            />
            <small className="password-hint">6文字以上で入力してください</small>
          </div>

          <div className="input-group">
            <label htmlFor="confirmPassword">パスワード確認</label>
            <input
              type="password"
              id="confirmPassword"
              name="confirmPassword"
              value={confirmPassword}
              onChange={e => setConfirmPassword(e.target.value)}
              placeholder="パスワードを再入力"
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
                登録中...
              </>
            ) : (
              'アカウントを作成'
            )}
          </Button>

          <div className="form-footer">
            <p className="switch-text">すでにアカウントをお持ちの方</p>
            <Button
              variant="outline"
              size="md"
              onClick={handleSwitchToLogin}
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

export default SignupForm;
