import { Agent } from 'agents';
import { structuredChatCompletion } from '../utils/post-llm';
import {
  sendDiscordWebhook,
  createFeedbackEmbed,
  DiscordWebhookError,
} from '../utils/discord';
import type { ChatMessage } from '../utils/post-llm';

export interface Env {
  OPENAI_API_KEY: string;
  OPENAI_API_BASE?: string;
  OPENAI_MODEL?: string;
  DISCORD_WEBHOOK_URL?: string;
}

export type SupportPayload = {
  name?: string;
  email?: string;
  subject?: string;
  message?: string;
  messages?: SupportConversationMessage[];
  ticketId?: string;
  discordThreadId?: string;
  url?: string;
  userAgent?: string;
  action?: 'channelio-switch';
  mode?: 'feedback' | 'support';
  language?: string;
  uiLanguage?: string;
  inputLanguage?: string;
};

export type SupportToolType = 'feedback' | 'inquiry' | 'none';

export type SupportToolCall = {
  type: SupportToolType;
  message?: string;
  reason?: string;
};

export type SupportConversationMessage = {
  role: 'user' | 'assistant' | 'system';
  content: string;
};

export type SupportSuggestionDraft = {
  label: string;
  value: string;
};

export type SupportSuggestion = SupportSuggestionDraft & {
  id: string;
};

export type SupportLLMResponse = {
  reply: string;
  tool: SupportToolCall;
  suggestions?: SupportSuggestionDraft[];
};

export type SupportResponse = {
  ticketId: string;
  status: 'ok' | 'fallback';
  receivedAt: string;
  tool?: {
    type: Exclude<SupportToolType, 'none'>;
    handled: boolean;
    error?: string;
    message?: string;
  };
  feedback?: {
    sentToDiscord: boolean;
    discordError?: string;
    threadId?: string;
  };
  message: string;
  userMessage: string;
  suggestions?: SupportSuggestion[];
};

const normalizeLanguage = (lang?: string): 'ja' | 'en' =>
  lang?.startsWith('en') ? 'en' : 'ja';

export class SupportAgent extends Agent<Env> {
  /**
   * LLMでサポート返信を生成し、必要ならツール呼び出しを提案
   */
  private async generateSupportReply(
    conversation: SupportConversationMessage[],
    mode: SupportPayload['mode'],
    language: 'ja' | 'en' = 'ja'
  ): Promise<SupportLLMResponse> {
    const isEnglish = language === 'en';

    const modeHint = isEnglish
      ? mode === 'feedback'
        ? 'You are currently in feedback mode. Please handle requests and feedback.'
        : mode === 'support'
          ? 'You are currently in support mode. Please handle inquiries and usage questions.'
          : 'The current mode is unspecified.'
      : mode === 'feedback'
        ? '現在はフィードバックモードです。要望や感想の受け付けを想定してください。'
        : mode === 'support'
          ? '現在はサポートモードです。困りごとや使い方の相談を想定してください。'
          : '現在のモードは未指定です。';

    const systemPrompt = isEnglish
      ? `You are an AI support agent for Email Formatter (an email proofreading application). Interact with users and call tools as needed.

${modeHint}

【Conversation Guidelines】
- Reply briefly and politely in English. Ask at most one clarifying question if needed.
- For bug reports, include one moderate clarifying question to understand the situation, and treat it as feedback.
- Provide concise guidance for questions you can answer immediately.
- For single words or extremely short inputs, assume they might be related to Email Formatter and ask one additional question about the specific situation or purpose.
- Only when it is clearly unrelated to Email Formatter, do not respond to unrelated topics. Inform that this is a support-only channel and encourage them to submit related inquiries or feedback.
- Do not say things like "I will contact you later" or "I will check and reply." If a reply is needed, use the inquiry tool.

【Tool Calls】
- feedback: When opinions, requests, bug reports, or improvement suggestions are included (bugs are treated as feedback).
- inquiry: For usage questions or troubleshooting that require human support (excluding bug reports).
- none: When it doesn't fit either category, when it's still difficult to judge, or when the category is clear but there's no content.
- tool.message is a summary (1-2 sentences) to pass to the tool. Leave empty for none.`
      : `あなたはEmail Formatter（メール校正アプリケーション）のサポート担当のAIです。ユーザーと対話し、必要に応じてツールを呼び出します。

${modeHint}

【会話方針】
- 返信は日本語で短く丁寧に。必要なら確認質問は1つまで。
- 不具合報告は状況把握のために適度な確認質問を1つ添え、feedback扱いにする。
- その場で答えられる内容は簡潔に案内する。
- 単語単体や極端に短い入力はEmail Formatterに関係がある可能性を残し、具体的な状況や目的を尋ねる追加質問を1つ返す。
- 完全に無関係と明確に判断できる場合のみ、Email Formatterと関係のない話題には回答せず、サポート専用である旨を伝え、関連するお問い合わせやご意見の記入を促す。
- 「後日改めて連絡します」「確認して返信します」など、あとで返信する旨は伝えない。返信が必要な場合は問い合わせ（inquiry）ツールを使用する。

【ツール呼び出し】
- feedback: 意見・要望・不具合報告・改善提案が含まれる場合（不具合はfeedback扱い）。
- inquiry: 使い方の質問やトラブル相談で、人のサポートが必要だと判断した場合（不具合報告は除く）。
- none: どちらにも当てはまらない場合や、まだ判断が難しい場合、どちらかは分かっても内容がない場合。
- tool.messageはツールに渡す要約（1〜2文）。noneの場合は空でよい。`;

    const suggestionInstruction = isEnglish
      ? `\n\n【Reply Suggestions (suggestions)】\n- suggestions are 2-4 short options (10-18 characters for label) that users can easily select next.\n- label is a short display text, value is a polite sentence to send.\n- Leave empty array if suggestions are not needed.`
      : `\n\n【返信候補（suggestions）】\n- suggestionsはユーザーが次に選びやすい短い候補を2〜4件。\n- labelは短い表示（10〜18文字程度）、valueは送信する丁寧な一文。\n- 候補が不要な場合は空配列でもよい。`;

    const messages: ChatMessage[] = [
      { role: 'system', content: systemPrompt },
      { role: 'system', content: suggestionInstruction },
      ...conversation.map(message => ({
        role: message.role,
        content: message.content,
      })),
    ];

    const schema = {
      name: 'support_reply',
      description: isEnglish
        ? 'Support reply and tool call proposal'
        : 'サポート返信とツール呼び出しの提案',
      schema: {
        type: 'object',
        properties: {
          reply: {
            type: 'string',
            description: 'ユーザーへの返信',
          },
          tool: {
            type: 'object',
            properties: {
              type: {
                type: 'string',
                enum: ['feedback', 'inquiry', 'none'],
                description: '呼び出すツール',
              },
              message: {
                type: 'string',
                description: 'ツールに渡す要約',
              },
              reason: {
                type: 'string',
                description: 'ツール呼び出し理由',
              },
            },
            required: ['type'],
          },
          suggestions: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                label: {
                  type: 'string',
                  description: '表示する短い候補',
                },
                value: {
                  type: 'string',
                  description: '送信する文',
                },
              },
              required: ['label', 'value'],
            },
          },
        },
        required: ['reply', 'tool', 'suggestions'],
      },
    };

    try {
      const result = await structuredChatCompletion<SupportLLMResponse>(
        this.env,
        messages,
        schema,
        undefined,
        { temperature: 0.3, max_tokens: 500 }
      );

      console.log('Support reply result:', result);
      return result;
    } catch (error) {
      console.error('Support reply generation failed:', error);
      throw error;
    }
  }

  /**
   * フィードバックをDiscordに送信
   */
  private async sendFeedbackToDiscord(
    ticketId: string,
    message: string,
    email?: string,
    threadId?: string,
    directUserMessage?: string,
    assistantMessage?: string,
    url?: string,
    userAgent?: string
  ): Promise<{ success: boolean; error?: string; threadId?: string }> {
    const webhookUrl = this.env.DISCORD_WEBHOOK_URL;

    if (!webhookUrl) {
      console.warn(
        'Discord webhook URL not configured, skipping Discord notification'
      );
      return { success: false, error: 'Webhook URL not configured' };
    }

    try {
      const embed = createFeedbackEmbed(
        ticketId,
        message,
        email,
        url,
        userAgent
      );

      let resolvedThreadId = threadId;
      if (!resolvedThreadId) {
        const threadName =
          message.split('\n')[0]?.trim().slice(0, 100) || `ticket-${ticketId}`;
        const result = await sendDiscordWebhook(webhookUrl, {
          embeds: [embed],
          thread_name: threadName,
        });
        resolvedThreadId = result.threadId;
      }

      if (resolvedThreadId) {
        const followups = [
          directUserMessage
            ? `ユーザー: ${directUserMessage.trim()}`
            : undefined,
          assistantMessage ? `AI: ${assistantMessage.trim()}` : undefined,
        ].filter(Boolean) as string[];

        for (const content of followups) {
          await sendDiscordWebhook(webhookUrl, {
            content,
            thread_id: resolvedThreadId,
          });
        }
      }

      return { success: true, threadId: resolvedThreadId };
    } catch (error) {
      console.error('Failed to send Discord webhook:', error);
      const errorMessage =
        error instanceof DiscordWebhookError
          ? error.message
          : 'Unknown Discord error';
      return { success: false, error: errorMessage };
    }
  }

  /**
   * Channel.ioに案内した旨をDiscordスレッドへ通知
   */
  private async sendChannelIOSwitchNoticeToDiscord(
    ticketId: string,
    threadId: string
  ): Promise<{ success: boolean; error?: string }> {
    const webhookUrl = this.env.DISCORD_WEBHOOK_URL;

    if (!webhookUrl) {
      console.warn(
        'Discord webhook URL not configured, skipping Channel.io switch notice'
      );
      return { success: false, error: 'Webhook URL not configured' };
    }

    try {
      await sendDiscordWebhook(webhookUrl, {
        content: `サポートチャット（Channel.io）へ案内しました。チケットID: ${ticketId}`,
        thread_id: threadId,
      });
      return { success: true };
    } catch (error) {
      console.error('Failed to send Channel.io switch notice:', error);
      const errorMessage =
        error instanceof DiscordWebhookError
          ? error.message
          : 'Unknown Discord error';
      return { success: false, error: errorMessage };
    }
  }

  /**
   * Channel.ioに渡すユーザー視点の要約を生成
   */
  private async generateInquirySummary(
    conversation: SupportConversationMessage[],
    language: 'ja' | 'en' = 'ja'
  ): Promise<string> {
    const isEnglish = language === 'en';
    const systemPrompt = isEnglish
      ? `You are the user. Write a brief summary to send to support.

Requirements:
- Use first-person perspective
- Keep it short (1-2 sentences)
- Summarize only facts; avoid questions
- No unnecessary prefaces or apologies`
      : `あなたはユーザー本人としてサポートに送る要約を作ります。

要件:
- 一人称で、ユーザー視点の文面にする
- 1〜2文程度の短い要約
- 事実のみをまとめ、質問形式は避ける
- 余計な前置きや謝罪は不要`;

    const messages: ChatMessage[] = [
      { role: 'system', content: systemPrompt },
      ...conversation.map(message => ({
        role: message.role,
        content: message.content,
      })),
    ];

    try {
      const result = await structuredChatCompletion<{ summary: string }>(
        this.env,
        messages,
        {
          name: 'support_inquiry_summary',
          description: 'ユーザー視点の要約',
          schema: {
            type: 'object',
            properties: {
              summary: {
                type: 'string',
                description: 'ユーザー視点の要約文',
              },
            },
            required: ['summary'],
          },
        },
        undefined,
        { temperature: 0.2, max_tokens: 200 }
      );

      return result.summary?.trim() || '';
    } catch (error) {
      console.error('Failed to generate inquiry summary:', error);
      return '';
    }
  }

  async onRequest(request: Request): Promise<Response> {
    if (request.method !== 'POST') {
      return Response.json(
        { error: 'Method Not Allowed' },
        {
          status: 405,
          headers: { Allow: 'POST' },
        }
      );
    }

    const contentType = request.headers.get('content-type') ?? '';
    let payload: SupportPayload = {};

    if (contentType.includes('application/json')) {
      try {
        payload = await request.json();
      } catch {
        return Response.json({ error: 'Invalid JSON body' }, { status: 400 });
      }
    } else {
      const message = (await request.text()).trim();
      if (message) {
        payload = { message };
      }
    }

    if (payload.action === 'channelio-switch') {
      const threadId = payload.discordThreadId?.trim();
      if (!threadId) {
        return Response.json(
          { error: 'discordThreadId is required' },
          { status: 400 }
        );
      }
      const ticketId = payload.ticketId?.trim() || crypto.randomUUID();
      const noticeResult = await this.sendChannelIOSwitchNoticeToDiscord(
        ticketId,
        threadId
      );
      return Response.json({
        status: noticeResult.success ? 'ok' : 'error',
        ticketId,
        noticeSent: noticeResult.success,
        error: noticeResult.error ?? null,
      });
    }

    const rawMessages = Array.isArray(payload.messages) ? payload.messages : [];
    const conversation: SupportConversationMessage[] = rawMessages
      .filter(
        item =>
          item &&
          typeof item.content === 'string' &&
          (item.role === 'user' ||
            item.role === 'assistant' ||
            item.role === 'system')
      )
      .map(item => ({
        role: item.role,
        content: item.content.trim(),
      }))
      .filter(item => item.content.length > 0);

    const directMessage = payload.message?.trim();
    if (directMessage) {
      const lastMessage = conversation[conversation.length - 1];
      if (!lastMessage || lastMessage.content !== directMessage) {
        conversation.push({ role: 'user', content: directMessage });
      }
    }

    if (conversation.length === 0) {
      return Response.json({ error: 'message is required' }, { status: 400 });
    }

    const lastUserMessage = [...conversation]
      .reverse()
      .find(item => item.role === 'user');
    if (!lastUserMessage) {
      return Response.json(
        { error: 'user message is required' },
        { status: 400 }
      );
    }
    const ticketId = payload.ticketId?.trim() || crypto.randomUUID();
    const receivedAt = new Date().toISOString();
    const resolvedLanguage = normalizeLanguage(
      payload.language || payload.inputLanguage || payload.uiLanguage
    );

    // LLMで返信とツール判断
    let supportReply: SupportLLMResponse;
    let status: 'ok' | 'fallback' = 'ok';

    try {
      supportReply = await this.generateSupportReply(
        conversation,
        payload.mode,
        resolvedLanguage
      );
    } catch (error) {
      console.error('Failed to generate support reply, using fallback:', error);
      const isEnglish = resolvedLanguage === 'en';
      supportReply = {
        reply: isEnglish
          ? 'An error occurred and we could not process your message. Please try again later.'
          : '問題が発生したため、メッセージを処理できませんでした。後ほど再度お試しください。',
        tool: { type: 'none' },
        suggestions: [],
      };
      status = 'fallback';
    }

    // レスポンスの基本構造
    const response: SupportResponse = {
      ticketId,
      status,
      receivedAt,
      message: supportReply.reply,
      userMessage: lastUserMessage.content,
    };

    const rawToolType = supportReply.tool?.type ?? 'none';
    const toolType: SupportToolType =
      rawToolType === 'feedback' ||
      rawToolType === 'inquiry' ||
      rawToolType === 'none'
        ? rawToolType
        : 'none';

    // フィードバックの場合、Discordに送信
    if (toolType === 'feedback') {
      const toolMessage =
        supportReply.tool?.message?.trim() || lastUserMessage.content;
      const discordResult = await this.sendFeedbackToDiscord(
        ticketId,
        toolMessage,
        payload.email,
        payload.discordThreadId,
        lastUserMessage.content,
        supportReply.reply,
        payload.url,
        payload.userAgent
      );

      response.feedback = {
        sentToDiscord: discordResult.success,
        discordError: discordResult.error,
        threadId: discordResult.threadId,
      };
      response.tool = {
        type: 'feedback',
        handled: discordResult.success,
        message: toolMessage,
        ...(discordResult.error ? { error: discordResult.error } : {}),
      };

      const isEnglish = resolvedLanguage === 'en';
      response.message =
        supportReply.reply ||
        (discordResult.success
          ? isEnglish
            ? 'Thank you for your feedback. We have shared it with the team.'
            : 'フィードバックありがとうございます。運営チームに共有しました。'
          : isEnglish
            ? 'We have received your feedback.'
            : 'フィードバックを受け付けました。');
    } else if (toolType === 'inquiry') {
      const isEnglish = resolvedLanguage === 'en';
      response.message = isEnglish
        ? 'We will connect you to support. Please open the chat and enter your inquiry.'
        : 'サポート窓口へおつなぎします。チャットを開いてご相談内容をご記入ください。';
      const summary =
        (await this.generateInquirySummary(conversation, resolvedLanguage)) ||
        supportReply.tool?.message?.trim() ||
        lastUserMessage.content;
      const toolMessage = summary.trim();
      response.tool = {
        type: 'inquiry',
        handled: true,
        message: toolMessage,
      };

      const threadId = payload.discordThreadId?.trim();
      if (threadId) {
        await this.sendChannelIOSwitchNoticeToDiscord(ticketId, threadId);
      }
    }

    if (toolType !== 'inquiry') {
      const suggestions = Array.isArray(supportReply.suggestions)
        ? supportReply.suggestions
            .map(option => ({
              label: option.label?.trim(),
              value: option.value?.trim(),
            }))
            .filter(
              (option): option is SupportSuggestionDraft =>
                Boolean(option.label) && Boolean(option.value)
            )
            .slice(0, 4)
            .map((option, index) => ({
              ...option,
              id: `${ticketId}-${index + 1}`,
            }))
        : [];

      if (suggestions.length > 0) {
        response.suggestions = suggestions;
      }
    }

    return Response.json(response);
  }
}
