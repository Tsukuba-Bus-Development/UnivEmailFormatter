import { supabase } from '../lib/supabase';
import type { User, Session } from '@supabase/supabase-js';

interface AuthResponse {
  success: boolean;
  message?: string;
  error?: string;
  user?: User | null;
  session?: Session | null;
}

class AuthService {
  public setSession(session: Session | null) {
    if (session) {
      localStorage.setItem('supabase.auth.token', JSON.stringify(session));
    } else {
      localStorage.removeItem('supabase.auth.token');
    }
  }

  // 新規登録（バックエンドAPI経由）
  async signUp(email: string, password: string): Promise<AuthResponse> {
    try {
      const apiBaseUrl =
        import.meta.env.VITE_API_BASE_URL || '/api';
      const response = await fetch(`${apiBaseUrl}/api/v1/auth/signup`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, password }),
      });

      const data = (await response.json()) as {
        success: boolean;
        message?: string;
        error?: string;
        user?: User | null;
      };

      if (!response.ok || !data.success) {
        return {
          success: false,
          error: data.error || '新規登録処理でエラーが発生しました',
        };
      }

      return {
        success: true,
        message: data.message || 'アカウントを作成しました。確認メールを送信しました。',
        user: data.user || null,
      };
    } catch (error) {
      return {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : '新規登録処理でエラーが発生しました',
      };
    }
  }

  // ログイン（Supabaseクライアントサイドのみ）
  async signIn(email: string, password: string): Promise<AuthResponse> {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        return {
          success: false,
          error: error.message,
        };
      }

      if (data.session) {
        this.setSession(data.session);
        return {
          success: true,
          message: 'ログインしました',
          user: data.user,
          session: data.session,
        };
      }

      return {
        success: false,
        error: 'セッションが作成されませんでした',
      };
    } catch (error) {
      return {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : 'ログイン処理でエラーが発生しました',
      };
    }
  }

  // ログアウト（Supabaseクライアントサイドのみ）
  async signOut(): Promise<AuthResponse> {
    try {
      // Supabaseのクライアントサイドログアウトのみ実行
      const { error } = await supabase.auth.signOut();

      if (error) {
        return {
          success: false,
          error: error.message,
        };
      }

      // ローカルセッションもクリア
      this.setSession(null);

      return {
        success: true,
        message: 'ログアウトしました',
      };
    } catch (error) {
      return {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : 'ログアウト処理でエラーが発生しました',
      };
    }
  }

  // パスワードリセット用メール送信（Supabaseクライアントサイドのみ）
  async forgotPassword(email: string): Promise<AuthResponse> {
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });

      if (error) {
        return {
          success: false,
          error: error.message,
        };
      }

      return {
        success: true,
        message: 'パスワードリセット用のメールを送信しました',
      };
    } catch (error) {
      return {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : 'パスワードリセット処理でエラーが発生しました',
      };
    }
  }

  // パスワード更新（Supabaseクライアントサイドのみ）
  async resetPassword(
    password: string,
    confirmPassword: string
  ): Promise<AuthResponse> {
    if (password !== confirmPassword) {
      return {
        success: false,
        error: 'パスワードが一致しません',
      };
    }

    try {
      const { error } = await supabase.auth.updateUser({
        password: password,
      });

      if (error) {
        return {
          success: false,
          error: error.message,
        };
      }

      return {
        success: true,
        message: 'パスワードを更新しました',
      };
    } catch (error) {
      return {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : 'パスワード更新処理でエラーが発生しました',
      };
    }
  }

  // セッション確認（Supabaseクライアントサイドのみ）
  public async getSession(): Promise<AuthResponse> {
    try {
      const {
        data: { session },
        error,
      } = await supabase.auth.getSession();

      if (error) {
        return {
          success: false,
          error: error.message,
        };
      }

      if (session) {
        return {
          success: true,
          message: 'セッションが有効です',
          user: session.user,
          session: session,
        };
      }

      return {
        success: false,
        error: 'セッションが見つかりません',
      };
    } catch (error) {
      return {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : 'セッション確認でエラーが発生しました',
      };
    }
  }

  // 現在のセッションを取得
  async getCurrentSession() {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    return session;
  }
}

export const authService = new AuthService();
export default authService;
