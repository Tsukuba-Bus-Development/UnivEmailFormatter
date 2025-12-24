import { Hono } from 'hono';
import { createClient } from '@supabase/supabase-js';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import { authMiddleware } from '../../middleware/auth';
import analyticsRouter from '../analytics';
import userGoogleRouter from './userGoogle';

interface Env {
  SUPABASE_URL: string;
  SUPABASE_ANON_KEY: string;
  SUPABASE_SERVICE_ROLE_KEY: string;
  FRONTEND_URL: string;
  CLAUDE_API_KEY?: string;
}

type Variables = {
  user: User;
  supabase: SupabaseClient<any, "public", "public", any, any>;
};

const userRouter = new Hono<{ Bindings: Env; Variables: Variables }>();

// すべてのエンドポイントに認証ミドルウェアを適用
userRouter.use('*', authMiddleware);

// セッション確認（認証必須）
userRouter.get('/session', async (c) => {
  try {
    // authMiddlewareで既に認証済み、ユーザー情報は c.get('user') で取得可能
    const user = c.get('user');

    return c.json({ 
      success: true, 
      user 
    });

  } catch (error: any) {
    return c.json({ 
      success: false, 
      error: error.message || 'サーバーエラーが発生しました' 
    }, 500);
  }
});

// メール校正（認証必須版）- 既存のanalyticsルーターをマウント
userRouter.route('/analytics', analyticsRouter);

userRouter.route('/google', userGoogleRouter);

export default userRouter;

