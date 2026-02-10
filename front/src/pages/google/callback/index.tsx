import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useOriginalQuery } from '../../../hooks/useOriginalQuery';

// APIレスポンスの型定義
interface CallbackResponse {
  status: string;
}

// APIリクエストの型定義
interface CallbackRequest {
  code: string;
}

function GoogleCallbackPage() {
  const { t } = useTranslation();
  const { mutate: googleLogin } = useOriginalQuery().post<
    CallbackResponse,
    CallbackRequest
  >('/api/v1/user/google/callback');
  useEffect(() => {
    const code = new URL(window.location.href).searchParams.get('code');
    if (!code) {
      console.error('認証コードがURLに存在しません');
      return;
    }
    googleLogin(
      {
        code: code,
      },
      {
        onSuccess: data => {
          if (data.status === 'success') {
            // 認証成功後、ホームページにリダイレクト
            window.location.href = '/dashboard';
            return;
          }
          console.error('Google認証に失敗しました:', data);
        },
        onError: error => {
          console.error('Google認証の取得に失敗しました:', error);
        },
      }
    );
  }, [googleLogin]);
  return <div>{t('auth.authenticating')}</div>;
}

export default GoogleCallbackPage;
