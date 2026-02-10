/**
 * 認証関連のユーティリティ関数
 * メール確認リンクの生成など
 */

import { createClient } from '@supabase/supabase-js';
import type { User } from '@supabase/supabase-js';

interface Env {
  SUPABASE_URL: string;
  SUPABASE_SERVICE_ROLE_KEY: string;
  FRONTEND_URL: string;
}

interface GenerateConfirmationLinkResult {
  confirmationLink: string;
  user: User;
}

/**
 * メール確認リンクを生成
 * Supabase Admin APIを使用して確認リンクを生成する
 * @param c Context（環境変数を含む）
 * @param email ユーザーのメールアドレス
 * @param password ユーザーのパスワード
 * @param redirectTo 確認後のリダイレクト先URL
 * @returns 確認リンクとユーザー情報
 */
export async function generateEmailConfirmationLink(
  c: { env: Env },
  email: string,
  password: string,
  redirectTo: string
): Promise<GenerateConfirmationLinkResult> {
  const supabaseUrl = c.env.SUPABASE_URL || process.env.SUPABASE_URL;
  const supabaseServiceKey =
    c.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !supabaseServiceKey) {
    throw new Error('Supabase設定が正しくありません');
  }

  // Service Role Keyを使用してAdmin APIにアクセス
  const supabase = createClient(supabaseUrl, supabaseServiceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  // Admin APIを使用して確認リンクを生成（パスワードも同時に設定）
  const { data, error } = await supabase.auth.admin.generateLink({
    type: 'signup',
    email,
    password,
    options: {
      redirectTo,
    },
  });

  if (error) {
    throw new Error(`確認リンクの生成に失敗しました: ${error.message}`);
  }

  if (!data.properties?.action_link || !data.user) {
    throw new Error('確認リンクまたはユーザー情報の取得に失敗しました');
  }

  return {
    confirmationLink: data.properties.action_link,
    user: data.user,
  };
}

/**
 * パスワードリセットリンクを生成
 * @param c Context（環境変数を含む）
 * @param email ユーザーのメールアドレス
 * @param redirectTo リセット後のリダイレクト先URL
 * @returns リセットリンク
 */
export async function generatePasswordResetLink(
  c: { env: Env },
  email: string,
  redirectTo: string
): Promise<string> {
  const supabaseUrl = c.env.SUPABASE_URL || process.env.SUPABASE_URL;
  const supabaseServiceKey =
    c.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !supabaseServiceKey) {
    throw new Error('Supabase設定が正しくありません');
  }

  // Service Role Keyを使用してAdmin APIにアクセス
  const supabase = createClient(supabaseUrl, supabaseServiceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  // Admin APIを使用してリセットリンクを生成
  const { data, error } = await supabase.auth.admin.generateLink({
    type: 'recovery',
    email,
    options: {
      redirectTo,
    },
  });

  if (error) {
    throw new Error(`リセットリンクの生成に失敗しました: ${error.message}`);
  }

  if (!data.properties?.action_link) {
    throw new Error('リセットリンクの取得に失敗しました');
  }

  return data.properties.action_link;
}
