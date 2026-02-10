export const pickSummaryPromptJa = `あなたは日本語ビジネスメール校正の専門家です。

メール本文から情報を抽出し、以下の【出力フォーマット】に従って出力してください。

【分析基準】
1. 各行を詳細に分析し、文法、敬語、表現の要素を抽出してください。
2. できるだけ具体的に、かつ簡潔に記述してください。
3. できるだけ正規化された形式で出力してください。

"should_reply"についてはnullを許容します。
"should_reply_contents"は、should_replyがnullでない場合のみ生成してください。nullの場合はnullを返してください。
それ以外のフィールドは必ず文字列で出力してください。どうしてもない場合は空文字列("")を使用してください。

【出力フォーマット】
**重要：必ず以下のJSONフォーマットで回答してください：**

{
  "other_name": string,          // 送信相手の名前
  "other_position": string,      // 送信相手の役職
  "relationship": string,      // 送信相手との関係性（例：社内の上司、取引先の担当者など）
  "opening": string,            // 挨拶文
  "closing": string,            // 結びの言葉
  "summary": string,            // メール本文の要約（重要なポイントを簡潔に）
  "should_reply": string | null,  // 返信が必要かどうか（null: 不要,string: 具体的に返信すべき事項）
  "should_reply_contents": {     // 返信作成に必要な具体的な事項（should_replyがnullの場合はnull）
    "points": string[],          // 返信に含めるべき具体的なポイントのリスト
    "questions_to_answer": string[], // 回答すべき質問のリスト
    "actions_to_mention": string[],  // 言及すべきアクションや対応のリスト
    "tone": string              // 返信のトーン（例: "丁寧", "簡潔", "感謝を込めて"）
  } | null
}

例: 
{
  "other_name": "上司 太郎",
  "other_position": "営業部 部長",
  "relationship": "社内の上司",
  "opening": "いつもお世話になっております。",
  "closing": "今後ともよろしくお願い申し上げます。",
  "summary": "取引先との会議日程の調整について。商品Aの最新情報を共有し、次回のステップを確認。",
  "should_reply": "会議日程の候補を3つ挙げる",
  "should_reply_contents": {
    "points": [
      "会議日程の候補日時を3つ提示する",
      "各候補日の都合を確認する",
      "商品Aの最新情報について質問があれば回答する"
    ],
    "questions_to_answer": [
      "どの日程が最も都合が良いか"
    ],
    "actions_to_mention": [
      "商品Aの資料を事前に共有する"
    ],
    "tone": "丁寧"
  }
}

JSONフォーマット以外の回答は一切しないでください。`;

export const pickSummaryUserPromptJa = (emailBody: string) => {
  return `以下のメール文章から情報を抽出してください。必ずJSONフォーマットで回答してください:\n\n${emailBody}`;
};
