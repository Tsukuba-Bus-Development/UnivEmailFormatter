import { SupabaseClient, User } from '@supabase/supabase-js';
import { gmail_v1, google } from 'googleapis';
import { Context } from 'hono';
import { env } from 'hono/adapter';
import { Hono } from 'hono/quick';
import { BlankInput } from 'hono/types';
import { getSupabaseServiceRoleUser } from '../../supabase';
import { htmlToText } from 'html-to-text';
import { pickEmailMetadata } from '../../llm/pickEmailMetadata';

interface Env {
  SUPABASE_URL: string;
  SUPABASE_ANON_KEY: string;
  SUPABASE_SERVICE_ROLE_KEY: string;
  FRONTEND_URL: string;
  OPENAI_API_KEY?: string;
}

type Variables = {
  user: User;
  supabase: SupabaseClient<any, 'public', 'public', any, any>;
};

const userGoogleRouter = new Hono<{ Bindings: Env; Variables: Variables }>();

// メールアドレスを抽出する関数（"名前 <email@example.com>"形式からemail@example.comを抽出）
function extractEmailAddress(emailString: string): string {
  // メールアドレスを抽出（<email@example.com>形式）
  const emailMatch = emailString.match(/<([^>]+)>/);
  if (emailMatch?.[1]) {
    return emailMatch[1].toLowerCase().trim();
  }
  // メールアドレスのみの場合はそのまま返す
  return emailString.toLowerCase().trim();
}

function createOAuth2Client(
  c: Context<{ Bindings: Env; Variables: Variables }, '/auth', BlankInput>
) {
  const googleSecret = env<{
    GOOGLE_CLIENT_SECRET: string;
    GOOGLE_CLIENT_ID: string;
    GOOGLE_REDIRECT_URI: string;
  }>(c);

  const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REDIRECT_URI } =
    googleSecret;

  if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET || !GOOGLE_REDIRECT_URI) {
    throw new Error(
      'Google OAuth2 credentials are not configured. Please set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, and GOOGLE_REDIRECT_URI environment variables.'
    );
  }

  return new google.auth.OAuth2(
    GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET,
    GOOGLE_REDIRECT_URI
  );
}

userGoogleRouter.post('/auth', async c => {
  const authUrl = createOAuth2Client(c).generateAuthUrl({
    access_type: 'offline',
    scope: ['https://www.googleapis.com/auth/gmail.readonly'],
  });
  return c.json({
    authUrl: authUrl,
  });
});

userGoogleRouter.post('/callback', async c => {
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
    const { data: result, error } = await supabaseServiceUser
      .from('google-tokens')
      .insert({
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
  try {
    const user = c.get('user');
    // const supabase = c.get('supabase');
    const supabaseServiceUser = getSupabaseServiceRoleUser(c);
    console.log('ユーザーID:' + user.id + '%%%');
    console.log('starting to get google token from db');

    const { data, error: dbError } = await supabaseServiceUser
      .from('google-tokens')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(1);

    if (dbError) {
      console.error('データベースエラー:', dbError);
      return c.json(
        {
          error: 'Database Error',
          message: 'Failed to retrieve Google token from database',
          details: dbError.message,
        },
        500
      );
    }

    const userGoogleToken = data?.[0];
    console.log('取得したGoogleトークン:', userGoogleToken);

    if (!userGoogleToken?.google_refresh_token) {
      return c.json(
        {
          error: 'Token Not Found',
          message: 'Googleトークンが見つかりません。再度認証してください。',
        },
        400
      );
    }

    try {
      const oAuth2Client = createOAuth2Client(c);
      oAuth2Client.setCredentials({
        refresh_token: userGoogleToken.google_refresh_token,
      });
      console.log('Google OAuth2クライアントの認証情報を設定しました');
      const gmail = google.gmail({ version: 'v1', auth: oAuth2Client });

      console.log('Gmail APIクライアントを作成しました');

      // ページネーション処理：50件ずつ取得し、全件（最大1000件）を収集
      const allMessageIds: string[] = [];
      let pageToken: string | undefined = undefined;
      let totalCount = 0;
      const MAX_EMAILS = 1000;
      const PAGE_SIZE = 50;

      do {
        try {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const listResponse: any = await gmail.users.messages.list({
            userId: 'me',
            maxResults: PAGE_SIZE,
            pageToken: pageToken,
          });

          const messages = listResponse.data.messages ?? [];
          const messageIds = messages
            .map((m: gmail_v1.Schema$Message) => m.id)
            .filter(
              (id: string | null | undefined): id is string =>
                id !== undefined && id !== null
            );

          allMessageIds.push(...messageIds);
          totalCount += messageIds.length;
          const nextPageToken: string | null | undefined =
            listResponse.data.nextPageToken;
          pageToken = nextPageToken ?? undefined;

          console.log(
            `メールIDを取得しました: 現在 ${totalCount} 件 (ページサイズ: ${PAGE_SIZE})`
          );

          if (totalCount >= MAX_EMAILS) {
            console.log(
              `最大取得件数（${MAX_EMAILS}件）に達しました。処理を停止します。`
            );
            break;
          }
        } catch (paginationError: any) {
          console.error('ページネーション中のエラー:', paginationError);
          // 既に取得したメールIDがあれば、それらを処理する
          if (allMessageIds.length > 0) {
            console.log(
              `ページネーションエラーが発生しましたが、既に取得した ${allMessageIds.length} 件を処理します。`
            );
            break;
          }
          throw paginationError;
        }
      } while (pageToken);

      console.log(
        `全メールIDの収集が完了しました。合計 ${allMessageIds.length} 件のメールを処理します。`
      );

      if (allMessageIds.length === 0) {
        return c.json({ emails: [] }, 200);
      }

      // 各メールの詳細を取得（並列処理）
      const emailPromises = allMessageIds.map(messageId =>
        gmail.users.messages.get({
          userId: 'me',
          id: messageId,
          format: 'full', // メール全体（本文含む）を取得
          metadataHeaders: ['Subject', 'From', 'Date', 'To', 'Message-ID'],
        })
      );

      // メール詳細取得：一部のメールでエラーが発生しても続行できるようにPromise.allSettledを使用
      const emailResponses = await Promise.allSettled(emailPromises);

      // 各メールの処理：エラーが発生したメールはスキップして続行
      const emailProcessingPromises = emailResponses.map(
        async (result, index) => {
          if (result.status === 'rejected') {
            const messageId = allMessageIds[index];
            console.error(
              `メールID ${messageId} の詳細取得に失敗しました:`,
              result.reason
            );
            return null; // エラーが発生したメールはnullを返す
          }

          const response = result.value;
          try {
            console.log('取得したメールの詳細:', response.data);
            const headers = response?.data?.payload?.headers;
            const subject =
              headers?.find(h => h.name === 'Subject')?.value || '（件名なし）';
            const from =
              headers?.find(h => h.name === 'From')?.value || '（送信者不明）';
            const to =
              headers?.find(h => h.name === 'To')?.value || '（宛先不明）';
            const date = headers?.find(h => h.name === 'Date')?.value || '';
            const id = response.data.id || '';

            // ユーザーのメールアドレスとfromを比較してis_from_meを判定
            const userEmail = user.email?.toLowerCase().trim() || '';
            const fromEmail = extractEmailAddress(from);
            const isFromMe = userEmail && fromEmail && userEmail === fromEmail;
            const flatPart = (
              part: gmail_v1.Schema$MessagePart
            ): { body: string; mimeType: string }[] => {
              return [
                { body: part.body?.data || '', mimeType: part.mimeType || '' },
                ...(part.parts?.flatMap(flatPart) ?? []),
              ];
            };
            const parts = response.data.payload
              ? flatPart(response.data.payload)
              : [];
            const pickMime = (
              mimeType: string,
              parts: { body: string; mimeType: string }[]
            ) => {
              return parts
                .filter(p => p.mimeType === mimeType)
                .map(part => part.body ?? '')
                .map(data => Buffer.from(data, 'base64url').toString('utf-8'));
            };
            const body = [
              ...pickMime('text/plain', parts),
              ...pickMime('text/html', parts).map(html => htmlToText(html)),
            ].join('\n\n');

            const { data, error: dbError } = await supabaseServiceUser
              .from('email-context')
              .select('*')
              .eq('user_id', user.id)
              .eq('email_id', id)
              .limit(1);

            if (dbError) {
              console.error(
                `メールID ${id} のデータベースクエリエラー:`,
                dbError
              );
              // エラーが発生してもメールデータは返す（メタデータなし）
              return {
                id,
                subject,
                sender: from,
                recipient: to,
                date,
                body,
                is_from_me: isFromMe,
                metadata: null,
              };
            }

            if (data && data.length > 0) {
              console.log('既存のメールコンテキストが見つかりました:', {
                email_id: data[0].email_id,
                other_address: data[0].other_address,
                created_at: data[0].created_at,
                is_from_me: data[0].is_from_me,
              });
              // 既存データにis_from_meがない場合は再計算
              const existingIsFromMe =
                data[0].is_from_me !== null && data[0].is_from_me !== undefined
                  ? data[0].is_from_me
                  : null;

              // is_from_meがnull/undefinedの場合、または値が異なる場合は更新
              if (
                existingIsFromMe === null ||
                existingIsFromMe === undefined ||
                existingIsFromMe !== isFromMe
              ) {
                await supabaseServiceUser
                  .from('email-context')
                  .update({ is_from_me: isFromMe })
                  .eq('user_id', user.id)
                  .eq('email_id', id);
              }

              // レスポンス用の値（更新後はisFromMeを使用）
              const finalIsFromMe =
                existingIsFromMe !== null && existingIsFromMe !== undefined
                  ? existingIsFromMe
                  : isFromMe;

              // 自分が送ったメールの場合はshould_replyとshould_reply_contentsをnullにする
              const existingMetadata = {
                other_name: data[0].other_name,
                other_relationship: data[0].other_relationship,
                opening: data[0].opening,
                closing: data[0].closing,
                summary: data[0].summary,
                should_reply: finalIsFromMe ? null : data[0].should_reply,
                should_reply_contents: finalIsFromMe
                  ? null
                  : data[0].should_reply_contents
                    ? JSON.parse(data[0].should_reply_contents)
                    : null,
              };

              return {
                id,
                subject,
                sender: from,
                recipient: to,
                date,
                body,
                is_from_me: finalIsFromMe,
                metadata: existingMetadata,
              };
            }

            try {
              const metadata = await pickEmailMetadata(c.env, body);

              // 自分が送ったメールの場合はshould_replyとshould_reply_contentsをnullにする
              const finalMetadata = isFromMe
                ? {
                    ...metadata,
                    should_reply: null,
                    should_reply_contents: null,
                  }
                : metadata;

              const { data: result, error } = await supabaseServiceUser
                .from('email-context')
                .insert({
                  user_id: user.id,
                  other_address: from,
                  other_name: finalMetadata.other_name,
                  other_relationship: finalMetadata.relationship,
                  my_name: '',
                  opening: finalMetadata.opening,
                  closing: finalMetadata.closing,
                  summary: finalMetadata.summary,
                  should_reply: finalMetadata.should_reply,
                  should_reply_contents: finalMetadata.should_reply_contents
                    ? JSON.stringify(finalMetadata.should_reply_contents)
                    : null,
                  email_id: id,
                  body: body,
                  is_from_me: isFromMe,
                });

              if (error) {
                console.error(`メールID ${id} のメタデータ保存エラー:`, error);
                // メタデータの保存に失敗してもメールデータは返す
              }

              return {
                id,
                subject,
                sender: from,
                recipient: to,
                date,
                body,
                is_from_me: isFromMe,
                metadata: finalMetadata,
              };
            } catch (metadataError: any) {
              console.error(
                `メールID ${id} のメタデータ生成エラー:`,
                metadataError
              );
              // メタデータ生成に失敗してもメールデータは返す（メタデータなし）
              return {
                id,
                subject,
                sender: from,
                recipient: to,
                date,
                body,
                is_from_me: isFromMe,
                metadata: null,
              };
            }
          } catch (processingError: any) {
            console.error(
              `メールID ${response.data.id} の処理中にエラーが発生しました:`,
              processingError
            );
            return null; // 処理に失敗したメールはnullを返す
          }
        }
      );

      const emailResults = await Promise.all(emailProcessingPromises);
      // nullを除外して有効なメールのみを返す
      const emails = emailResults.filter(
        (email): email is NonNullable<typeof email> => email !== null
      );

      return c.json({ emails }, 200);
    } catch (gmailError: any) {
      console.error('Gmail APIエラー:', gmailError);
      return c.json(
        {
          error: 'Gmail API Error',
          message: 'Gmail APIの呼び出しに失敗しました',
          details: gmailError.message || 'Unknown error',
          code: gmailError.code,
        },
        500
      );
    }
  } catch (error: any) {
    console.error('予期しないエラー:', error);
    return c.json(
      {
        error: 'Internal Server Error',
        message: 'メール取得処理中にエラーが発生しました',
        details: error.message || 'Unknown error',
      },
      500
    );
  }
});

export default userGoogleRouter;
