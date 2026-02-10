import { Context, Next } from 'hono';
import { createClient } from '@supabase/supabase-js';
import type { SupabaseClient, User } from '@supabase/supabase-js';

interface Env {
  SUPABASE_URL: string;
  SUPABASE_ANON_KEY: string;
  SUPABASE_SERVICE_ROLE_KEY: string;
  FRONTEND_URL: string;
}

type Variables = {
  user: User;
  supabase: SupabaseClient;
};

/**
 * 認証ミドルウェア
 * Supabaseのアクセストークン（JWT）を検証し、認証済みユーザーのみアクセスを許可
 */
export async function authMiddleware(
  c: Context<{ Bindings: Env; Variables: Variables }>,
  next: Next
) {
  try {
    const supabaseUrl = c.env.SUPABASE_URL || process.env.SUPABASE_URL;
    const supabaseAnonKey =
      c.env.SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;

    if (!supabaseUrl || !supabaseAnonKey) {
      return c.json(
        {
          success: false,
          error: 'Supabase設定が正しくありません',
        },
        500
      );
    }

    const supabase = createClient(supabaseUrl, supabaseAnonKey);

    // Authorizationヘッダーからトークンを取得
    const authHeader = c.req.header('Authorization');
    if (!authHeader) {
      return c.json(
        {
          success: false,
          error: '認証が必要です。Authorizationヘッダーが見つかりません。',
        },
        401
      );
    }

    // "Bearer "プレフィックスを削除してトークンを取得
    const token = authHeader.replace('Bearer ', '');
    if (!token) {
      return c.json(
        {
          success: false,
          error: '認証トークンが無効です',
        },
        401
      );
    }

    // Supabaseでトークンを検証
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser(token);

    if (error || !user) {
      return c.json(
        {
          success: false,
          error: '無効な認証トークンです',
        },
        401
      );
    }

    // 認証成功：ユーザー情報をコンテキストに設定
    c.set('user', user);
    c.set('supabase', supabase);

    // 次のミドルウェア/ハンドラーに進む
    await next();
  } catch (error: unknown) {
    const message =
      error instanceof Error
        ? error.message
        : '認証処理中にエラーが発生しました';
    return c.json(
      {
        success: false,
        error: message,
      },
      500
    );
  }
}
