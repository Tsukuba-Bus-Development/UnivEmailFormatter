import { Hono } from 'hono';
import { z } from 'zod';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import { authMiddleware } from '../../middleware/auth';
import { getSupabaseServiceRoleUser } from '../../supabase';

interface Env {
  SUPABASE_URL: string;
  SUPABASE_ANON_KEY: string;
  SUPABASE_SERVICE_ROLE_KEY: string;
  FRONTEND_URL: string;
  CLAUDE_API_KEY?: string;
  OPENAI_API_KEY?: string;
}

type Variables = {
  user: User;
  supabase: SupabaseClient<any, 'public', 'public', any, any>;
};

const userProfileRouter = new Hono<{ Bindings: Env; Variables: Variables }>();

// すべてのエンドポイントに認証ミドルウェアを適用
userProfileRouter.use('*', authMiddleware);

// プロフィール関連のスキーマ
const ProfileSchema = z.object({
  id: z.string().optional(),
  type: z.enum(['basic', 'custom', 'history']),
  name: z.string().min(1),
  email: z.string().email().optional().nullable(),
  relationship: z.string().optional().nullable(),
  description: z.string().optional().nullable(),
});

const CreateProfileSchema = ProfileSchema.omit({ id: true });

// プロフィール一覧取得
userProfileRouter.get('/profiles', async c => {
  try {
    const user = c.get('user');
    const supabaseServiceUser = getSupabaseServiceRoleUser(c);

    const { data: profiles, error } = await supabaseServiceUser
      .from('profiles')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('プロフィール取得エラー:', error);
      // テーブルが存在しない場合は空配列を返す
      if (error.code === '42P01') {
        return c.json({
          success: true,
          profiles: [],
        });
      }
      return c.json(
        {
          success: false,
          error: 'プロフィールの取得に失敗しました',
        },
        500
      );
    }

    return c.json({
      success: true,
      profiles: profiles || [],
    });
  } catch (error: any) {
    console.error('プロフィール取得エラー:', error);
    return c.json(
      {
        success: false,
        error: error.message || 'サーバーエラーが発生しました',
      },
      500
    );
  }
});

// プロフィール作成
userProfileRouter.post('/profiles', async c => {
  try {
    const user = c.get('user');
    const supabaseServiceUser = getSupabaseServiceRoleUser(c);
    const body = await c.req.json();

    const validationResult = CreateProfileSchema.safeParse(body);

    if (!validationResult.success) {
      const errorMessages = validationResult.error.issues
        .map(issue => `${issue.path.join('.')}: ${issue.message}`)
        .join(', ');

      return c.json(
        {
          success: false,
          error: `Validation failed: ${errorMessages}`,
        },
        400
      );
    }

    const profileData = validationResult.data;

    // メールアドレスの重複チェック（メールアドレスが指定されている場合）
    if (profileData.email) {
      const { data: existingProfiles, error: checkError } =
        await supabaseServiceUser
          .from('profiles')
          .select('id, email')
          .eq('user_id', user.id)
          .eq('email', profileData.email)
          .limit(1);

      if (checkError) {
        console.error('重複チェックエラー:', checkError);
        return c.json(
          {
            success: false,
            error: 'メールアドレスの重複チェックに失敗しました',
          },
          500
        );
      }

      if (existingProfiles && existingProfiles.length > 0) {
        return c.json(
          {
            success: false,
            error: 'このメールアドレスは既に登録されています',
          },
          400
        );
      }
    }

    const { data: profile, error } = await supabaseServiceUser
      .from('profiles')
      .insert({
        user_id: user.id,
        type: profileData.type,
        name: profileData.name,
        email: profileData.email || null,
        relationship: profileData.relationship || null,
        description: profileData.description || null,
      })
      .select()
      .single();

    if (error) {
      console.error('プロフィール作成エラー:', error);
      // テーブルが存在しない場合はエラーメッセージを返す
      if (error.code === '42P01') {
        return c.json(
          {
            success: false,
            error:
              'プロフィールテーブルが存在しません。データベースをセットアップしてください。',
          },
          500
        );
      }
      return c.json(
        {
          success: false,
          error: 'プロフィールの作成に失敗しました',
        },
        500
      );
    }

    return c.json({
      success: true,
      profile,
    });
  } catch (error: any) {
    console.error('プロフィール作成エラー:', error);
    return c.json(
      {
        success: false,
        error: error.message || 'サーバーエラーが発生しました',
      },
      500
    );
  }
});

// プロフィールの順序を更新（/profiles/:idより前に定義する必要がある）
userProfileRouter.put('/profiles/order', async c => {
  try {
    const user = c.get('user');
    const supabaseServiceUser = getSupabaseServiceRoleUser(c);
    const body = await c.req.json();

    const OrderRequestSchema = z.object({
      profileIds: z.array(z.string()).min(1),
    });

    const validationResult = OrderRequestSchema.safeParse(body);

    if (!validationResult.success) {
      const errorMessages = validationResult.error.issues
        .map(issue => `${issue.path.join('.')}: ${issue.message}`)
        .join(', ');

      return c.json(
        {
          success: false,
          error: `Validation failed: ${errorMessages}`,
        },
        400
      );
    }

    const { profileIds } = validationResult.data;

    // すべてのプロフィールIDがユーザーが所有していることを確認
    const { data: userProfiles, error: fetchError } = await supabaseServiceUser
      .from('profiles')
      .select('id')
      .eq('user_id', user.id)
      .in('id', profileIds);

    if (fetchError) {
      console.error('プロフィール取得エラー:', fetchError);
      return c.json(
        {
          success: false,
          error: 'プロフィールの取得に失敗しました',
        },
        500
      );
    }

    if (!userProfiles || userProfiles.length !== profileIds.length) {
      return c.json(
        {
          success: false,
          error: '無効なプロフィールIDが含まれています',
        },
        400
      );
    }

    // 順序を更新
    // 注意: profilesテーブルにdisplay_orderカラムがあることを前提とします
    // ない場合は、created_atを更新する方法に変更してください
    // または、orderカラムを追加: ALTER TABLE profiles ADD COLUMN display_order INTEGER;
    const updatePromises = profileIds.map((profileId, index) => {
      // display_orderカラムがある場合
      return supabaseServiceUser
        .from('profiles')
        .update({ display_order: index, updated_at: new Date().toISOString() })
        .eq('id', profileId)
        .eq('user_id', user.id);
    });

    const results = await Promise.all(updatePromises);
    const errors = results.filter(result => result.error);

    if (errors.length > 0) {
      // display_orderカラムが存在しない可能性がある場合は、created_atで代替
      // ただし、これは順序を完全に保証するものではないため、display_orderカラムの追加を推奨
      console.warn(
        'display_orderカラムが存在しない可能性があります。created_atで代替します。'
      );

      // created_atを更新して順序を反映（新しい順序に合わせて日時を設定）
      const baseTime = new Date('2020-01-01').getTime();
      const timeUpdatePromises = profileIds.map((profileId, index) => {
        const newDate = new Date(baseTime + index * 1000).toISOString();
        return supabaseServiceUser
          .from('profiles')
          .update({ created_at: newDate, updated_at: new Date().toISOString() })
          .eq('id', profileId)
          .eq('user_id', user.id);
      });

      const timeResults = await Promise.all(timeUpdatePromises);
      const timeErrors = timeResults.filter(result => result.error);

      if (timeErrors.length > 0) {
        console.error('プロフィール順序更新エラー:', timeErrors);
        return c.json(
          {
            success: false,
            error: 'プロフィールの順序の更新に失敗しました',
          },
          500
        );
      }
    }

    return c.json({
      success: true,
    });
  } catch (error: any) {
    console.error('プロフィール順序更新エラー:', error);
    return c.json(
      {
        success: false,
        error: error.message || 'サーバーエラーが発生しました',
      },
      500
    );
  }
});

// プロフィール更新
userProfileRouter.put('/profiles/:id', async c => {
  try {
    const user = c.get('user');
    const supabaseServiceUser = getSupabaseServiceRoleUser(c);
    const profileId = c.req.param('id');
    const body = await c.req.json();

    const validationResult = ProfileSchema.safeParse(body);

    if (!validationResult.success) {
      const errorMessages = validationResult.error.issues
        .map(issue => `${issue.path.join('.')}: ${issue.message}`)
        .join(', ');

      return c.json(
        {
          success: false,
          error: `Validation failed: ${errorMessages}`,
        },
        400
      );
    }

    const profileData = validationResult.data;

    // まず、プロフィールが存在し、ユーザーが所有しているか確認
    const { data: existingProfile, error: fetchError } =
      await supabaseServiceUser
        .from('profiles')
        .select('*')
        .eq('id', profileId)
        .eq('user_id', user.id)
        .single();

    // メールアドレスの重複チェック（メールアドレスが指定されている場合、かつ現在のプロフィール以外）
    if (profileData.email) {
      const { data: existingProfiles, error: checkError } =
        await supabaseServiceUser
          .from('profiles')
          .select('id, email')
          .eq('user_id', user.id)
          .eq('email', profileData.email)
          .neq('id', profileId)
          .limit(1);

      if (checkError) {
        console.error('重複チェックエラー:', checkError);
        return c.json(
          {
            success: false,
            error: 'メールアドレスの重複チェックに失敗しました',
          },
          500
        );
      }

      if (existingProfiles && existingProfiles.length > 0) {
        return c.json(
          {
            success: false,
            error: 'このメールアドレスは既に登録されています',
          },
          400
        );
      }
    }

    if (fetchError || !existingProfile) {
      return c.json(
        {
          success: false,
          error: 'プロフィールが見つかりません',
        },
        404
      );
    }

    const { data: profile, error } = await supabaseServiceUser
      .from('profiles')
      .update({
        type: profileData.type,
        name: profileData.name,
        email: profileData.email || null,
        relationship: profileData.relationship || null,
        description: profileData.description || null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', profileId)
      .eq('user_id', user.id)
      .select()
      .single();

    if (error) {
      console.error('プロフィール更新エラー:', error);
      return c.json(
        {
          success: false,
          error: 'プロフィールの更新に失敗しました',
        },
        500
      );
    }

    return c.json({
      success: true,
      profile,
    });
  } catch (error: any) {
    console.error('プロフィール更新エラー:', error);
    return c.json(
      {
        success: false,
        error: error.message || 'サーバーエラーが発生しました',
      },
      500
    );
  }
});

// プロフィール削除
userProfileRouter.delete('/profiles/:id', async c => {
  try {
    const user = c.get('user');
    const supabaseServiceUser = getSupabaseServiceRoleUser(c);
    const profileId = c.req.param('id');

    // まず、プロフィールが存在し、ユーザーが所有しているか確認
    const { data: existingProfile, error: fetchError } =
      await supabaseServiceUser
        .from('profiles')
        .select('*')
        .eq('id', profileId)
        .eq('user_id', user.id)
        .single();

    if (fetchError || !existingProfile) {
      return c.json(
        {
          success: false,
          error: 'プロフィールが見つかりません',
        },
        404
      );
    }

    const { error } = await supabaseServiceUser
      .from('profiles')
      .delete()
      .eq('id', profileId)
      .eq('user_id', user.id);

    if (error) {
      console.error('プロフィール削除エラー:', error);
      return c.json(
        {
          success: false,
          error: 'プロフィールの削除に失敗しました',
        },
        500
      );
    }

    return c.json({
      success: true,
    });
  } catch (error: any) {
    console.error('プロフィール削除エラー:', error);
    return c.json(
      {
        success: false,
        error: error.message || 'サーバーエラーが発生しました',
      },
      500
    );
  }
});

export default userProfileRouter;
