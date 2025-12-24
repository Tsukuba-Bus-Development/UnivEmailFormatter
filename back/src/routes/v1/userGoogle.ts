import { SupabaseClient, User } from '@supabase/supabase-js';
import { gmail_v1, google } from 'googleapis';
import { Context } from 'hono';
import { env } from 'hono/adapter';
import { Hono } from 'hono/quick';
import { BlankInput } from 'hono/types';
import { getSupabaseServiceRoleUser } from '../../supabase';

interface Env {
  SUPABASE_URL: string;
  SUPABASE_ANON_KEY: string;
  SUPABASE_SERVICE_ROLE_KEY: string;
  FRONTEND_URL: string;
  OPENAI_API_KEY?: string;
}

type Variables = {
  user: User;
  supabase: SupabaseClient<any, "public", "public", any, any>;
};

const userGoogleRouter = new Hono<{ Bindings: Env, Variables: Variables }>();

function createOAuth2Client(c: Context<{ Bindings: Env, Variables: Variables }, '/auth', BlankInput>) {
  const googleSecret = env<{
    GOOGLE_CLIENT_SECRET: string;
    GOOGLE_CLIENT_ID: string;
    GOOGLE_REDIRECT_URI: string;
  }>(c);
  return new google.auth.OAuth2(
    googleSecret.GOOGLE_CLIENT_ID,
    googleSecret.GOOGLE_CLIENT_SECRET,
    googleSecret.GOOGLE_REDIRECT_URI
  );
}

userGoogleRouter.post('/auth', async (c) => {
  const authUrl = createOAuth2Client(c).generateAuthUrl({
    access_type: 'offline',
    scope: [ 'https://www.googleapis.com/auth/gmail.readonly' ],
  });
  return c.json({
    authUrl: authUrl,
  });
});

userGoogleRouter.post('/callback', async (c) => {
  const user = c.get('user');
  const supabase = c.get('supabase');
  const query = await c.req.json();
  const code = query.code;
  if (!code) {
    return c.text('認証コードがありません。', 400);
  }
  try {
    const oAuth2Client = createOAuth2Client(c);
    console.log('認証コードを使用してトークンを取得中...');
    const { tokens } = await oAuth2Client.getToken(code);
    console.log('トークンを取得しました:', tokens);
    console.log((await supabase.auth.getUser()).data.user?.id);
    console.log((await supabase.auth.getUser()).data.user?.email);

    if (!tokens.refresh_token) {
      return c.text('リフレッシュトークンが取得できませんでした。', 400);
    }

    const supabaseServiceUser = getSupabaseServiceRoleUser(c);
    const { data: result, error } = await supabaseServiceUser.from('google-tokens').insert({
      user_id: user.id,
      google_access_token: tokens.access_token,
      google_refresh_token: tokens.refresh_token,
      google_expiry_date: tokens.expiry_date,
      google_token_type: tokens.token_type,
      google_id_token: tokens.id_token,
      google_scope: tokens.scope,
    });
    console.log('トークンをデータベースに保存しました', result);
    if (error) {
      console.error('トークンの保存中にエラーが発生しました', error);
      return c.text('トークンの保存に失敗しました。', 500);
    }
    return c.json({
      status: 'success',
    });
  } catch (error) {
    console.error('トークンの取得中にエラーが発生しました', error);
    return c.text('認証に失敗しました。', 500);
  }
});

userGoogleRouter.get('/email', async c => {
  const user = c.get('user');
  // const supabase = c.get('supabase');
  const supabaseServiceUser = getSupabaseServiceRoleUser(c);
  console.log('ユーザーID:' + user.id + "%%%");
  console.log('starting to get google token from db');
  const { data } = await supabaseServiceUser
    .from('google-tokens')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
    .limit(1);
  
  const userGoogleToken = data?.[0];
  console.log('取得したGoogleトークン:', userGoogleToken);

  if (!userGoogleToken?.google_refresh_token) {
    return c.text(
      'Googleトークンが見つかりません。再度認証してください。',
      400
    );
  }

  const oAuth2Client = createOAuth2Client(c);
  oAuth2Client.setCredentials({ refresh_token: userGoogleToken.google_refresh_token });
  console.log('Google OAuth2クライアントの認証情報を設定しました');
  const gmail = google.gmail({ version: 'v1', auth: oAuth2Client });

  console.log('Gmail APIクライアントを作成しました');
  // メールIDのリストを最大10件取得
  const listResponse = await gmail.users.messages.list({
    userId: 'me',
    maxResults: 10,
  });
  console.log('メールリストを取得しました:', listResponse.data);
  const messages = listResponse.data.messages ?? [];

  // 各メールの詳細を取得
  const emailPromises = messages.map(message =>
    gmail.users.messages.get({
      userId: 'me',
      id: message.id ?? undefined,
      format: 'full', // メール全体（本文含む）を取得
      metadataHeaders: [ 'Subject', 'From', 'Date', 'To', 'Message-ID' ],
    })
  );

  const emailResponses = await Promise.all(emailPromises);
  const emails = emailResponses.map(response => {
    console.log('取得したメールの詳細:', response.data);
    const headers = response?.data?.payload?.headers;
    const subject = headers?.find(h => h.name === 'Subject')?.value || '（件名なし）';
    const from = headers?.find(h => h.name === 'From')?.value || '（送信者不明）';
    const to = headers?.find(h => h.name === 'To')?.value || '（宛先不明）';
    const date = headers?.find(h => h.name === 'Date')?.value || '';
    const id = response.data.id || '';
    const flatPart = (part: gmail_v1.Schema$MessagePart): { body: string, mimeType: string }[] => {
      return [{body: part.body?.data || '', mimeType: part.mimeType || ''}, ...(part.parts?.flatMap(flatPart) ?? [])]
    };
    const parts = response.data.payload ? flatPart(response.data.payload) : [];
    const pickMime = (mimeType: string, parts: { body: string, mimeType: string }[]) => {
      return parts
        .filter(p => p.mimeType === mimeType)
        .map(part => part.body ?? '')
        .map(data => Buffer.from(data, 'base64url').toString('utf-8'))
    }
    const body = [ ...pickMime('text/plain', parts), ...pickMime('text/html', parts) ].join('\n\n');
    return {
      id,
      subject,
      sender: from,
      recipient: to,
      date,
      body
    };
  });

    return c.json({ emails }, 200);
});


export default userGoogleRouter;

