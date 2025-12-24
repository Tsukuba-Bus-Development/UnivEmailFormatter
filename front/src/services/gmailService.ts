// Gmail API統合サービス - 将来の実装用
import type { MockEmail } from '../data/mockEmails';

// Gmail APIのメール形式
interface GmailMessage {
  id: string;
  threadId: string;
  labelIds: string[];
  snippet: string;
  payload: {
    headers: Array<{
      name: string;
      value: string;
    }>;
    body?: {
      data: string;
    };
    parts?: Array<{
      mimeType: string;
      body: {
        data: string;
      };
    }>;
  };
  internalDate: string;
}

// Gmail APIクライアントクラス（将来の実装）
export class GmailService {
  private accessToken: string | null = null;

  // OAuth認証の初期化（将来の実装）
  async initializeAuth(): Promise<boolean> {
    // TODO: Google OAuth 2.0の実装
    // - クライアントIDとスコープの設定
    // - ユーザー認証フローの実行
    // - アクセストークンの取得と保存
    console.log('Gmail API認証は将来実装予定です');
    return false;
  }

  // メール一覧の取得（将来の実装）
  async getEmails(
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    _maxResults: number = 50,
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    _query?: string
  ): Promise<MockEmail[]> {
    if (!this.accessToken) {
      console.log('Gmail API認証が必要です');
      return [];
    }

    try {
      // TODO: Gmail API呼び出しの実装
      // const response = await fetch(
      //   `https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=${maxResults}&q=${query || ''}`,
      //   {
      //     headers: {
      //       'Authorization': `Bearer ${this.accessToken}`,
      //       'Content-Type': 'application/json',
      //     },
      //   }
      // );
      // const data = await response.json();
      // return data.messages?.map(msg => this.convertGmailToMockEmail(msg)) || [];

      console.log('Gmail APIからのメール取得は将来実装予定です');
      return [];
    } catch (error) {
      console.error('Gmail APIエラー:', error);
      return [];
    }
  }

  // 特定のメールの詳細取得（将来の実装）
  async getEmailDetail(messageId: string): Promise<GmailMessage | null> {
    if (!this.accessToken) {
      console.log('Gmail API認証が必要です');
      return null;
    }

    try {
      // TODO: Gmail API呼び出しの実装
      console.log(`メールID ${messageId} の詳細取得は将来実装予定です`);
      return null;
    } catch (error) {
      console.error('Gmail APIエラー:', error);
      return null;
    }
  }

  // Gmail形式をMockEmail形式に変換（将来の実装で使用予定）
  /*
  private convertGmailToMockEmail(gmailMessage: GmailMessage): MockEmail {
    const headers = gmailMessage.payload.headers;
    const subject = headers.find(h => h.name === 'Subject')?.value || '件名なし';
    const from = headers.find(h => h.name === 'From')?.value || '送信者不明';
    const to = headers.find(h => h.name === 'To')?.value || '受信者不明';
    
    // メール本文の抽出（簡略化）
    let body = gmailMessage.snippet || '';
    if (gmailMessage.payload.body?.data) {
      body = atob(gmailMessage.payload.body.data.replace(/-/g, '+').replace(/_/g, '/'));
    }

    // カテゴリとトーンの推定（簡略化）
    const category = this.categorizeEmail(subject, body);
    const tone = this.analyzeTone(body);

    return {
      id: gmailMessage.id,
      subject,
      body,
      sender: from,
      recipient: to,
      date: new Date(parseInt(gmailMessage.internalDate)).toISOString().split('T')[0],
      category,
      tone
    };
  }
  */

  // メールのカテゴリ推定（将来の実装で使用予定）
  /*
  private categorizeEmail(subject: string, body: string): 'business' | 'formal' | 'casual' | 'academic' {
    const text = (subject + ' ' + body).toLowerCase();
    
    if (text.includes('研究') || text.includes('論文') || text.includes('学会') || text.includes('教授')) {
      return 'academic';
    }
    if (text.includes('会議') || text.includes('プロジェクト') || text.includes('業務') || text.includes('契約')) {
      return 'business';
    }
    if (text.includes('お疲れ様') || text.includes('よろしく') || text.includes('いつもお世話')) {
      return 'formal';
    }
    return 'casual';
  }

  // メールのトーン分析
  private analyzeTone(body: string): 'polite' | 'neutral' | 'friendly' {
    if (body.includes('いつもお世話になっております') || body.includes('恐れ入りますが')) {
      return 'polite';
    }
    if (body.includes('お疲れ様') || body.includes('ありがとう')) {
      return 'friendly';
    }
    return 'neutral';
  }
  */

  // アクセストークンの設定（テスト用）
  setAccessToken(token: string): void {
    this.accessToken = token;
  }

  // 認証状態の確認
  isAuthenticated(): boolean {
    return !!this.accessToken;
  }
}

// シングルトンインスタンス
export const gmailService = new GmailService();

// Gmail API統合のための設定
export const GMAIL_CONFIG = {
  // TODO: 実際のクライアントIDを設定
  CLIENT_ID: 'your-google-client-id.googleusercontent.com',
  SCOPES: [
    'https://www.googleapis.com/auth/gmail.readonly',
    'https://www.googleapis.com/auth/gmail.compose',
  ],
  DISCOVERY_DOC: 'https://www.googleapis.com/discovery/v1/apis/gmail/v1/rest',
};

// Gmail API統合の手順（README用）
export const GMAIL_INTEGRATION_STEPS = `
Gmail API統合の実装手順：

1. Google Cloud Consoleでプロジェクトを作成
2. Gmail APIを有効化
3. OAuth 2.0クライアントIDを作成
4. 認証フローの実装
   - Google Identity Servicesライブラリの導入
   - OAuth 2.0認証の実装
   - アクセストークンの管理

5. Gmail API呼び出しの実装
   - メール一覧取得
   - メール詳細取得
   - メール検索・フィルタリング

6. セキュリティ考慮事項
   - アクセストークンの安全な保存
   - リフレッシュトークンの管理
   - スコープの最小化

7. エラーハンドリング
   - API制限への対応
   - 認証エラーの処理
   - ネットワークエラーの処理
`;
