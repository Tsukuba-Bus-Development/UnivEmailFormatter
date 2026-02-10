import { Hono, Context } from 'hono';
import { createClient } from '@supabase/supabase-js';
import { cors } from 'hono/cors';

interface Env {
  SUPABASE_URL: string;
  SUPABASE_ANON_KEY: string;
  SUPABASE_SERVICE_ROLE_KEY: string;
  FRONTEND_URL: string;
}

const app = new Hono<{ Bindings: Env }>();

// CORS設定
app.use(
  '*',
  cors({
    origin: (origin: string, c: Context<{ Bindings: Env }>) =>
      c.env.FRONTEND_URL || 'http://localhost:5173',
    credentials: true,
  })
);

// Supabaseクライアントは各ルートハンドラー内で作成

// 環境に応じてフロントエンドURLを動的に設定
const getFrontendUrl = (c: Context<{ Bindings: Env }>) =>
  c.env.FRONTEND_URL || 'http://localhost:5173';

const getErrorMessage = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback;
// 新規登録
app.post('/signup', async c => {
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

    const { email, password } = await c.req.json();

    if (!email || !password) {
      return c.json(
        {
          success: false,
          error: 'メールアドレスとパスワードは必須です',
        },
        400
      );
    }

    if (password.length < 6) {
      return c.json(
        {
          success: false,
          error: 'パスワードは6文字以上で入力してください',
        },
        400
      );
    }

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${getFrontendUrl(c)}/confirm-email`,
      },
    });

    if (error) {
      return c.json(
        {
          success: false,
          error: error.message,
        },
        400
      );
    }

    return c.json({
      success: true,
      message: '確認メールを送信しました。メールボックスをご確認ください。',
      user: data.user,
    });
  } catch (error: unknown) {
    return c.json(
      {
        success: false,
        error: getErrorMessage(error, 'サーバーエラーが発生しました'),
      },
      500
    );
  }
});

// ログイン
app.post('/login', async c => {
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

    const { email, password } = await c.req.json();

    if (!email || !password) {
      return c.json(
        {
          success: false,
          error: 'メールアドレスとパスワードは必須です',
        },
        400
      );
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      return c.json(
        {
          success: false,
          error: error.message,
        },
        400
      );
    }

    return c.json({
      success: true,
      message: 'ログインしました',
      session: data.session,
    });
  } catch (error: unknown) {
    return c.json(
      {
        success: false,
        error: getErrorMessage(error, 'サーバーエラーが発生しました'),
      },
      500
    );
  }
});

// パスワードリセット用メール送信
app.post('/forgot-password', async c => {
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

    const { email } = await c.req.json();

    if (!email) {
      return c.json(
        {
          success: false,
          error: 'メールアドレスは必須です',
        },
        400
      );
    }

    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${getFrontendUrl(c)}/reset-password`,
    });

    if (error) {
      return c.json(
        {
          success: false,
          error: error.message,
        },
        400
      );
    }

    return c.json({
      success: true,
      message:
        'パスワードリセット用のメールを送信しました。メールボックスをご確認ください。',
    });
  } catch (error: unknown) {
    return c.json(
      {
        success: false,
        error: getErrorMessage(error, 'サーバーエラーが発生しました'),
      },
      500
    );
  }
});

// パスワード更新
app.post('/reset-password', async c => {
  try {
    const supabaseUrl = c.env.SUPABASE_URL || process.env.SUPABASE_URL;
    const supabaseServiceKey =
      c.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !supabaseServiceKey) {
      return c.json(
        {
          success: false,
          error: 'Supabase設定が正しくありません',
        },
        500
      );
    }

    // パスワード更新にはService Role Keyが必要
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { password, confirmPassword } = await c.req.json();

    if (!password || !confirmPassword) {
      return c.json(
        {
          success: false,
          error: 'パスワードとパスワード確認は必須です',
        },
        400
      );
    }

    if (password !== confirmPassword) {
      return c.json(
        {
          success: false,
          error: 'パスワードが一致しません',
        },
        400
      );
    }

    if (password.length < 6) {
      return c.json(
        {
          success: false,
          error: 'パスワードは6文字以上で入力してください',
        },
        400
      );
    }

    // セッションからユーザー情報を取得
    const authHeader = c.req.header('Authorization');
    if (!authHeader) {
      return c.json(
        {
          success: false,
          error: '認証が必要です',
        },
        401
      );
    }

    const token = authHeader.replace('Bearer ', '');
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser(token);

    if (userError || !user) {
      return c.json(
        {
          success: false,
          error: '無効なトークンです',
        },
        401
      );
    }

    const { error } = await supabase.auth.updateUser({
      password: password,
    });

    if (error) {
      return c.json(
        {
          success: false,
          error: error.message,
        },
        400
      );
    }

    return c.json({
      success: true,
      message: 'パスワードが正常に更新されました',
    });
  } catch (error: unknown) {
    return c.json(
      {
        success: false,
        error: getErrorMessage(error, 'サーバーエラーが発生しました'),
      },
      500
    );
  }
});

// セッション確認
app.get('/session', async c => {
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

    // セッション確認にはAnon Keyを使用
    const supabase = createClient(supabaseUrl, supabaseAnonKey);

    const authHeader = c.req.header('Authorization');
    if (!authHeader) {
      return c.json(
        {
          success: false,
          error: '認証が必要です',
        },
        401
      );
    }

    const token = authHeader.replace('Bearer ', '');
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser(token);

    if (error || !user) {
      return c.json(
        {
          success: false,
          error: '無効なセッションです',
        },
        401
      );
    }

    return c.json({
      success: true,
      user,
    });
  } catch (error: unknown) {
    return c.json(
      {
        success: false,
        error: getErrorMessage(error, 'サーバーエラーが発生しました'),
      },
      500
    );
  }
});

export default app;
