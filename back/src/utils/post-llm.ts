/**
 * OpenAI API Client for Cloudflare Workers
 * Supports OpenAI chat completion with proper error handling
 */

import { z } from 'zod';

// Default API Base URL
const DEFAULT_OPENAI_API_BASE = 'https://api.openai.com/v1';

type OpenAIEnv = {
  OPENAI_API_KEY?: string;
  OPENAI_API_BASE?: string;
  OPENAI_MODEL?: string;
};

// Type declarations for Cloudflare Workers globals
declare const fetch: typeof globalThis.fetch;

// Environment variables schema
const envSchema = z.object({
  OPENAI_API_KEY: z.string().min(1, 'OpenAI API key is required'),
  OPENAI_API_BASE: z.string().optional(),
  OPENAI_MODEL: z.string().optional(),
});

// Chat Completion Request Types
export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface ChatCompletionRequest {
  model: string;
  max_tokens: number;
  messages: ChatMessage[];
  temperature?: number;
  top_p?: number;
  stop?: string[];
  stream?: boolean;
  response_format?: {
    type: 'json_object';
  };
}

// OpenAI Chat Completion Response Types
export interface ChatCompletionMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface ChatCompletionChoice {
  index: number;
  message: ChatCompletionMessage;
  finish_reason: 'stop' | 'length' | 'content_filter' | null;
}

export interface ChatCompletionUsage {
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
}

export interface ChatCompletionResponse {
  id: string;
  object: 'chat.completion';
  created: number;
  model: string;
  choices: ChatCompletionChoice[];
  usage: ChatCompletionUsage;
}

// Error Types
export class OpenAIError extends Error {
  constructor(
    message: string,
    public status?: number,
    public code?: string,
    public type?: string
  ) {
    super(message);
    this.name = 'OpenAIError';
  }
}

export class OpenAIRateLimitError extends OpenAIError {
  constructor(
    message: string,
    public retryAfter?: number
  ) {
    super(message, 429, 'rate_limit_error', 'rate_limit_error');
    this.name = 'OpenAIRateLimitError';
  }
}

export class OpenAIAuthenticationError extends OpenAIError {
  constructor(message: string) {
    super(message, 401, 'authentication_error', 'authentication_error');
    this.name = 'OpenAIAuthenticationError';
  }
}

export class OpenAIPermissionError extends OpenAIError {
  constructor(message: string) {
    super(message, 403, 'permission_error', 'permission_error');
    this.name = 'OpenAIPermissionError';
  }
}

// OpenAI Client Class
export class OpenAIClient {
  private apiKey: string;
  private apiBase: string;

  constructor(apiKey: string, apiBase?: string) {
    this.apiKey = apiKey;
    this.apiBase = apiBase || DEFAULT_OPENAI_API_BASE;
  }

  /**
   * Create headers for OpenAI API requests
   */
  private createHeaders(): Record<string, string> {
    return {
      Authorization: `Bearer ${this.apiKey}`,
      'Content-Type': 'application/json',
    };
  }

  /**
   * Handle API errors and convert to appropriate error types
   */
  private async handleApiError(response: Response): Promise<never> {
    let errorData: {
      error?: { message?: string; code?: string; type?: string };
    } = {};

    try {
      errorData = (await response.json()) as {
        error?: { message?: string; code?: string; type?: string };
      };
    } catch {
      errorData = { error: { message: 'Unknown API error occurred' } };
    }

    const errorMessage =
      errorData.error?.message ||
      `API request failed with status ${response.status}`;

    switch (response.status) {
      case 400:
        throw new OpenAIError(
          errorMessage,
          400,
          errorData.error?.code || 'invalid_request_error',
          'invalid_request_error'
        );
      case 401:
        throw new OpenAIAuthenticationError(errorMessage);
      case 403:
        throw new OpenAIPermissionError(errorMessage);
      case 429: {
        const retryAfter = response.headers.get('Retry-After');
        throw new OpenAIRateLimitError(
          errorMessage,
          retryAfter ? parseInt(retryAfter) : undefined
        );
      }
      case 500:
      case 503:
        throw new OpenAIError(
          errorMessage,
          response.status,
          'api_error',
          'api_error'
        );
      default:
        throw new OpenAIError(
          errorMessage,
          response.status,
          errorData.error?.code,
          errorData.error?.type
        );
    }
  }

  /**
   * Create a chat completion using OpenAI API
   */
  async createChatCompletion(
    request: ChatCompletionRequest
  ): Promise<ChatCompletionResponse> {
    try {
      console.log('Creating OpenAI chat completion request:', {
        model: request.model,
        messageCount: request.messages.length,
        maxTokens: request.max_tokens,
      });

      const openaiRequest = {
        model: request.model,
        messages: request.messages,
        max_tokens: request.max_tokens,
        ...(request.temperature !== undefined && {
          temperature: request.temperature,
        }),
        ...(request.top_p !== undefined && { top_p: request.top_p }),
        ...(request.stop && { stop: request.stop }),
        ...(request.stream !== undefined && { stream: request.stream }),
      };

      const response = await fetch(`${this.apiBase}/chat/completions`, {
        method: 'POST',
        headers: this.createHeaders(),
        body: JSON.stringify(openaiRequest),
      });

      if (!response.ok) {
        await this.handleApiError(response);
      }

      const data = (await response.json()) as ChatCompletionResponse;

      console.log('OpenAI chat completion successful:', {
        id: data.id,
        model: data.model,
        finishReason: data.choices[0]?.finish_reason,
        usage: data.usage,
      });

      return data;
    } catch (error) {
      console.error('OpenAI chat completion failed:', error);
      throw error;
    }
  }
}

/**
 * Create OpenAI client instance
 * @param env Environment variables (from Cloudflare Workers env)
 */
export function createOpenAIClient(env: OpenAIEnv): OpenAIClient {
  const validatedEnv = envSchema.parse(env);
  return new OpenAIClient(
    validatedEnv.OPENAI_API_KEY,
    validatedEnv.OPENAI_API_BASE
  );
}

/**
 * Helper function to create a simple chat completion
 */
export async function simpleChatCompletion(
  env: OpenAIEnv,
  messages: ChatMessage[],
  model?: string,
  options?: Partial<ChatCompletionRequest>
): Promise<string> {
  const validatedEnv = envSchema.parse(env);
  const client = createOpenAIClient(env);

  // モデルの優先順位: 引数 > 環境変数 > デフォルト
  const selectedModel = model || validatedEnv.OPENAI_MODEL || 'gpt-4o-mini';

  const request: ChatCompletionRequest = {
    model: selectedModel,
    messages,
    max_tokens: 1000,
    temperature: 0.7,
    ...options,
  };

  const response = await client.createChatCompletion(request);
  const content = response.choices[0]?.message?.content;

  if (!content) {
    throw new OpenAIError('No content in response');
  }

  return content;
}

/**
 * Helper function to create a structured JSON completion
 * This function attempts to parse JSON from the LLM's response
 */
export async function structuredChatCompletion<T = unknown>(
  env: OpenAIEnv,
  messages: ChatMessage[],
  schema?: {
    name: string;
    description?: string;
    schema: Record<string, unknown>;
    strict?: boolean;
  },
  model?: string,
  options?: Partial<ChatCompletionRequest>
): Promise<T> {
  const validatedEnv = envSchema.parse(env);
  const client = createOpenAIClient(env);

  // モデルの優先順位: 引数 > 環境変数 > デフォルト
  const selectedModel = model || validatedEnv.OPENAI_MODEL || 'gpt-4o-mini';

  // Add instruction to respond in JSON format
  const enhancedMessages = [...messages];
  const lastMessage = enhancedMessages[enhancedMessages.length - 1];

  if (lastMessage && lastMessage.role === 'user') {
    const jsonInstruction = schema
      ? `\n\n回答は以下のJSONスキーマに従って、有効なJSONフォーマットのみで返してください。余計な説明やMarkdownは不要です。\n${JSON.stringify(schema.schema, null, 2)}`
      : '\n\n回答は有効なJSONフォーマットのみで返してください。余計な説明やMarkdownは不要です。';

    lastMessage.content += jsonInstruction;
  }

  const request: ChatCompletionRequest = {
    model: selectedModel,
    messages: enhancedMessages,
    max_tokens: 4000,
    temperature: 0.3,
    ...(schema ? { response_format: { type: 'json_object' } } : {}),
    ...options,
  };

  let lastError: unknown;

  for (let attempt = 1; attempt <= 3; attempt += 1) {
    const response = await client.createChatCompletion(request);
    const content = response.choices[0]?.message?.content;

    if (!content) {
      throw new OpenAIError('No content in response');
    }

    try {
      // Try to extract JSON from the response
      const jsonMatch =
        content.match(/```(?:json)?\s*(\{[\s\S]*\})\s*```/) ||
        content.match(/(\{[\s\S]*\})/);

      const jsonString = jsonMatch ? jsonMatch[1] : content.trim();

      if (!jsonString) {
        throw new OpenAIError('No valid JSON found in response');
      }

      return JSON.parse(jsonString) as T;
    } catch (parseError) {
      lastError = parseError;
      console.error(
        `Failed to parse JSON response (attempt ${attempt}):`,
        content
      );
      console.error('Parse error:', parseError);
    }
  }

  throw new OpenAIError(
    `Response is not valid JSON after 3 attempts: ${String(lastError)}`
  );
}
