/**
 * Discord Webhook Utility
 * フィードバックメッセージをDiscordに送信
 */

export interface DiscordWebhookPayload {
  content?: string;
  embeds?: DiscordEmbed[];
  thread_name?: string;
  thread_id?: string;
}

export interface DiscordEmbed {
  title?: string;
  description?: string;
  color?: number;
  fields?: DiscordEmbedField[];
  timestamp?: string;
  footer?: {
    text: string;
  };
}

export interface DiscordEmbedField {
  name: string;
  value: string;
  inline?: boolean;
}

export class DiscordWebhookError extends Error {
  constructor(
    message: string,
    public status?: number,
    public response?: string
  ) {
    super(message);
    this.name = 'DiscordWebhookError';
  }
}

/**
 * Discord Webhookにメッセージを送信
 */
export async function sendDiscordWebhook(
  webhookUrl: string,
  payload: DiscordWebhookPayload
): Promise<{ threadId?: string }> {
  if (!webhookUrl) {
    throw new DiscordWebhookError('Discord webhook URL is not configured');
  }

  try {
    console.log('Sending Discord webhook:', {
      hasContent: !!payload.content,
      embedCount: payload.embeds?.length ?? 0,
      hasThreadName: !!payload.thread_name,
      hasThreadId: !!payload.thread_id,
    });

    const shouldWait = Boolean(payload.thread_name || payload.thread_id);
    const requestUrl = new URL(webhookUrl);
    if (payload.thread_id) {
      requestUrl.searchParams.set('thread_id', payload.thread_id);
    }
    if (shouldWait) {
      requestUrl.searchParams.set('wait', 'true');
    }

    const { thread_id: _threadId, ...bodyPayload } = payload;

    const response = await fetch(requestUrl.toString(), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(bodyPayload),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new DiscordWebhookError(
        `Discord webhook failed: ${response.status} ${response.statusText}`,
        response.status,
        errorText
      );
    }

    console.log('Discord webhook sent successfully');
    if (shouldWait) {
      const data = (await response.json()) as { channel_id?: string };
      return { threadId: data.channel_id };
    }
    return {};
  } catch (error) {
    if (error instanceof DiscordWebhookError) {
      throw error;
    }
    console.error('Discord webhook error:', error);
    throw new DiscordWebhookError(
      error instanceof Error ? error.message : 'Unknown error occurred'
    );
  }
}

/**
 * フィードバック用のDiscord Embedを作成
 */
export function createFeedbackEmbed(
  ticketId: string,
  message: string,
  email?: string,
  url?: string,
  userAgent?: string,
  classification?: {
    confidence: number;
    reason?: string;
  }
): DiscordEmbed {
  const fields: DiscordEmbedField[] = [
    {
      name: 'チケットID',
      value: ticketId,
      inline: true,
    },
  ];

  if (email) {
    fields.push({
      name: 'メールアドレス',
      value: email,
      inline: true,
    });
  }

  if (url) {
    fields.push({
      name: 'URL',
      value: url,
      inline: false,
    });
  }

  if (userAgent) {
    // User AgentからブラウザとOS情報を抽出
    const browserMatch = userAgent.match(
      /(Chrome|Firefox|Safari|Edge|Opera)\/[\d.]+/
    );
    const osMatch = userAgent.match(
      /(Windows NT [\d.]+|Mac OS X [\d._]+|Linux|Android [\d.]+|iOS [\d._]+)/
    );

    const browser = browserMatch ? browserMatch[0] : 'Unknown';
    const os = osMatch ? osMatch[0].replace(/_/g, '.') : 'Unknown';

    fields.push({
      name: 'ブラウザ',
      value: browser,
      inline: true,
    });

    fields.push({
      name: 'OS',
      value: os,
      inline: true,
    });
  }

  if (classification) {
    fields.push({
      name: '信頼度',
      value: `${(classification.confidence * 100).toFixed(1)}%`,
      inline: true,
    });

    if (classification.reason) {
      fields.push({
        name: '分類理由',
        value: classification.reason,
        inline: false,
      });
    }
  }

  return {
    title: '📝 新しいフィードバック',
    description: message,
    color: 0x5865f2, // Discord Blurple
    fields,
    timestamp: new Date().toISOString(),
    footer: {
      text: 'Email Formatter Support System',
    },
  };
}
