import { createFileRoute, useNavigate } from '@tanstack/react-router';
import VisiterLayout from '../../layouts/visiter.tsx';
import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import GoogleCallbackPage from '../../pages/google/callback/index.tsx';
import type { Session } from '@supabase/supabase-js';

const GoogleCallback = () => {
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const checkSession = async () => {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        setSession(session);
      } catch {
        setSession(null);
      } finally {
        setIsLoading(false);
      }
    };

    checkSession();

    // 認証状態の変更を監視
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!isLoading && !session) {
      // 認証されていない場合はログイン画面にリダイレクト
      navigate({ to: '/login' });
    }
  }, [session, isLoading, navigate]);

  if (isLoading) {
    return (
      <div
        style={{
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          minHeight: 'calc(100vh - 80px)',
          fontSize: '1.1rem',
          color: '#7f8c8d',
        }}
      >
        読み込み中...
      </div>
    );
  }

  if (!session) {
    return null; // リダイレクト中
  }

  return <GoogleCallbackPage />;
};

export const Route = createFileRoute('/google/callback')({
  component: () => (
    <VisiterLayout>
      <GoogleCallback />
    </VisiterLayout>
  ),
});
