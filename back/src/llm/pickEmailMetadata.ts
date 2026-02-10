import z from 'zod';
import { simpleChatCompletion } from '../utils/post-llm';
import { pickSummaryPromptJa, pickSummaryUserPromptJa } from './prompt';

const schema = z.object({
  other_name: z.string(),
  other_position: z.string(),
  relationship: z.string(),
  opening: z.string(),
  closing: z.string(),
  summary: z.string(),
  should_reply: z.string().nullable(),
  should_reply_contents: z
    .object({
      points: z.array(z.string()).optional(), // 返信に含めるべき具体的なポイント
      questions_to_answer: z.array(z.string()).optional(), // 回答すべき質問
      actions_to_mention: z.array(z.string()).optional(), // 言及すべきアクションや対応
      tone: z.string().optional(), // 返信のトーン（例: "丁寧", "簡潔", "感謝を込めて"）
    })
    .nullable()
    .optional(),
});

export const pickEmailMetadata = async (env: unknown, emailBody: string) => {
  const systemPrompt = pickSummaryPromptJa;
  const userPrompt = pickSummaryUserPromptJa(emailBody);

  const messages = [
    {
      role: 'system' as const,
      content: systemPrompt,
    },
    {
      role: 'user' as const,
      content: userPrompt,
    },
  ];

  console.log('Email body for metadata extraction:', messages);

  const response = await simpleChatCompletion(
    env as Record<string, unknown>,
    messages,
    'gpt-4o-mini',
    {
      temperature: 0.3,
      max_tokens: 4000,
    }
  );

  console.log('LLM response for email metadata:', response);

  const parsedResponse = JSON.parse(response);

  const result = schema.parse(parsedResponse);

  return result;
};
