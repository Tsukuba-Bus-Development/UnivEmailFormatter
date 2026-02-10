import { Hono } from 'hono';
import { structuredChatCompletion } from '../../utils/post-llm';
import {
  SUPPORT_QUICK_REPLIES,
  type SupportChatMode,
  type SupportQuickReplyOption,
} from '../../models/support-options';
import { handleSupportRequest } from './support-handler';
import type { Env as SupportEnv } from '../../agents/support-agent';

const supportRouter = new Hono();

type SupportQuickReplyDraft = {
  label: string;
  value: string;
};

const MAX_GENERATED_OPTIONS = 4;

const generateSupportQuickReplies = async (
  env: Record<string, any>,
  mode: SupportChatMode,
  language: string = 'ja'
): Promise<SupportQuickReplyOption[]> => {
  const isEnglish = language === 'en' || language.startsWith('en');

  const systemPrompt = isEnglish
    ? `You create quick reply options for Email Formatter's support chat.
Create short display labels (label) and sending sentences (value) according to mode=${mode}.

Requirements:
- label is a short phrase of about 10-18 characters
- value is a polite English sentence (include supplements if needed)
- Output 3-4 items (no duplicates)
- Specific content that conveys the user's intent`
    : `あなたはEmail Formatterのサポートチャット用のクイック返信候補を作成します。
mode=${mode}に合わせて、短い表示ラベル（label）と、送信文（value）を作成してください。

要件:
- labelは10〜18文字程度の短い文言
- valueは丁寧な日本語の一文（必要なら補足を含める）
- 3〜4件を出力（重複なし）
- 具体的でユーザーの意図が伝わる内容`;

  const messages = [{ role: 'system' as const, content: systemPrompt }];

  const schema = {
    name: 'support_quick_replies',
    description: 'Support quick reply options',
    schema: {
      type: 'object',
      properties: {
        options: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              label: { type: 'string' },
              value: { type: 'string' },
            },
            required: ['label', 'value'],
          },
        },
      },
      required: ['options'],
    },
  };

  const result = await structuredChatCompletion<{
    options: SupportQuickReplyDraft[];
  }>(env, messages, schema, undefined, { temperature: 0.4, max_tokens: 600 });

  const options = Array.isArray(result.options) ? result.options : [];
  return options
    .map(option => ({
      label: option.label?.trim(),
      value: option.value?.trim(),
    }))
    .filter(
      (option): option is SupportQuickReplyDraft =>
        Boolean(option.label) && Boolean(option.value)
    )
    .slice(0, MAX_GENERATED_OPTIONS)
    .map((option, index) => ({
      id: `llm-${mode}-${index + 1}`,
      label: option.label,
      value: option.value,
      modes: [mode],
    }));
};

supportRouter.get('/options', async c => {
  const modeParam = c.req.query('mode');
  const languageParam = c.req.query('language') || 'ja';
  const mode: SupportChatMode =
    modeParam === 'feedback' || modeParam === 'support' ? modeParam : 'support';
  const baseOptions = SUPPORT_QUICK_REPLIES.filter(option =>
    option.modes.includes(mode)
  );
  let generatedOptions: SupportQuickReplyOption[] = [];

  try {
    generatedOptions = await generateSupportQuickReplies(
      c.env as Record<string, any>,
      mode,
      languageParam
    );
  } catch (error) {
    console.warn('Failed to generate support quick replies:', error);
  }

  const seenLabels = new Set<string>();
  const options = [...baseOptions, ...generatedOptions]
    .filter(option => {
      if (seenLabels.has(option.label)) {
        return false;
      }
      seenLabels.add(option.label);
      return true;
    })
    .map(({ id, label, value }) => ({ id, label, value }));

  return c.json({ options });
});

supportRouter.all('/', async c => {
  const response = await handleSupportRequest(
    c.req.raw,
    c.env as unknown as SupportEnv
  );
  return response ?? c.json({ error: 'Not Found' }, 404);
});

export default supportRouter;
