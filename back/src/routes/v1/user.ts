import { Hono } from 'hono';
import { z } from 'zod';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import { Context } from 'hono';
import { BlankInput } from 'hono/types';
import { authMiddleware } from '../../middleware/auth';
import analyticsRouter from '../analytics';
import userGoogleRouter from './userGoogle';
import userProfileRouter from './userProfile';
import { getSupabaseServiceRoleUser } from '../../supabase';
import { simpleChatCompletion } from '../../utils/post-llm';
import {
  correctEmailText,
  EmailFormatResponse,
  BasicDiffDetector,
} from '../analytics';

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

const userRouter = new Hono<{ Bindings: Env; Variables: Variables }>();

// すべてのエンドポイントに認証ミドルウェアを適用
userRouter.use('*', authMiddleware);

// セッション確認（認証必須）
userRouter.get('/session', async c => {
  try {
    // authMiddlewareで既に認証済み、ユーザー情報は c.get('user') で取得可能
    const user = c.get('user');

    return c.json({
      success: true,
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

// メール校正（認証必須版）- 既存のanalyticsルーターをマウント
userRouter.route('/analytics', analyticsRouter);

// リクエストスキーマ
const AnalyticsWithContextRequestSchema = z.object({
  body: z
    .string()
    .min(1, { message: 'body field is required and must not be empty' }),
  threadId: z.string().nullable().optional(),
  recipientId: z.string().nullable().optional(),
  recipientEmail: z.string().nullable().optional(),
  recipientBasicType: z.string().nullable().optional(),
});

type AnalyticsWithContextRequest = z.infer<
  typeof AnalyticsWithContextRequestSchema
>;

const GenerateReplyRequestSchema = z.object({
  email: z.object({
    subject: z.string().optional().default(''),
    body: z.string().default(''),
    sender: z.string().optional().default(''),
    recipient: z.string().optional().default(''),
    date: z.string().optional().default(new Date().toISOString()),
  }),
  metadata: z
    .object({
      other_name: z.string().optional(),
      other_relationship: z.string().optional(),
      opening: z.string().optional(),
      closing: z.string().optional(),
      summary: z.string().optional(),
      should_reply: z.string().nullable().optional(),
      should_reply_contents: z
        .object({
          points: z.array(z.string()).optional(),
          questions_to_answer: z.array(z.string()).optional(),
          actions_to_mention: z.array(z.string()).optional(),
          tone: z.string().optional(),
        })
        .nullable()
        .optional(),
    })
    .nullable()
    .optional(),
  answers: z.array(z.string()).optional(),
  additionalMessage: z.string().optional(),
});

// Supabaseからプロフィール情報を取得する関数
async function getProfileById(
  c: Context<{ Bindings: Env; Variables: Variables }, string, BlankInput>,
  profileId: string
): Promise<{
  id: string;
  type: string;
  name: string;
  email: string | null;
  relationship: string | null;
  description: string | null;
} | null> {
  try {
    const user = c.get('user');
    const supabaseServiceUser = getSupabaseServiceRoleUser(c);

    // profilesテーブルからプロフィール情報を取得
    const { data: profileData, error: dbError } = await supabaseServiceUser
      .from('profiles')
      .select('*')
      .eq('user_id', user.id)
      .eq('id', profileId)
      .limit(1);

    if (dbError) {
      console.error('profilesテーブルからの取得エラー:', dbError);
      return null;
    }

    if (!profileData || profileData.length === 0) {
      console.warn(
        `プロフィールID ${profileId} の情報がSupabaseに見つかりません。`
      );
      return null;
    }

    const profile = profileData[0];
    return {
      id: profile.id,
      type: profile.type || 'custom',
      name: profile.name || '',
      email: profile.email || null,
      relationship: profile.relationship || null,
      description: profile.description || null,
    };
  } catch (error) {
    console.error(
      'Supabaseからプロフィール情報を取得する際にエラーが発生しました:',
      error
    );
    return null;
  }
}

// Supabaseからメール情報を取得する関数（/google/emailで使用されているデータソースと同じ）
async function getEmailFromSupabase(
  c: Context<{ Bindings: Env; Variables: Variables }, string, BlankInput>,
  messageId: string
): Promise<{
  id: string;
  subject: string;
  body: string;
  sender: string;
  recipient: string;
  date: string;
} | null> {
  try {
    const user = c.get('user');
    const supabaseServiceUser = getSupabaseServiceRoleUser(c);

    // email-contextテーブルからメール情報を取得
    const { data: emailContextData, error: dbError } = await supabaseServiceUser
      .from('email-context')
      .select('*')
      .eq('user_id', user.id)
      .eq('email_id', messageId)
      .limit(1);

    if (dbError) {
      console.error('email-contextテーブルからの取得エラー:', dbError);
      return null;
    }

    if (!emailContextData || emailContextData.length === 0) {
      console.warn(`メールID ${messageId} の情報がSupabaseに見つかりません。`);
      return null;
    }

    const emailContext = emailContextData[0];

    // email-contextテーブルにはbodyとother_addressが保存されている
    // subject, recipient, dateは保存されていないため、デフォルト値を使用
    // （実際には/google/emailエンドポイントがGmail APIから取得して返しているが、
    // ここではSupabaseに保存されている情報のみを使用）
    return {
      id: messageId,
      subject: '（件名不明）', // email-contextテーブルには保存されていない
      body: emailContext.body || '',
      sender: emailContext.other_address || '（送信者不明）',
      recipient: '（宛先不明）', // email-contextテーブルには保存されていない
      date: emailContext.created_at || new Date().toISOString(), // 作成日時を使用
    };
  } catch (error) {
    console.error(
      'Supabaseからメール情報を取得する際にエラーが発生しました:',
      error
    );
    return null;
  }
}

// 相手のメールアドレスで過去のスレッドを取得する関数
async function getEmailsByRecipient(
  c: Context<{ Bindings: Env; Variables: Variables }, string, BlankInput>,
  recipientEmail: string,
  limit: number = 10
): Promise<
  Array<{
    id: string;
    subject: string;
    body: string;
    sender: string;
    recipient: string;
    date: string;
  }>
> {
  try {
    const user = c.get('user');
    const supabaseServiceUser = getSupabaseServiceRoleUser(c);

    // email-contextテーブルから、other_addressがrecipientEmailと一致するメールを取得
    // 日付の降順でソートして最新のものから取得
    const { data: emailContextData, error: dbError } = await supabaseServiceUser
      .from('email-context')
      .select('*')
      .eq('user_id', user.id)
      .eq('other_address', recipientEmail)
      .order('created_at', { ascending: false })
      .limit(limit);

    if (dbError) {
      console.error('email-contextテーブルからの取得エラー:', dbError);
      return [];
    }

    if (!emailContextData || emailContextData.length === 0) {
      console.warn(
        `メールアドレス ${recipientEmail} の過去のメールがSupabaseに見つかりません。`
      );
      return [];
    }

    // email-contextデータをメール形式に変換
    return emailContextData.map(emailContext => ({
      id: emailContext.email_id || '',
      subject: '（件名不明）', // email-contextテーブルには保存されていない
      body: emailContext.body || '',
      sender: emailContext.other_address || recipientEmail,
      recipient: recipientEmail,
      date: emailContext.created_at || new Date().toISOString(),
    }));
  } catch (error) {
    console.error(
      'Supabaseから過去のメールを取得する際にエラーが発生しました:',
      error
    );
    return [];
  }
}

// 関係性をsituationにマッピングする関数
function mapRelationshipToSituation(
  relationship: string | null | undefined
):
  | 'teacher'
  | 'senior'
  | 'superior'
  | 'subordinate'
  | 'customer'
  | 'senior_colleague'
  | 'professor' {
  if (!relationship) {
    return 'senior';
  }

  switch (relationship) {
    case 'superior':
      return 'superior';
    case 'subordinate':
      return 'subordinate';
    case 'customer':
      return 'customer';
    case 'senior':
      return 'senior_colleague';
    case 'professor':
      return 'professor';
    case 'colleague':
    default:
      return 'senior';
  }
}

// メール情報をemailContext形式に変換
function convertEmailToContext(email: {
  id: string;
  subject: string;
  body: string;
  sender: string;
  recipient: string;
  date: string;
}): {
  id: string;
  subject: string;
  body: string;
  sender: string;
  recipient: string;
  date: string;
  category: 'unspecified';
  tone: 'unspecified';
} {
  return {
    id: email.id,
    subject: email.subject,
    body: email.body,
    sender: email.sender,
    recipient: email.recipient,
    date: email.date,
    category: 'unspecified',
    tone: 'unspecified',
  };
}

// 校正エンドポイント（コンテキスト付き）
userRouter.post('/analyticsWithContext', async c => {
  try {
    // リクエストボディをパース
    const body = await c.req.json();

    // バリデーション
    const validationResult = AnalyticsWithContextRequestSchema.safeParse(body);

    if (!validationResult.success) {
      const errorMessages = validationResult.error.issues
        .map(issue => `${issue.path.join('.')}: ${issue.message}`)
        .join(', ');

      return c.json(
        {
          error: 'Bad Request',
          message: `Validation failed: ${errorMessages}`,
          timestamp: new Date().toISOString(),
        },
        400
      );
    }

    const request: AnalyticsWithContextRequest = validationResult.data;

    // プロフィール情報とメールアドレスの決定
    let profile: {
      id: string;
      type: string;
      name: string;
      email: string | null;
      relationship: string | null;
      description: string | null;
    } | null = null;
    let targetEmail: string | null = null;

    // recipientIdがある場合、プロフィールを取得
    if (request.recipientId) {
      profile = await getProfileById(c, request.recipientId);
      if (profile) {
        // プロフィールのメールアドレスを使用（recipientEmailは無視）
        targetEmail = profile.email;
        console.log('プロフィールを取得しました:', {
          id: profile.id,
          name: profile.name,
          email: profile.email,
          relationship: profile.relationship,
        });
      } else {
        console.warn(
          'プロフィールの取得に失敗しました。recipientEmailにフォールバックします。'
        );
        // フォールバック: recipientEmailを使用
        targetEmail = request.recipientEmail || null;
      }
    } else {
      // recipientIdがない場合、recipientEmailを使用
      targetEmail = request.recipientEmail || null;
    }

    // emailContextを構築
    let emailContext:
      | {
          useEmailHistory: boolean;
          referenceEmails: Array<{
            id: string;
            subject: string;
            body: string;
            sender: string;
            recipient: string;
            date: string;
            category:
              | 'business'
              | 'formal'
              | 'casual'
              | 'academic'
              | 'unspecified';
            tone: 'polite' | 'neutral' | 'friendly' | 'unspecified';
          }>;
        }
      | undefined;

    const referenceEmails: Array<{
      id: string;
      subject: string;
      body: string;
      sender: string;
      recipient: string;
      date: string;
      category: 'business' | 'formal' | 'casual' | 'academic' | 'unspecified';
      tone: 'polite' | 'neutral' | 'friendly' | 'unspecified';
    }> = [];

    // threadIdが提供されている場合、そのメールを取得
    if (request.threadId) {
      const email = await getEmailFromSupabase(c, request.threadId);
      if (email) {
        referenceEmails.push(convertEmailToContext(email));
        console.log('メール情報を取得しました:', {
          id: email.id,
          sender: email.sender,
        });
      } else {
        console.warn('メール情報の取得に失敗しました。');
      }
    }

    // 決定したメールアドレスで過去のスレッドを取得（最大10件）
    if (targetEmail) {
      console.log('相手を指定:', targetEmail);
      const pastEmails = await getEmailsByRecipient(c, targetEmail || '', 10);

      if (pastEmails.length > 0) {
        // 既にthreadIdで取得したメールと重複しないようにフィルタリング
        const existingIds = new Set(referenceEmails.map(e => e.id));
        const newEmails = pastEmails
          .filter(email => !existingIds.has(email.id))
          .map(convertEmailToContext);

        referenceEmails.push(...newEmails);
        console.log(
          `過去のメールスレッドを取得しました: ${newEmails.length}件`
        );
      } else {
        console.warn(
          `メールアドレス ${targetEmail} の過去のメールが見つかりませんでした。`
        );
      }
    }

    // referenceEmailsが1件以上ある場合のみemailContextを設定
    if (referenceEmails.length > 0) {
      emailContext = {
        useEmailHistory: true,
        referenceEmails: referenceEmails.slice(0, 10), // 最大10件に制限
      };
      console.log(
        `emailContextを構築しました: ${emailContext.referenceEmails.length}件のメールを含む`
      );
    } else {
      console.warn(
        '参照メールが見つかりませんでした。emailContextなしで校正処理を実行します。'
      );
    }

    // APIキーの存在確認
    const apiKey =
      c.env && typeof c.env === 'object' && 'OPENAI_API_KEY' in c.env
        ? (c.env as any).OPENAI_API_KEY
        : null;

    if (!apiKey) {
      console.warn(
        'APIキーが設定されていません。フォールバック処理を実行します。'
      );
      // フォールバックレスポンスを返す（簡易版）
      return c.json(
        {
          error: 'Service Unavailable',
          message: 'API key is not configured',
          timestamp: new Date().toISOString(),
        },
        503
      );
    }

    // situationの決定
    // recipientBasicTypeがある場合のみ既存の関係性プロンプトを使用
    let situation:
      | 'teacher'
      | 'senior'
      | 'superior'
      | 'subordinate'
      | 'customer'
      | 'senior_colleague'
      | 'professor'
      | null = null;
    let useBasicPrompt = false;

    if (request.recipientBasicType) {
      // recipientBasicTypeがある場合、既存の関係性プロンプトを使用
      situation = mapRelationshipToSituation(request.recipientBasicType);
      useBasicPrompt = true;
      console.log('recipientBasicTypeを使用:', {
        recipientBasicType: request.recipientBasicType,
        situation,
      });
    } else if (profile) {
      // プロフィールがある場合、situationはnullにして既存のプロンプトを使わない
      situation = null;
      useBasicPrompt = false;
      console.log(
        'プロフィール情報を使用（既存の関係性プロンプトは使用しない）:',
        {
          profileName: profile.name,
          relationship: profile.relationship,
        }
      );
    } else {
      // どちらもない場合、デフォルト値を使用
      situation = 'senior';
      useBasicPrompt = true;
      console.log('デフォルト値を使用:', { situation });
    }

    // 校正処理を実行
    console.log('校正処理を開始');
    const correctionResult = await correctEmailText(
      c.env,
      request.body,
      situation || 'senior', // nullの場合は'senior'を使用（ただしuseBasicPromptがfalseの場合はプロンプトに含めない）
      emailContext,
      useBasicPrompt,
      profile
    );

    // 差分検出器を初期化
    const diffDetector = new BasicDiffDetector();

    // 行単位でのレスポンス生成
    const result = correctionResult.lineCorrections.map(lineCorrection => {
      // 差分検出（LLMから取得したchangeTypeを使用）
      const changes = diffDetector.detectLineDifferences(
        lineCorrection.original,
        lineCorrection.corrected,
        lineCorrection.changeType
      );

      return {
        text: lineCorrection.original,
        suggest: lineCorrection.corrected,
        reason: lineCorrection.reason,
        confidence: lineCorrection.confidence,
        changes: changes,
        lineNumber: lineCorrection.lineNumber,
        suggestions: lineCorrection.suggestions || [],
      };
    });

    console.log('処理完了:', {
      resultCount: result.length,
      hasChanges: result.some(item => item.changes && item.changes.length > 0),
    });

    // レスポンスを返す
    const response: EmailFormatResponse = {
      result: result,
    };

    // LOG_PROMPTがtrueの場合、プロンプトを含める
    const shouldLogPrompt =
      c.env && typeof c.env === 'object' && 'LOG_PROMPT' in c.env
        ? (c.env as any).LOG_PROMPT === 'true' ||
          (c.env as any).LOG_PROMPT === true
        : false;

    if (shouldLogPrompt && correctionResult.prompts) {
      response.prompts = correctionResult.prompts;
    }

    return c.json(response, 200);
  } catch (error: any) {
    console.error('=== AnalyticsWithContext API Error Details ===');
    console.error('Error type:', typeof error);
    console.error('Error name:', error?.constructor?.name);
    console.error('Error message:', error?.message);
    console.error('Error stack:', error?.stack);
    console.error('Full error object:', error);
    console.error('=== End Error Details ===');

    return c.json(
      {
        error: 'Internal Server Error',
        message: 'Failed to process analytics request',
        timestamp: new Date().toISOString(),
      },
      500
    );
  }
});

userRouter.post('/genReplay', async c => {
  try {
    const body = await c.req.json();
    const validation = GenerateReplyRequestSchema.safeParse(body);

    if (!validation.success) {
      const errorMessages = validation.error.issues
        .map(issue => `${issue.path.join('.')}: ${issue.message}`)
        .join(', ');

      return c.json(
        {
          error: 'Bad Request',
          message: `Validation failed: ${errorMessages}`,
          timestamp: new Date().toISOString(),
        },
        400
      );
    }

    const {
      email: targetEmail,
      metadata,
      answers,
      additionalMessage,
    } = validation.data;

    const instructions = metadata?.should_reply_contents;
    const questions = instructions?.questions_to_answer || [];
    const combinedQA =
      questions.length > 0
        ? questions.map((question, index) => ({
            question,
            answer: answers?.[index]?.trim() || '',
          }))
        : [];

    const buildFallback = () => {
      const sections: string[] = [];
      const senderName = targetEmail.sender || 'お客様';

      sections.push(`お世話になっております。${senderName}です。`);

      if (metadata?.summary) {
        sections.push(metadata.summary);
      }

      if (instructions?.points && instructions.points.length > 0) {
        sections.push(
          [
            '返信で触れるべきポイント:',
            ...instructions.points.map(p => `・${p}`),
          ].join('\n')
        );
      }

      if (combinedQA.length > 0) {
        sections.push(
          [
            'ご質問への回答:',
            ...combinedQA.map(item =>
              item.answer
                ? `Q: ${item.question}\nA: ${item.answer}`
                : `Q: ${item.question}`
            ),
          ].join('\n')
        );
      }

      if (
        instructions?.actions_to_mention &&
        instructions.actions_to_mention.length > 0
      ) {
        sections.push(
          [
            '言及するアクション:',
            ...instructions.actions_to_mention.map(a => `・${a}`),
          ].join('\n')
        );
      }

      if (instructions?.tone) {
        sections.push(`トーン: ${instructions.tone}`);
      }

      if (additionalMessage?.trim()) {
        sections.push(additionalMessage.trim());
      }

      sections.push('以上、よろしくお願いいたします。');
      return sections.join('\n\n');
    };

    try {
      const systemPrompt =
        'あなたは日本語ビジネスメールの返信作成アシスタントです。' +
        '丁寧かつ簡潔に、必要な要素を漏れなく含めて返信本文のみを生成してください。' +
        '挨拶から締めまで含め、一つの完成した返信文を出力し、余計な説明やフォーマットは不要です。';

      const userPromptLines = [
        '=== 元メール ===',
        `件名: ${targetEmail.subject || '（件名不明）'}`,
        `本文: ${targetEmail.body || ''}`,
        `送信者: ${targetEmail.sender || ''}`,
        `受信日時: ${targetEmail.date || ''}`,
        '',
        '=== 抽出済みメタデータ ===',
        `要約: ${metadata?.summary || ''}`,
        `推奨トーン: ${instructions?.tone || ''}`,
        instructions?.points && instructions.points.length > 0
          ? `含めるポイント:\n${instructions.points
              .map(p => `・${p}`)
              .join('\n')}`
          : '含めるポイント: なし',
        instructions?.actions_to_mention &&
        instructions.actions_to_mention.length > 0
          ? `言及アクション:\n${instructions.actions_to_mention
              .map(a => `・${a}`)
              .join('\n')}`
          : '言及アクション: なし',
        questions.length > 0
          ? `質問一覧:\n${questions.map(q => `・${q}`).join('\n')}`
          : '質問: なし',
        '',
        '=== 質問への回答 ===',
        combinedQA.length > 0
          ? combinedQA
              .map(item =>
                item.answer
                  ? `Q: ${item.question}\nA: ${item.answer}`
                  : `Q: ${item.question}\nA: （未入力）`
              )
              .join('\n')
          : '回答: なし',
        '',
        '=== 追記事項 ===',
        additionalMessage?.trim() || 'なし',
        '',
        '出力条件:',
        '- 日本語で、1つの完成した返信メール本文のみを出力する',
        '- 可能なら質問への回答や指示されたポイント・アクションを本文に織り込む',
        '- 敬体で簡潔に',
      ];

      const replyBody = (
        await simpleChatCompletion(
          c.env as Record<string, any>,
          [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPromptLines.join('\n') },
          ],
          'gpt-4o-mini',
          { max_tokens: 900, temperature: 0.6 }
        )
      ).trim();

      return c.json({ replyBody: replyBody || buildFallback() });
    } catch (error) {
      console.error('genReplay LLM error, fallback reply used:', error);
      return c.json({ replyBody: buildFallback() }, 200);
    }
  } catch (error: any) {
    console.error('genReplay error:', error);
    return c.json(
      {
        error: 'Internal Server Error',
        message: 'Failed to generate reply text',
        timestamp: new Date().toISOString(),
      },
      500
    );
  }
});

userRouter.route('/google', userGoogleRouter);
userRouter.route('/', userProfileRouter);

export default userRouter;
