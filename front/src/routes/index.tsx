import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { supabase } from '../lib/supabase';

import VisiterLayout from '../layouts/visiter.tsx';
import TopPage from '../pages/top/index.tsx';

const HomePage = () => {
  const { t } = useTranslation();
  const [isLoading, setIsLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const checkSession = async () => {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();

        // ログイン済みの場合はダッシュボードにリダイレクト
        if (session) {
          navigate({ to: '/dashboard' });
          return;
        }
      } catch {
        // エラーの場合は未ログインとして扱う
      } finally {
        setIsLoading(false);
      }
    };

    checkSession();

    // 認証状態の変更を監視
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) {
        navigate({ to: '/dashboard' });
      }
    });

    return () => subscription.unsubscribe();
  }, [navigate]);

  if (isLoading) {
    return (
      <VisiterLayout>
        <div
          style={{
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            minHeight: 'calc(100vh - 200px)',
            fontSize: '1.1rem',
            color: '#7f8c8d',
          }}
        >
          {t('common.loading')}
        </div>
      </VisiterLayout>
    );
  }

  // 未ログインの場合のみトップページを表示
  return (
    <VisiterLayout>
      <TopPage />
    </VisiterLayout>
  );
};

export const Route = createFileRoute('/')({
  component: HomePage,
});
