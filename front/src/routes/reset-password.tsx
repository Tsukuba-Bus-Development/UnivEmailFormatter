import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import VisiterLayout from '../layouts/visiter.tsx';
import Button from '../components/common/Button/Button';
import { supabase } from '../lib/supabase';
import './reset-password.css';

const ResetPassword = () => {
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
        throw new Error('パスワードが一致しません');
      }

      if (password.length < 6) {
        throw new Error('パスワードは6文字以上で入力してください');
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
          : 'パスワード更新中にエラーが発生しました。';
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
            ← トップページに戻る
          </Button>
        </div>

        <div className="reset-password-form success">
          <div className="success-icon">✓</div>
          <h2>パスワードリセット完了</h2>
          <p className="success-message">
            パスワードが正常に更新されました。
            <br />
            新しいパスワードでログインしてください。
          </p>
          <Button variant="primary" size="lg" onClick={handleGoToLogin}>
            ログインする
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
          ← トップページに戻る
        </Button>
      </div>

      <div className="reset-password-form">
        <h2>新しいパスワードを設定</h2>
        <p className="form-subtitle">新しいパスワードを入力してください。</p>

        <form onSubmit={handleSubmit}>
          <div className="input-group">
            <label htmlFor="password">新しいパスワード</label>
            <input
              type="password"
              id="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="新しいパスワードを入力"
              required
              disabled={isLoading}
              minLength={6}
            />
          </div>

          <div className="input-group">
            <label htmlFor="confirmPassword">パスワード確認</label>
            <input
              type="password"
              id="confirmPassword"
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
            disabled={isLoading || !password || password !== confirmPassword}
            style={{ width: '100%', justifyContent: 'center' }}
          >
            {isLoading ? (
              <>
                <span className="loading-spinner"></span>
                更新中...
              </>
            ) : (
              'パスワードを更新'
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
