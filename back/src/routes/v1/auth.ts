import { Hono, Context } from 'hono';
import { createClient } from '@supabase/supabase-js';
import {
  generateEmailConfirmationLink,
  generatePasswordResetLink,
} from '../../utils/auth-utils';
import { getEmailService } from '../../utils/email-service';

interface Env {
  SUPABASE_URL: string;
  SUPABASE_ANON_KEY: string;
  SUPABASE_SERVICE_ROLE_KEY: string;
  FRONTEND_URL: string;
  // AWS SES Configuration
  AWS_ACCESS_KEY_ID?: string;
  AWS_SECRET_ACCESS_KEY?: string;
  AWS_REGION?: string;
  MAIL_FROM_ADDRESS?: string;
  MAIL_TENANT_NAME?: string;
}

const authRouter = new Hono<{ Bindings: Env }>();

// 環境に応じてフロントエンドURLを動的に設定
const getFrontendUrl = (c: Context<{ Bindings: Env }>) => {
  return c.env.FRONTEND_URL || 'http://localhost:5173';
};

// 新規登録
authRouter.post('/signup', async c => {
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

    // Service Role Keyを使用してAdmin APIでユーザーを作成し、確認リンクを生成
    // （パスワードも同時に設定される）
    const redirectTo = `${getFrontendUrl(c)}/confirm-email`;
    const { confirmationLink, user } = await generateEmailConfirmationLink(
      c,
      email,
      password,
      redirectTo
    );

    // メール送信サービスを使用して確認メールを送信
    const emailService = getEmailService(c.env);
    await emailService.sendConfirmationEmail({
      email,
      confirmationLink,
      userName: user.email,
    });

    return c.json({
      success: true,
      message: '確認メールを送信しました。メールボックスをご確認ください。',
      user,
    });
  } catch (error: any) {
    return c.json(
      {
        success: false,
        error: error.message || 'サーバーエラーが発生しました',
      },
      500
    );
  }
});

// ログイン
authRouter.post('/login', async c => {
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
  } catch (error: any) {
    return c.json(
      {
        success: false,
        error: error.message || 'サーバーエラーが発生しました',
      },
      500
    );
  }
});

// パスワードリセット用メール送信
authRouter.post('/forgot-password', async c => {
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

    // パスワードリセットリンクを生成
    const redirectTo = `${getFrontendUrl(c)}/reset-password`;
    const resetLink = await generatePasswordResetLink(c, email, redirectTo);

    // メール送信サービスを使用してリセットメールを送信
    const emailService = getEmailService(c.env);
    await emailService.sendPasswordResetEmail({
      email,
      resetLink,
    });

    return c.json({
      success: true,
      message:
        'パスワードリセット用のメールを送信しました。メールボックスをご確認ください。',
    });
  } catch (error: any) {
    return c.json(
      {
        success: false,
        error: error.message || 'サーバーエラーが発生しました',
      },
      500
    );
  }
});

// パスワード更新（トークン必要）
authRouter.post('/reset-password', async c => {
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
  } catch (error: any) {
    return c.json(
      {
        success: false,
        error: error.message || 'サーバーエラーが発生しました',
      },
      500
    );
  }
});

export default authRouter;
