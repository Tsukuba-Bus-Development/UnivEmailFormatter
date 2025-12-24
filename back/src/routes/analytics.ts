import { Hono } from 'hono';
import { z } from 'zod';
import {
  simpleChatCompletion,
  OpenAIError,
  OpenAIAuthenticationError,
  OpenAIRateLimitError,
} from '../utils/post-llm';
import * as Diff from 'diff';

const analyticsRouter = new Hono();

// Zod schema for email format request
const EmailFormatRequestSchema = z.object({
  situation: z.enum(
    [
      'teacher',
      'senior',
      'superior',
      'subordinate',
      'customer',
      'senior_colleague',
      'professor',
    ],
    {
      message:
        'situation must be one of: teacher, senior, superior, subordinate, customer, senior_colleague, professor',
    }
  ),
  text: z
    .string()
    .min(1, { message: 'text field is required and must not be empty' }),
  emailContext: z
    .object({
      useEmailHistory: z.boolean(),
      referenceEmails: z.array(
        z.object({
          id: z.string(),
          subject: z.string(),
          body: z.string(),
          sender: z.string(),
          recipient: z.string(),
          date: z.string(),
          category: z.enum([
            'business',
            'formal',
            'casual',
            'academic',
            'unspecified',
          ]),
          tone: z.enum(['polite', 'neutral', 'friendly', 'unspecified']),
        })
      ),
    })
    .optional(),
});

// Type inference from Zod schema
type EmailFormatRequest = z.infer<typeof EmailFormatRequestSchema>;

// Diff information interface
interface DiffInfo {
  type: 'add' | 'delete' | 'modify';
  originalText: string;
  suggestedText: string;
  position: {
    start: number;
    end: number;
  };
  category: 'grammar' | 'politeness' | 'clarity' | 'style';
}

// Extended email format result item interface (backward compatible)
interface EmailFormatResultItem {
  text: string; // 元のテキスト（既存）
  suggest: string; // 校正されたテキスト（既存、差分として使用）
  reason: string; // 校正理由（既存）

  // 新規追加フィールド（オプショナル - 後方互換性を保持）
  confidence?: number; // 校正の信頼度 (0-100)
  changes?: DiffInfo[]; // 詳細な差分情報
  lineNumber?: number; // 行番号
  suggestions?: Array<{
    text: string;
    reason: string;
    confidence: number;
  }>; // 複数の校正候補
}

// Email format response interface
interface EmailFormatResponse {
  result: EmailFormatResultItem[];
}

// Note: emailCorrectionSchema was removed as it was not being used in the implementation
// The schema is now handled directly in the Claude API call logic

// ChatGPT correction result interface
interface ChatGPTCorrectionResult {
  correctedText: string;
  lineCorrections: Array<{
    lineNumber: number;
    original: string;
    corrected: string;
    reason: string;
    confidence: number;
    changeType?: string;
    suggestions?: Array<{
      text: string;
      reason: string;
      confidence: number;
    }>;
  }>;
}

/**
 * Claude APIを使用してメール文章を校正する
 */
async function correctEmailText(
  env: any,
  text: string,
  situation:
    | 'teacher'
    | 'senior'
    | 'superior'
    | 'subordinate'
    | 'customer'
    | 'senior_colleague'
    | 'professor',
  emailContext?: {
    useEmailHistory: boolean;
    referenceEmails: Array<{
      id: string;
      subject: string;
      body: string;
      sender: string;
      recipient: string;
      date: string;
      category: 'business' | 'formal' | 'casual' | 'academic' | 'unspecified';
      tone: 'polite' | 'neutral' | 'friendly' | 'unspecified';
    }>;
  }
): Promise<ChatGPTCorrectionResult> {
  const getContextPrompt = (situation: string) => {
    switch (situation) {
      case 'professor':
        return `教授への敬語メールとして以下の観点で校正してください：
- 最高レベルの敬語表現（尊敬語・謙譲語・丁寧語の正しい使用）
- 学術的な場面に適した形式的適切性
- 文章の明確性と読みやすさ
- 適切な語調と表現の選択`;
      case 'superior':
        return `上司への敬語メールとして以下の観点で校正してください：
- 適切な敬語表現（尊敬語・謙譲語・丁寧語の正しい使用）
- ビジネスメールとしての形式的適切性
- 文章の明確性と読みやすさ
- 適切な語調と表現の選択`;
      case 'customer':
        return `取引先・顧客への敬語メールとして以下の観点で校正してください：
- 最高レベルの敬語表現（尊敬語・謙譲語・丁寧語の正しい使用）
- ビジネスメールとしての形式的適切性
- 文章の明確性と読みやすさ
- 適切な語調と表現の選択`;
      case 'senior_colleague':
        return `先輩への丁寧なメールとして以下の観点で校正してください：
- 適度な敬語表現（過度に堅くなりすぎない程度の丁寧さ）
- 親しみやすさを保ちつつ礼儀正しい表現
- 文章の明確性と読みやすさ
- 自然で親近感のある語調`;
      case 'subordinate':
        return `部下へのメールとして以下の観点で校正してください：
- 適切な指示・連絡の表現
- 親しみやすさを保ちつつ指導的な表現
- 文章の明確性と読みやすさ
- 自然で親近感のある語調`;
      case 'senior':
      default:
        return `同期・同僚へのメールとして以下の観点で校正してください：
- 適度な丁寧さ（過度に堅くなりすぎない程度）
- 親しみやすさを保ちつつ礼儀正しい表現
- 文章の明確性と読みやすさ
- 自然で親近感のある語調`;
    }
  };

  const contextPrompt = getContextPrompt(situation);

  // テキストを行に分割して行番号を付与
  const lines = text.split(/\r?\n/).filter(line => line.trim() !== '');
  const linesWithNumbers = lines
    .map((line, index) => `${index + 1}: ${line}`)
    .join('\n');

  // 送信相手ごとの文体特徴を分析する関数
  const analyzeRecipientStyle = (
    referenceEmails: Array<{
      id: string;
      subject: string;
      body: string;
      sender: string;
      recipient: string;
      date: string;
      category: 'business' | 'formal' | 'casual' | 'academic' | 'unspecified';
      tone: 'polite' | 'neutral' | 'friendly' | 'unspecified';
    }>
  ) => {
    if (referenceEmails.length === 0) return null;

    // 頻出する挨拶パターンを抽出
    const greetings = referenceEmails
      .map(email => {
        const lines = email.body.split('\n').filter(line => line.trim());
        return lines[0]?.trim() || '';
      })
      .filter(greeting => greeting.length > 0);

    // 頻出する結びの言葉を抽出
    const closings = referenceEmails
      .map(email => {
        const lines = email.body.split('\n').filter(line => line.trim());
        return lines[lines.length - 1]?.trim() || '';
      })
      .filter(closing => closing.length > 0);

    // 敬語レベルの分析
    const politeExpressions = referenceEmails.map(email => {
      const body = email.body;
      const politeCount = (
        body.match(
          /いたします|ございます|いただけます|お申し付け|ご確認|ご都合/g
        ) || []
      ).length;
      const casualCount = (body.match(/です|ます/g) || []).length;
      return { politeCount, casualCount, totalLength: body.length };
    });

    const totalPoliteExpressions = politeExpressions.reduce(
      (sum, exp) => sum + exp.politeCount,
      0
    );
    const totalCasualExpressions = politeExpressions.reduce(
      (sum, exp) => sum + exp.casualCount,
      0
    );
    const totalLength = politeExpressions.reduce(
      (sum, exp) => sum + exp.totalLength,
      0
    );

    const politenessLevel =
      totalLength > 0 ? (totalPoliteExpressions / totalLength) * 1000 : 0;

    // 最も頻出する挨拶と結びの言葉
    const mostCommonGreeting = greetings.reduce(
      (a, b, i, arr) =>
        arr.filter(v => v === a).length >= arr.filter(v => v === b).length
          ? a
          : b,
      greetings[0] || ''
    );

    const mostCommonClosing = closings.reduce(
      (a, b, i, arr) =>
        arr.filter(v => v === a).length >= arr.filter(v => v === b).length
          ? a
          : b,
      closings[0] || ''
    );

    // 文章構造の特徴
    const avgLineLength =
      referenceEmails.reduce((sum, email) => {
        const lines = email.body.split('\n').filter(line => line.trim());
        return (
          sum +
          lines.reduce((lineSum, line) => lineSum + line.length, 0) /
            lines.length
        );
      }, 0) / referenceEmails.length;

    return {
      recipientCount: referenceEmails.length,
      mostCommonGreeting,
      mostCommonClosing,
      politenessLevel: Math.round(politenessLevel),
      avgLineLength: Math.round(avgLineLength),
      commonExpressions: {
        polite: totalPoliteExpressions,
        casual: totalCasualExpressions,
      },
    };
  };

  // メールコンテキストに基づく追加指示を生成
  const getEmailContextPrompt = (emailContext?: {
    useEmailHistory: boolean;
    referenceEmails: Array<{
      id: string;
      subject: string;
      body: string;
      sender: string;
      recipient: string;
      date: string;
      category: 'business' | 'formal' | 'casual' | 'academic' | 'unspecified';
      tone: 'polite' | 'neutral' | 'friendly' | 'unspecified';
    }>;
  }) => {
    if (
      !emailContext ||
      !emailContext.useEmailHistory ||
      emailContext.referenceEmails.length === 0
    ) {
      return '';
    }

    // 送信相手ごとの文体分析
    const styleAnalysis = analyzeRecipientStyle(emailContext.referenceEmails);

    // 参考メールを全文で含める（最大10件）
    const emailSamples = emailContext.referenceEmails
      .slice(0, 10)
      .map(
        (email, index) =>
          `【参考メール${index + 1}】（${email.category}, ${email.tone}）
件名: ${email.subject}
送信先: ${email.recipient}
内容: ${email.body}
`
      )
      .join('\n');

    let styleGuidance = '';
    if (styleAnalysis) {
      styleGuidance = `

【この送信相手への過去メール分析結果】
- 過去メール件数: ${styleAnalysis.recipientCount}件
- 最も頻出する挨拶: "${styleAnalysis.mostCommonGreeting}"
- 最も頻出する結び: "${styleAnalysis.mostCommonClosing}"
- 敬語レベル: ${styleAnalysis.politenessLevel}/1000 (高いほど丁寧)
- 平均文長: ${styleAnalysis.avgLineLength}文字
- 丁寧語使用頻度: ${styleAnalysis.commonExpressions.polite}回
- です/ます調使用頻度: ${styleAnalysis.commonExpressions.casual}回

【文体の一貫性を保つための具体的な指針】
1. 挨拶は「${styleAnalysis.mostCommonGreeting}」のパターンを使用
2. 結びは「${styleAnalysis.mostCommonClosing}」のパターンを使用
3. 敬語レベルは過去メールと同程度（${styleAnalysis.politenessLevel >= 50 ? '高め' : '標準'}）を維持
4. 文章の長さは平均${styleAnalysis.avgLineLength}文字程度を目安に`;
    }

    return `

【文面の一貫性チェック】
以下は過去のメール履歴です。これらの文体やトーンと一貫性を保つよう校正してください：

${emailSamples}${styleGuidance}

上記のメール履歴を参考に、以下の点も考慮してください：
- 過去メールで使用されている具体的な表現パターンを再現
- 送信相手との関係性に適した敬語レベルを維持
- 文体の統一（です/ます調の使い方など）
- 挨拶や結びの言葉のパターンを統一
- 語彙選択の傾向を踏襲
- 文章の長さや構造の特徴を維持`;
  };

  const emailContextPrompt = getEmailContextPrompt(emailContext);

  const messages = [
    {
      role: 'system' as const,
      content: `あなたは日本語ビジネスメール校正の専門家です。${contextPrompt}${emailContextPrompt}

以下のルールに従って正確に校正してください：

【分析基準】
1. 各行を詳細に分析し、文法、敬語、表現の改善点を特定
2. 変更が不要な行は原文をそのまま保持（no_changeとして分類）
3. 改善理由を具体的かつ分かりやすく説明
4. 各修正箇所に対して複数の候補を提示（2-3個）
5. ${emailContext?.useEmailHistory ? 'メール履歴との文体一貫性を重視' : '一般的な敬語ルールに従う'}
6. **文末表現の多様性を重視**：全文を確認し、連続する文で同じ文末表現（です、ます、である、など）が続かないようにする。前後の文脈を考慮して文末を変化させ、「です」「ます」が連続する場合は、適切な箇所で「です」「ます」以外の表現（例：名詞止め、動詞止めなど）を使用する。ただし、敬語レベルや文体の一貫性は維持すること

【信頼度評価（0-100）】
- 90-100: 明確な文法エラーや不適切な敬語の修正
- 70-89: 表現の自然さや明確性の向上
- 50-69: スタイルの統一や語調の調整
- 30-49: 軽微な表現の改善
- 10-29: 任意的な変更提案

【変更分類】
- grammar: 文法的誤り、助詞の誤用、語順の問題
- politeness: 敬語の適切性、礼儀正しさの向上
- clarity: 文章の明確性、理解しやすさの改善
- style: 語調の統一、表現の洗練
- no_change: 修正不要（原文が適切）

【複数候補の提示】
- 各修正箇所に対して、最も推奨する修正案を1つ目に配置
- 2-3個の代替案を提示（異なるアプローチや語調）
- 各候補に信頼度と理由を付与
- **重要：適切な敬語表現で修正不要の場合は、その部分の修正案は出さないでください**

**重要：必ず以下のJSONフォーマットで回答してください：**
{
  "correctedText": "校正された全文（最も推奨する修正案）",
  "lineCorrections": [
    {
      "lineNumber": 1,
      "original": "元の行のテキスト",
      "corrected": "最も推奨する校正案",
      "reason": "校正理由",
      "confidence": 85,
      "changeType": "politeness",
      "suggestions": [
        {
          "text": "代替案1",
          "reason": "代替案1の理由",
          "confidence": 80
        },
        {
          "text": "代替案2",
          "reason": "代替案2の理由",
          "confidence": 75
        }
      ]
    }
  ]
}

JSONフォーマット以外の回答は一切しないでください。`,
    },
    {
      role: 'user' as const,
      content: `以下のメール文章を校正してください。必ずJSONフォーマットで回答してください：

${linesWithNumbers}`,
    },
  ];

  try {
    console.log('API呼び出し開始:', {
      situation,
      textLength: text.length,
    });

    const response = await simpleChatCompletion(env, messages, 'gpt-4o', {
      temperature: 0.3,
      max_tokens: 4000,
    });

    console.log('API生レスポンス:', response.substring(0, 200) + '...');

    // JSONレスポンスの解析
    let result: ChatGPTCorrectionResult;
    try {
      // Claude APIのレスポンスからJSONを抽出
      const jsonMatch =
        response.match(/```(?:json)?\s*(\{[\s\S]*\})\s*```/) ||
        response.match(/(\{[\s\S]*\})/);

      const jsonString = jsonMatch ? jsonMatch[1] : response.trim();

      if (!jsonString) {
        throw new Error('No valid JSON found in response');
      }

      result = JSON.parse(jsonString);

      // 必要なフィールドの検証
      if (!result.correctedText || !Array.isArray(result.lineCorrections)) {
        throw new Error('Invalid response structure');
      }
    } catch (parseError) {
      console.error('JSON解析エラー:', parseError);
      console.error('生レスポンス:', response);

      // フォールバック処理：行単位で基本的な校正結果を生成
      const fallbackCorrections = lines.map((line, index) => ({
        lineNumber: index + 1,
        original: line,
        corrected: line,
        reason:
          'APIのレスポンス解析に失敗したため、元の文章をそのまま表示しています。',
        confidence: 50,
        changeType: 'no_change' as const,
      }));

      result = {
        correctedText: text,
        lineCorrections: fallbackCorrections,
      };
    }

    console.log('API呼び出し成功:', {
      lineCount: result.lineCorrections.length,
    });

    return result;
  } catch (error) {
    console.error('API校正エラー:', error);
    throw error;
  }
}

/**
 * diffライブラリを使用した差分検出クラス
 * 行単位ベース + 単語レベル差分検出をdiffライブラリで実装
 */
class HybridDiffDetector {
  /**
   * diffライブラリを使用したハイブリッド差分検出（行単位ベース + 単語レベル）
   */
  detectLineDifferences(
    original: string,
    corrected: string,
    llmChangeType?: string
  ): DiffInfo[] {
    const differences: DiffInfo[] = [];

    // 文字列が同じ場合は差分なし
    if (original === corrected) {
      return differences;
    }

    // 行内での単語レベル差分を検出
    const wordDifferences = this.detectWordLevelDifferences(
      original,
      corrected,
      llmChangeType
    );

    if (wordDifferences.length > 0) {
      differences.push(...wordDifferences);
    } else {
      // 単語レベルで検出できない場合は行全体を差分として扱う
      differences.push({
        type: 'modify',
        originalText: original,
        suggestedText: corrected,
        position: {
          start: 0,
          end: original.length,
        },
        category:
          this.getCategoryFromLLM(llmChangeType) ||
          this.categorizeChange(original, corrected),
      });
    }

    return differences;
  }

  /**
   * diffライブラリを使用した単語レベルでの差分検出
   */
  private detectWordLevelDifferences(
    original: string,
    corrected: string,
    llmChangeType?: string
  ): DiffInfo[] {
    const differences: DiffInfo[] = [];

    // 日本語対応のトークン化
    const originalTokens = this.tokenizeForJapanese(original);
    const correctedTokens = this.tokenizeForJapanese(corrected);

    // diffライブラリを使用して配列の差分を検出
    const diffResult = Diff.diffArrays(originalTokens, correctedTokens);

    let position = 0;

    for (const change of diffResult) {
      const value = change.value || [];

      if (change.added) {
        // 追加されたトークン
        const addedText = value.join('');
        differences.push({
          type: 'add',
          originalText: '',
          suggestedText: addedText,
          position: {
            start: position,
            end: position,
          },
          category:
            this.getCategoryFromLLM(llmChangeType) ||
            this.categorizeChange('', addedText),
        });
      } else if (change.removed) {
        // 削除されたトークン
        const removedText = value.join('');
        differences.push({
          type: 'delete',
          originalText: removedText,
          suggestedText: '',
          position: {
            start: position,
            end: position + removedText.length,
          },
          category:
            this.getCategoryFromLLM(llmChangeType) ||
            this.categorizeChange(removedText, ''),
        });
        position += removedText.length;
      } else {
        // 共通部分
        const commonText = value.join('');
        position += commonText.length;
      }
    }

    // より詳細な文字レベル差分も検出
    if (
      differences.length === 0 ||
      this.shouldDetectCharacterLevel(original, corrected)
    ) {
      const charDifferences = this.detectCharacterLevelDifferences(
        original,
        corrected,
        llmChangeType
      );
      differences.push(...charDifferences);
    }

    return differences;
  }

  /**
   * 文字レベルでの詳細な差分検出
   */
  private detectCharacterLevelDifferences(
    original: string,
    corrected: string,
    llmChangeType?: string
  ): DiffInfo[] {
    const differences: DiffInfo[] = [];

    // diffライブラリを使用して文字レベルの差分を検出
    const diffResult = Diff.diffChars(original, corrected);

    let position = 0;

    for (const change of diffResult) {
      const value = change.value || '';

      if (change.added) {
        // 追加された文字
        differences.push({
          type: 'add',
          originalText: '',
          suggestedText: value,
          position: {
            start: position,
            end: position,
          },
          category:
            this.getCategoryFromLLM(llmChangeType) ||
            this.categorizeChange('', value),
        });
      } else if (change.removed) {
        // 削除された文字
        differences.push({
          type: 'delete',
          originalText: value,
          suggestedText: '',
          position: {
            start: position,
            end: position + value.length,
          },
          category:
            this.getCategoryFromLLM(llmChangeType) ||
            this.categorizeChange(value, ''),
        });
        position += value.length;
      } else {
        // 共通部分
        position += value.length;
      }
    }

    return differences;
  }

  /**
   * 文字レベル差分検出が必要かどうかを判定
   */
  private shouldDetectCharacterLevel(
    original: string,
    corrected: string
  ): boolean {
    // 日本語テキストで微細な変更がある場合は文字レベル検出を行う
    const lengthDifference = Math.abs(original.length - corrected.length);
    const similarity = this.calculateSimilarity(original, corrected);

    // 文字数の差が小さく、類似度が高い場合は文字レベル検出を行う
    return lengthDifference <= 5 && similarity > 0.8;
  }

  /**
   * テキストの類似度を計算
   */
  private calculateSimilarity(str1: string, str2: string): number {
    const maxLength = Math.max(str1.length, str2.length);
    if (maxLength === 0) return 1.0;

    const diffResult = Diff.diffChars(str1, str2);
    let commonLength = 0;

    for (const change of diffResult) {
      if (!change.added && !change.removed) {
        commonLength += (change.value || '').length;
      }
    }

    return commonLength / maxLength;
  }

  /**
   * 日本語対応のテキストトークン化
   */
  private tokenizeForJapanese(text: string): string[] {
    if (!text || text.length === 0) return [];

    const tokens: string[] = [];
    let currentToken = '';
    let lastCharType = '';

    for (let i = 0; i < text.length; i++) {
      const char = text.charAt(i);
      let charType = '';

      // 日本語文字タイプの判定（改良版）
      if (/[、。！？，．・「」（）【】〈〉《》]/.test(char)) {
        charType = 'punctuation';
      } else if (/\s/.test(char)) {
        charType = 'whitespace';
      } else if (/[a-zA-Z0-9]/.test(char)) {
        charType = 'alphanumeric';
      } else if (/[ひらがな]/.test(char) || /[\u3040-\u309F]/.test(char)) {
        charType = 'hiragana';
      } else if (/[カタカナ]/.test(char) || /[\u30A0-\u30FF]/.test(char)) {
        charType = 'katakana';
      } else if (/[漢字]/.test(char) || /[\u4E00-\u9FAF]/.test(char)) {
        charType = 'kanji';
      } else {
        charType = 'other';
      }

      // トークン境界の判定（日本語に最適化）
      const shouldSplit =
        charType === 'punctuation' ||
        charType === 'whitespace' ||
        (lastCharType &&
          lastCharType !== charType &&
          !(lastCharType === 'hiragana' && charType === 'kanji') && // ひらがな+漢字は連続させる
          !(lastCharType === 'kanji' && charType === 'hiragana')); // 漢字+ひらがなは連続させる

      if (shouldSplit && currentToken) {
        tokens.push(currentToken);
        currentToken = '';
      }

      if (charType === 'punctuation') {
        if (char.trim() !== '') {
          tokens.push(char);
        }
      } else if (charType !== 'whitespace') {
        currentToken += char;
      }

      lastCharType = charType;
    }

    if (currentToken) {
      tokens.push(currentToken);
    }

    return tokens.filter(token => token.length > 0);
  }

  /**
   * LLMから取得したchangeTypeを適切なカテゴリに変換
   */
  private getCategoryFromLLM(
    llmChangeType?: string
  ): 'grammar' | 'politeness' | 'clarity' | 'style' | null {
    if (!llmChangeType) {
      return null;
    }

    // LLMから取得したchangeTypeを標準カテゴリにマッピング
    switch (llmChangeType.toLowerCase()) {
      case 'grammar':
        return 'grammar';
      case 'politeness':
        return 'politeness';
      case 'clarity':
        return 'clarity';
      case 'style':
        return 'style';
      case 'no_change':
        return 'style'; // no_changeの場合はstyleとして扱う
      default:
        return null; // 不明な場合はnullを返してフォールバックに委ねる
    }
  }

  /**
   * 変更の種類を分類（改良版）- LLMからの値が取得できない場合のフォールバック
   */
  private categorizeChange(
    original: string,
    corrected: string
  ): 'grammar' | 'politeness' | 'clarity' | 'style' {
    // より精密なカテゴリ分類ロジック

    // 1. 敬語表現の変更を検出（拡張パターン）
    const politenessPatterms = [
      // 基本的な敬語表現
      /です$/,
      /ます$/,
      /ございます$/,
      /いたします$/,
      /させていただ/,
      // 尊敬語
      /お.*になる/,
      /ご.*ください/,
      /いらっしゃ/,
      /おっしゃ/,
      /なさる/,
      /れる$/,
      /られる$/,
      // 謙譲語
      /申し上げ/,
      /拝見/,
      /伺[いう]/,
      /頂[いく]/,
      /させて/,
      /いたし/,
      // 丁寧語
      /であります/,
      /でございます/,
      /お.*します/,
      /ご.*します/,
    ];

    const originalPoliteness = politenessPatterms.filter(pattern =>
      pattern.test(original)
    ).length;
    const correctedPoliteness = politenessPatterms.filter(pattern =>
      pattern.test(corrected)
    ).length;

    // 敬語表現の増減があった場合
    if (Math.abs(originalPoliteness - correctedPoliteness) > 0) {
      return 'politeness';
    }

    // 2. 文法的な変更を検出（拡張パターン）
    const grammarPatterns = [
      // 助詞の変更
      /[はがをにでと](?=\s|$)/,
      /[はがをにでと](?=[あ-ん])/,
      // 語尾の変更
      /である$/,
      /だ$/,
      /である\s/,
      /だ\s/,
      // 語順や接続詞
      /そして/,
      /しかし/,
      /ところで/,
      /なお/,
      /また/,
      // 句読点の変更
      /[、。]/,
    ];

    const originalGrammar = grammarPatterns.filter(pattern =>
      pattern.test(original)
    ).length;
    const correctedGrammar = grammarPatterns.filter(pattern =>
      pattern.test(corrected)
    ).length;

    if (originalGrammar !== correctedGrammar) {
      return 'grammar';
    }

    // 3. 明確性の改善を検出
    const lengthDifference = Math.abs(corrected.length - original.length);
    const clarityIndicators = [
      // 具体的な表現への変更
      /具体的/,
      /詳細/,
      /明確/,
      /分かりやすく/,
      /はっきり/,
      // 冗長性の削除
      /について/,
      /に関して/,
      /という/,
      /のような/,
    ];

    const clarityChange =
      clarityIndicators.some(
        pattern => pattern.test(corrected) && !pattern.test(original)
      ) || lengthDifference > original.length * 0.3;

    if (clarityChange) {
      return 'clarity';
    }

    // 4. その他はスタイルの変更
    return 'style';
  }
}

// 旧クラス名との互換性のためのエイリアス
const BasicDiffDetector = HybridDiffDetector;

/**
 * OpenAI APIエラーのハンドリング
 */
function handleOpenAIError(c: any, error: any, request: EmailFormatRequest) {
  console.error('OpenAI APIエラー詳細:', {
    errorType: error.constructor.name,
    message: error.message,
    status: error.status,
  });

  if (error instanceof OpenAIAuthenticationError) {
    return c.json(
      {
        error: 'Service Configuration Error',
        message:
          'AI校正サービスが一時的に利用できません。しばらく後に再試行してください。',
        details: 'AI service authentication failed',
        timestamp: new Date().toISOString(),
      },
      503
    );
  }

  if (error instanceof OpenAIRateLimitError) {
    return c.json(
      {
        error: 'Service Busy',
        message:
          'AI校正サービスが混雑しています。しばらく後に再試行してください。',
        details: 'Rate limit exceeded',
        retryAfter: error.retryAfter || 60,
        timestamp: new Date().toISOString(),
      },
      429
    );
  }

  // フォールバック: 従来の固定値処理
  console.warn('OpenAI API unavailable, falling back to basic processing');
  return generateFallbackResponse(c, request);
}

/**
 * フォールバック処理（APIキー未設定時の基本応答）
 */
function generateFallbackResponse(c: any, request: EmailFormatRequest) {
  console.log('フォールバック処理を実行');

  const textLines = request.text
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(line => line !== '');

  const result: EmailFormatResultItem[] = textLines.map((line, index) => {
    let fallbackSuggestion = line;
    let fallbackReason =
      'APIキーが設定されていません。実際のAI校正を使用するには、APIキーを設定してください。';

    // 基本的な句読点の調整のみ
    if (
      line.length > 10 &&
      !line.endsWith('。') &&
      !line.endsWith('！') &&
      !line.endsWith('？')
    ) {
      fallbackSuggestion = line + '。';
      fallbackReason =
        '基本的な句読点の調整を行いました。完全な校正にはAPIキーが必要です。';
    }

    return {
      text: line,
      suggest: fallbackSuggestion,
      reason: fallbackReason,
      confidence: line === fallbackSuggestion ? 50 : 60,
      lineNumber: index + 1,
      changes:
        line !== fallbackSuggestion
          ? [
              {
                type: 'add' as const,
                originalText: '',
                suggestedText: '。',
                position: { start: line.length, end: line.length },
                category: 'grammar' as const,
              },
            ]
          : [],
    };
  });

  const response: EmailFormatResponse = { result };
  return c.json(response, 200);
}

// POST / - Email format endpoint
analyticsRouter.post('/', async c => {
  try {
    console.log('=== Email Format API Debug Start ===');

    // Parse JSON request body
    console.log('Attempting to parse JSON request body...');
    const body = await c.req.json();
    console.log('JSON parsed successfully:', JSON.stringify(body, null, 2));

    // Validate request body with Zod
    console.log('Starting Zod validation...');
    const validationResult = EmailFormatRequestSchema.safeParse(body);
    console.log(
      'Zod validation result:',
      validationResult.success ? 'SUCCESS' : 'FAILED'
    );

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

    // Use validated data
    const request: EmailFormatRequest = validationResult.data;
    console.log('Validated request data:', JSON.stringify(request, null, 2));

    try {
      // APIキーの存在確認（ローカル: .dev.vars、リモート: 環境変数）
      const apiKey =
        c.env && typeof c.env === 'object' && 'OPENAI_API_KEY' in c.env
          ? (c.env as any).OPENAI_API_KEY
          : null;

      if (!apiKey) {
        console.warn(
          'APIキーが設定されていません。フォールバック処理を実行します。'
        );
        return generateFallbackResponse(c, request);
      }

      // APIで全文校正
      console.log('校正処理を開始');
      const correctionResult = await correctEmailText(
        c.env,
        request.text,
        request.situation,
        request.emailContext
      );

      // 差分検出器を初期化
      const diffDetector = new BasicDiffDetector();

      // 行単位でのレスポンス生成
      const result: EmailFormatResultItem[] =
        correctionResult.lineCorrections.map(lineCorrection => {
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
        hasChanges: result.some(
          item => item.changes && item.changes.length > 0
        ),
      });

      // Log email format request to console
      console.log('Email Format Request Received:', {
        situation: request.situation,
        lineCount: result.length,
        receivedAt: new Date().toISOString(),
      });

      // Return success response
      const response: EmailFormatResponse = {
        result: result,
      };

      return c.json(response, 200);
    } catch (error) {
      // OpenAI APIエラーの場合、フォールバック処理を実行
      if (
        error instanceof OpenAIError ||
        error instanceof OpenAIAuthenticationError ||
        error instanceof OpenAIRateLimitError
      ) {
        console.warn(
          'OpenAI APIエラーが発生しました。フォールバック処理を実行します。',
          (error as Error).message
        );
        return generateFallbackResponse(c, request);
      }

      // その他のエラーは再スロー（従来のエラーハンドリングに委ねる）
      throw error;
    }
  } catch (error) {
    // Handle JSON parsing errors and other exceptions
    console.error('=== Email Format API Error Details ===');
    console.error('Error type:', typeof error);
    console.error('Error name:', error?.constructor?.name);
    console.error('Error message:', (error as any)?.message);
    console.error('Error stack:', (error as any)?.stack);
    console.error('Full error object:', error);
    console.error('=== End Error Details ===');

    return c.json(
      {
        error: 'Internal Server Error',
        message: 'Failed to process email format request',
        timestamp: new Date().toISOString(),
      },
      500
    );
  }
});

export default analyticsRouter;
