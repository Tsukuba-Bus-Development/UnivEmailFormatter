import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { createClient } from '@supabase/supabase-js';
import VisiterLayout from '../layouts/visiter.tsx';
import Button from '../components/common/Button/Button';
import './confirm-email.css';

const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
);

const ConfirmEmail = () => {
  const navigate = useNavigate();
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>(
    'loading'
  );
  const [message, setMessage] = useState('');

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

        // メール確認の場合
        if (type === 'signup' && accessToken && refreshToken) {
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
            setStatus('success');
            setMessage('メールアドレスが正常に確認されました。');
          } else {
            throw new Error('ユーザー情報が取得できませんでした。');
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
            setStatus('success');
            setMessage('メールアドレスが正常に確認されました。');
          } else {
            setStatus('error');
            setMessage(
              'メール確認リンクが無効または期限切れです。もう一度お試しください。'
            );
          }
        }
      } catch (error: unknown) {
        console.error('Email confirmation error:', error);
        setStatus('error');
        const message =
          error instanceof Error
            ? error.message
            : 'メール確認中にエラーが発生しました。';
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

  if (status === 'loading') {
    return (
      <div className="confirm-email-container">
        <div className="loading-state">
          <div className="loading-spinner"></div>
          <h2>メール確認中...</h2>
          <p>しばらくお待ちください。</p>
        </div>
      </div>
    );
  }

  return (
    <div className="confirm-email-container">
      <div className="back-button-container">
        <Button variant="secondary" size="sm" onClick={handleBackToHome}>
          ← トップページに戻る
        </Button>
      </div>

      <div className={`confirm-email-form ${status}`}>
        <div className={`status-icon ${status}`}>
          {status === 'success' ? '✓' : '✗'}
        </div>

        <h2>{status === 'success' ? 'メール確認完了' : 'メール確認エラー'}</h2>

        <p className="status-message">{message}</p>

        <div className="action-buttons">
          {status === 'success' ? (
            <Button variant="primary" size="lg" onClick={handleGoToLogin}>
              ログインする
            </Button>
          ) : (
            <Button variant="primary" size="lg" onClick={handleGoToLogin}>
              ログイン画面に戻る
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
