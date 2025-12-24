// MOCKメールデータ - 将来的にはGmail APIから取得する予定
export interface MockEmail {
  id: string;
  subject: string;
  body: string;
  sender: string;
  recipient: string;
  date: string;
  category: 'business' | 'formal' | 'casual' | 'academic';
  tone: 'polite' | 'neutral' | 'friendly';
}

export const mockEmails: MockEmail[] = [
  {
    id: 'email_1',
    subject: '会議資料について',
    body: `お疲れ様です。

明日の会議資料の件でご連絡いたします。
資料の準備が完了しましたので、事前にご確認いただけますでしょうか。

何かご不明な点がございましたら、お気軽にお声がけください。

よろしくお願いいたします。`,
    sender: 'user@company.example',
    recipient: 'manager@company.example',
    date: '2024-01-15',
    category: 'business',
    tone: 'polite',
  },
  {
    id: 'email_2',
    subject: 'プロジェクトの進捗報告',
    body: `いつもお世話になっております。

プロジェクトの進捗についてご報告いたします。
現在、予定通り作業を進めており、来週中には完了予定です。

詳細な進捗状況につきましては、添付資料をご確認ください。

ご質問等ございましたら、お気軽にお申し付けください。`,
    sender: 'user@company.example',
    recipient: 'client@partner.example',
    date: '2024-01-12',
    category: 'business',
    tone: 'polite',
  },
  {
    id: 'email_3',
    subject: '来週の打ち合わせの件',
    body: `お疲れ様です！

来週の打ち合わせの件で連絡します。
時間は火曜日の14時からで大丈夫でしょうか？

場所は会議室Aを予約しておきました。
資料は当日配布予定です。

何か変更があれば連絡ください。`,
    sender: 'user@company.example',
    recipient: 'colleague@company.example',
    date: '2024-01-10',
    category: 'business',
    tone: 'friendly',
  },
  {
    id: 'email_4',
    subject: '研究発表の件について',
    body: `先生、お疲れ様です。

来月の研究発表の件でご相談があります。
発表資料の構成について、お時間のある時にアドバイスをいただけますでしょうか。

現在の進捗状況もあわせてご報告したいと思います。

お忙しい中恐れ入りますが、よろしくお願いいたします。`,
    sender: 'student@example.ac.jp',
    recipient: 'professor@example.ac.jp',
    date: '2024-01-08',
    category: 'academic',
    tone: 'polite',
  },
  {
    id: 'email_5',
    subject: '新商品の提案について',
    body: `いつも大変お世話になっております。

新商品の企画提案書を作成いたしましたので、ご査収ください。
市場調査の結果も含めて詳細にまとめております。

来週にでもお打ち合わせの機会をいただけますと幸いです。
ご都合の良い日時をお聞かせください。

今後ともよろしくお願いいたします。`,
    sender: 'sales@company.example',
    recipient: 'buyer@client.example',
    date: '2024-01-05',
    category: 'business',
    tone: 'polite',
  },
  {
    id: 'email_6',
    subject: 'システムメンテナンスのお知らせ',
    body: `お世話になっております。

システムメンテナンスの実施についてお知らせいたします。

実施日時：1月20日（土）2:00-6:00
対象システム：社内業務システム
影響範囲：全社員

メンテナンス中はシステムがご利用いただけません。
ご不便をおかけいたしますが、ご理解のほどお願いいたします。`,
    sender: 'it@company.example',
    recipient: 'all@company.example',
    date: '2024-01-03',
    category: 'formal',
    tone: 'neutral',
  },
  // ユーザー提供のメールサンプル
  {
    id: 'email_7',
    subject: 'カジュアル面談の日程調整について',
    body: `株式会社⚪︎⚪︎ 採用担当 ⚪︎⚪︎様  お世話になっております。⚪︎⚪︎です。

この度はスペシャルオファーをいただき、ありがとうございます。また、先日のイベントでの面談、誠にありがとうございました。

ぜひ、カジュアル面談にて改めてお話しさせていただければと思います。下記日程にてご都合の良いお時間があればお知らせください。

10/7 10:00-19:00
10/8 10:00-19:00
10/9 9:00-11:00
10/10 9:00-11:00
10/11 9:00-11:00

ご確認いただき、ご都合の良いお時間をお知らせいただけますと幸いです。

どうぞよろしくお願いいたします。`,
    sender: 'user@company.example',
    recipient: 'recruiter@example.com',
    date: '2024-10-05',
    category: 'business',
    tone: 'polite',
  },
  {
    id: 'email_8',
    subject: 'データベース概論B 演習課題に関する質問',
    body: `⚪︎⚪︎先生  お世話になっております。

金曜3, 4限のデータベース概論Bを履修している⚪︎⚪︎と申します。

演習課題に関する質問があり、連絡させていただきました。
第2回演習課題の(1)の②の解答に関する質問です。

解説では「Cは属性値1~1万をとりR内で一様に出現することから、Bの属性値1~10万の範囲内にC=5000となるタプルが10個出現することになるため」とあるのですが、この部分の計算がわかりません。

Rは100万タプル存在するので 100万/1万＝100 より、Cの各属性値はR内に同じ値を100個持つのではないかと思ってしまいます。

タプルが10個出現する理由について教えていただけますと幸いです。

よろしくお願いいたします。`,
    sender: 'student@example.ac.jp',
    recipient: 'db-professor@example.ac.jp',
    date: '2024-10-15',
    category: 'academic',
    tone: 'polite',
  },
  {
    id: 'email_9',
    subject: '研究室配属面談のお願い',
    body: `⚪︎⚪︎先生  お世話になっております。情報科学類3年の⚪︎⚪︎と申します。

研究室配属の2次希望の調査が始まり、システムセキュリティ研究室に興味があり、ご連絡させていただきました。

研究室の希望を出すにあたって、面談等を組んでいただくことは可能でしょうか？
希望提出の締め切りが月曜の17時締切なので、直前で申し訳ないのですが、ご対応いただけますと幸いです。

以下日程でご都合が合う日はございますでしょうか？
本日のどこかの時間
明日の19時以降
11/11 9:00-11:00

タイトなスケジュールで申し訳ありません。

よろしくお願いいたします。`,
    sender: 'student@example.ac.jp',
    recipient: 'security-professor@example.ac.jp',
    date: '2024-11-08',
    category: 'academic',
    tone: 'polite',
  },
  // 同じ送信相手への複数メール（文体の一貫性を学習できるように）
  {
    id: 'email_10',
    subject: '面談のご連絡',
    body: `recruiter@example.com 様

お疲れ様です。

先日はカジュアル面談の件でお忙しい中お時間をいただき、ありがとうございました。
面談の結果、ぜひとも貴社で働かせていただきたいと思い、ご連絡いたします。

面談でお話しした内容を踏まえ、正式な面接の機会をいただけますでしょうか。
ご都合の良い日時をお聞かせいただけますと幸いです。

よろしくお願いいたします。`,
    sender: 'user@company.example',
    recipient: 'recruiter@example.example',
    date: '2024-10-12',
    category: 'business',
    tone: 'polite',
  },
  {
    id: 'email_11',
    subject: '内定のご連絡について',
    body: `recruiter@example.com 様

お世話になっております。

この度は内定をいただき、誠にありがとうございます。
貴社の企業理念や事業内容に深く共感し、ぜひともお役に立てるよう精進してまいります。

入社手続きについて、詳細をお教えいただけますでしょうか。
また、何かご不明な点がございましたら、お気軽にお声がけください。

今後ともよろしくお願いいたします。`,
    sender: 'user@company.example',
    recipient: 'recruiter@example.com',
    date: '2024-10-20',
    category: 'business',
    tone: 'polite',
  },
  {
    id: 'email_12',
    subject: 'データベース概論B 追加質問',
    body: `db-professor@example.ac.jp 先生

お世話になっております。

先日は演習課題のご質問にお答えいただき、ありがとうございました。
おかげさまで理解を深めることができました。

追加で、第3回演習課題の(2)について質問があります。
JOIN演算の最適化に関する問題で、実行計画の読み方がよく分からないのですが、お時間のある時にご指導いただけますでしょうか。

来週のオフィスアワーに伺わせていただく予定ですが、事前にご連絡いたします。

よろしくお願いいたします。`,
    sender: 'student@example.ac.jp',
    recipient: 'db-professor@example.ac.jp',
    date: '2024-10-22',
    category: 'academic',
    tone: 'polite',
  },
  {
    id: 'email_13',
    subject: '研究室配属のご報告',
    body: `security-professor@example.ac.jp 先生

お世話になっております。

先日は面談の機会をいただき、ありがとうございました。
おかげさまで、システムセキュリティ研究室への配属が決定いたしました。

今後ともご指導のほどよろしくお願いいたします。
研究室での活動を通じて、セキュリティ分野の知識を深め、貢献できるよう努力してまいります。

まずはご報告まで。

よろしくお願いいたします。`,
    sender: 'student@example.ac.jp',
    recipient: 'security-professor@example.ac.jp',
    date: '2024-11-15',
    category: 'academic',
    tone: 'polite',
  },
  {
    id: 'email_14',
    subject: 'プロジェクトの進捗について',
    body: `manager@company.example 様

お疲れ様です。

プロジェクトAの進捗についてご報告いたします。

現在、設計フェーズが完了し、開発フェーズに移行しております。
予定通り来月末のリリースに向けて順調に進んでおります。

詳細な進捗状況は添付の資料をご確認ください。
何かご質問がございましたら、お気軽にお声がけください。

よろしくお願いいたします。`,
    sender: 'user@company.example',
    recipient: 'manager@company.example',
    date: '2024-01-20',
    category: 'business',
    tone: 'polite',
  },
  {
    id: 'email_15',
    subject: '会議の件について',
    body: `manager@company.example 様

お疲れ様です。

来週の定例会議の件でご連絡いたします。
議題として、新機能の要件定義について話し合いたいと思います。

資料は事前に共有いたしますので、ご確認のほどお願いいたします。
何かご不明な点がございましたら、お気軽にお声がけください。

よろしくお願いいたします。`,
    sender: 'user@company.example',
    recipient: 'manager@company.example',
    date: '2024-01-25',
    category: 'business',
    tone: 'polite',
  },
  {
    id: 'email_16',
    subject: 'クライアントとの打ち合わせについて',
    body: `client@partner.example 様

いつもお世話になっております。

来週の打ち合わせの件でご連絡いたします。
新機能のデモンストレーションを予定しております。

ご都合の良い時間帯をお聞かせいただけますでしょうか。
また、ご質問等ございましたら、事前にお知らせください。

よろしくお願いいたします。`,
    sender: 'user@company.example',
    recipient: 'client@partner.example',
    date: '2024-01-18',
    category: 'business',
    tone: 'polite',
  },
  {
    id: 'email_17',
    subject: 'プロジェクト完了のご報告',
    body: `client@partner.example 様

いつもお世話になっております。

プロジェクトBが無事完了いたしました。
ご要望いただいた機能をすべて実装し、テストも完了しております。

納品物については、別途ご連絡いたします。
ご不明な点がございましたら、お気軽にお声がけください。

今後ともよろしくお願いいたします。`,
    sender: 'user@company.example',
    recipient: 'client@partner.example',
    date: '2024-01-30',
    category: 'business',
    tone: 'polite',
  },
  {
    id: 'email_18',
    subject: '同僚への連絡',
    body: `colleague@company.example さん

お疲れ様！

明日の会議の件だけど、資料の準備はどう？
僕の方でスライドを作成したから、確認してもらえる？

何か修正点があったら教えてね。
よろしく！`,
    sender: 'user@company.example',
    recipient: 'colleague@company.example',
    date: '2024-01-28',
    category: 'business',
    tone: 'friendly',
  },
  {
    id: 'email_19',
    subject: '飲み会の件',
    body: `colleague@company.example さん

お疲れ様！

今度の金曜日の飲み会だけど、参加できる？
場所は駅前の居酒屋で、19時から予定してる。

都合が悪かったら教えてね。
楽しみにしてる！`,
    sender: 'user@company.example',
    recipient: 'colleague@company.example',
    date: '2024-01-29',
    category: 'casual',
    tone: 'friendly',
  },
  {
    id: 'email_20',
    subject: '研究発表の準備について',
    body: `professor@example.ac.jp 先生

お疲れ様です。

来月の研究発表の準備を進めております。
発表資料の構成について、ご相談があります。

現在の進捗状況をまとめた資料を添付いたしますので、ご確認いただけますでしょうか。
お時間のある時にアドバイスをいただけますと幸いです。

よろしくお願いいたします。`,
    sender: 'student@example.ac.jp',
    recipient: 'professor@example.ac.jp',
    date: '2024-01-22',
    category: 'academic',
    tone: 'polite',
  },
  {
    id: 'email_21',
    subject: '論文の査読について',
    body: `professor@example.ac.jp 先生

お世話になっております。

先日提出いたしました論文の査読結果についてご連絡いたします。
査読者からのコメントを踏まえ、修正版を作成いたしました。

修正内容についてご確認いただき、ご意見をお聞かせいただけますでしょうか。
お忙しい中恐れ入りますが、よろしくお願いいたします。`,
    sender: 'student@example.ac.jp',
    recipient: 'professor@example.ac.jp',
    date: '2024-01-26',
    category: 'academic',
    tone: 'polite',
  },
  // サンプルメールアドレス用の追加メール
  {
    id: 'email_22',
    subject: 'プロジェクトの進捗について',
    body: `sample@example.com 様

お疲れ様です。

プロジェクトの進捗についてご報告いたします。
現在、予定通り作業を進めており、来週中には完了予定です。

詳細な進捗状況につきましては、添付資料をご確認ください。
ご質問等ございましたら、お気軽にお申し付けください。

よろしくお願いいたします。`,
    sender: 'user@company.example',
    recipient: 'sample@example.com',
    date: '2024-02-01',
    category: 'business',
    tone: 'polite',
  },
  {
    id: 'email_23',
    subject: '会議の件について',
    body: `sample@example.com 様

お疲れ様です。

来週の会議の件でご連絡いたします。
議題として、新機能の要件定義について話し合いたいと思います。

資料は事前に共有いたしますので、ご確認のほどお願いいたします。
何かご不明な点がございましたら、お気軽にお声がけください。

よろしくお願いいたします。`,
    sender: 'user@company.example',
    recipient: 'sample@example.com',
    date: '2024-02-05',
    category: 'business',
    tone: 'polite',
  },
  {
    id: 'email_24',
    subject: 'hoge@example.com さんへの連絡',
    body: `hoge@example.com さん

お疲れ様！

明日の会議の件だけど、資料の準備はどう？
僕の方でスライドを作成したから、確認してもらえる？

何か修正点があったら教えてね。
よろしく！`,
    sender: 'user@company.example',
    recipient: 'hoge@example.com',
    date: '2024-02-03',
    category: 'business',
    tone: 'friendly',
  },
  {
    id: 'email_25',
    subject: '飲み会の件',
    body: `hoge@example.com さん

お疲れ様！

今度の金曜日の飲み会だけど、参加できる？
場所は駅前の居酒屋で、19時から予定してる。

都合が悪かったら教えてね。
楽しみにしてる！`,
    sender: 'user@company.example',
    recipient: 'hoge@example.com',
    date: '2024-02-08',
    category: 'casual',
    tone: 'friendly',
  },
];

// メール文面の特徴を分析するための関数
export const analyzeEmailTone = (
  _emails: MockEmail[]
): {
  commonPhrases: string[];
  formalExpressions: string[];
  closingPhrases: string[];
} => {
  void _emails;
  const commonPhrases = [
    'お疲れ様です',
    'いつもお世話になっております',
    'お忙しい中恐れ入りますが',
    'ご不明な点がございましたら',
    'お気軽にお声がけください',
    'よろしくお願いいたします',
  ];

  const formalExpressions = [
    'いたします',
    'ございます',
    'いただけますでしょうか',
    'お申し付けください',
    'ご査収ください',
    'ご理解のほどお願いいたします',
  ];

  const closingPhrases = [
    'よろしくお願いいたします',
    '今後ともよろしくお願いいたします',
    'ご理解のほどお願いいたします',
    'お気軽にお声がけください',
  ];

  return {
    commonPhrases,
    formalExpressions,
    closingPhrases,
  };
};

// 文面の揺れを検出するための関数
export const detectStyleInconsistencies = (
  currentText: string,
  referenceEmails: MockEmail[]
): {
  suggestions: string[];
  inconsistencies: Array<{
    type: 'tone' | 'formality' | 'structure';
    message: string;
    suggestion: string;
  }>;
} => {
  const analysis = analyzeEmailTone(referenceEmails);
  const inconsistencies: Array<{
    type: 'tone' | 'formality' | 'structure';
    message: string;
    suggestion: string;
  }> = [];

  // 敬語の一貫性チェック
  const hasPoliteForm = /です|ます|ございます/.test(currentText);
  const hasCasualForm = /だ|である|する(?!。)/.test(currentText);

  if (hasPoliteForm && hasCasualForm) {
    inconsistencies.push({
      type: 'formality',
      message: '敬語と常体が混在しています',
      suggestion: '一貫した敬語を使用することをお勧めします',
    });
  }

  // 挨拶の有無チェック
  const hasGreeting = analysis.commonPhrases.some(phrase =>
    currentText.includes(phrase)
  );
  if (!hasGreeting) {
    inconsistencies.push({
      type: 'structure',
      message: '適切な挨拶が含まれていません',
      suggestion:
        '「お疲れ様です」や「いつもお世話になっております」などの挨拶を追加することをお勧めします',
    });
  }

  // 結びの言葉チェック
  const hasClosing = analysis.closingPhrases.some(phrase =>
    currentText.includes(phrase)
  );
  if (!hasClosing) {
    inconsistencies.push({
      type: 'structure',
      message: '適切な結びの言葉が含まれていません',
      suggestion:
        '「よろしくお願いいたします」などの結びの言葉を追加することをお勧めします',
    });
  }

  const suggestions = [
    '過去のメール履歴から、より一貫した文体を提案します',
    'あなたの普段の文面スタイルに合わせて調整します',
    '相手との関係性を考慮した適切な敬語レベルを提案します',
  ];

  return { suggestions, inconsistencies };
};
