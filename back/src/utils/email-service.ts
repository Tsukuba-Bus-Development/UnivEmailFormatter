/**
 * メール送信サービスの抽象化インターフェース
 * AWS SESを使用した実装
 */

import {
  SESv2Client,
  SendEmailCommand,
  type SendEmailCommandInput,
} from '@aws-sdk/client-sesv2';

export interface EmailConfirmationData {
  email: string;
  confirmationLink: string;
  userName?: string;
}

export interface PasswordResetData {
  email: string;
  resetLink: string;
  userName?: string;
}

/**
 * メール送信サービスのインターフェース
 */
export interface EmailService {
  /**
   * メール確認リンクを送信
   * @param data メール確認データ
   */
  sendConfirmationEmail(data: EmailConfirmationData): Promise<void>;

  /**
   * パスワードリセットリンクを送信
   * @param data パスワードリセットデータ
   */
  sendPasswordResetEmail(data: PasswordResetData): Promise<void>;
}

/**
 * AWS SES環境変数の型定義
 */
interface SESEnv {
  AWS_ACCESS_KEY_ID?: string;
  AWS_SECRET_ACCESS_KEY?: string;
  AWS_REGION?: string;
  MAIL_FROM_ADDRESS?: string;
  MAIL_TENANT_NAME?: string;
}

/**
 * AWS SESを使用したメール送信サービスの実装
 */
export class EmailServiceImpl implements EmailService {
  private client: SESv2Client;
  private fromAddress: string;
  private tenantName: string;

  constructor(env: SESEnv) {
    const accessKeyId = env.AWS_ACCESS_KEY_ID || process.env.AWS_ACCESS_KEY_ID;
    const secretAccessKey =
      env.AWS_SECRET_ACCESS_KEY || process.env.AWS_SECRET_ACCESS_KEY;
    const region = env.AWS_REGION || process.env.AWS_REGION || 'ap-northeast-1';
    this.fromAddress =
      env.MAIL_FROM_ADDRESS || process.env.MAIL_FROM_ADDRESS || '';
    this.tenantName =
      env.MAIL_TENANT_NAME || process.env.MAIL_TENANT_NAME || 'EmailFormatter';

    if (!accessKeyId || !secretAccessKey) {
      throw new Error(
        'AWS認証情報が設定されていません。AWS_ACCESS_KEY_IDとAWS_SECRET_ACCESS_KEYを設定してください。'
      );
    }

    if (!this.fromAddress) {
      throw new Error(
        '送信元メールアドレスが設定されていません。MAIL_FROM_ADDRESSを設定してください。'
      );
    }

    this.client = new SESv2Client({
      region,
      credentials: {
        accessKeyId,
        secretAccessKey,
      },
    });
  }

  /**
   * メール確認リンクを送信
   */
  async sendConfirmationEmail(data: EmailConfirmationData): Promise<void> {
    const userName = data.userName || data.email;
    const subject = `${this.tenantName} - メールアドレスの確認`;

    const htmlBody = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
  <div style="background-color: #f8f9fa; padding: 30px; border-radius: 8px;">
    <h1 style="color: #2c3e50; margin-top: 0;">メールアドレスの確認</h1>
    <p>${userName} 様</p>
    <p>この度は ${this.tenantName} にご登録いただき、ありがとうございます。</p>
    <p>以下のリンクをクリックして、メールアドレスを確認してください：</p>
    <div style="text-align: center; margin: 30px 0;">
      <a href="${data.confirmationLink}" style="display: inline-block; background-color: #007bff; color: #ffffff; padding: 12px 30px; text-decoration: none; border-radius: 5px; font-weight: bold;">メールアドレスを確認</a>
    </div>
    <p style="font-size: 12px; color: #666;">このリンクは24時間有効です。</p>
    <p style="font-size: 12px; color: #666;">もしこのメールに心当たりがない場合は、無視していただいて構いません。</p>
    <hr style="border: none; border-top: 1px solid #ddd; margin: 30px 0;">
    <p style="font-size: 12px; color: #999; text-align: center;">${this.tenantName}</p>
  </div>
</body>
</html>
    `.trim();

    const textBody = `
メールアドレスの確認

${userName} 様

この度は ${this.tenantName} にご登録いただき、ありがとうございます。

以下のリンクをクリックして、メールアドレスを確認してください：

${data.confirmationLink}

このリンクは24時間有効です。

もしこのメールに心当たりがない場合は、無視していただいて構いません。

---
${this.tenantName}
    `.trim();

    await this.sendEmail({
      to: data.email,
      subject,
      htmlBody,
      textBody,
    });
  }

  /**
   * パスワードリセットリンクを送信
   */
  async sendPasswordResetEmail(data: PasswordResetData): Promise<void> {
    const userName = data.userName || data.email;
    const subject = `${this.tenantName} - パスワードリセット`;

    const htmlBody = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
  <div style="background-color: #f8f9fa; padding: 30px; border-radius: 8px;">
    <h1 style="color: #2c3e50; margin-top: 0;">パスワードリセット</h1>
    <p>${userName} 様</p>
    <p>パスワードリセットのリクエストを受け付けました。</p>
    <p>以下のリンクをクリックして、新しいパスワードを設定してください：</p>
    <div style="text-align: center; margin: 30px 0;">
      <a href="${data.resetLink}" style="display: inline-block; background-color: #dc3545; color: #ffffff; padding: 12px 30px; text-decoration: none; border-radius: 5px; font-weight: bold;">パスワードをリセット</a>
    </div>
    <p style="font-size: 12px; color: #666;">このリンクは1時間有効です。</p>
    <p style="font-size: 12px; color: #666;">もしこのメールに心当たりがない場合は、無視していただいて構いません。パスワードは変更されません。</p>
    <hr style="border: none; border-top: 1px solid #ddd; margin: 30px 0;">
    <p style="font-size: 12px; color: #999; text-align: center;">${this.tenantName}</p>
  </div>
</body>
</html>
    `.trim();

    const textBody = `
パスワードリセット

${userName} 様

パスワードリセットのリクエストを受け付けました。

以下のリンクをクリックして、新しいパスワードを設定してください：

${data.resetLink}

このリンクは1時間有効です。

もしこのメールに心当たりがない場合は、無視していただいて構いません。パスワードは変更されません。

---
${this.tenantName}
    `.trim();

    await this.sendEmail({
      to: data.email,
      subject,
      htmlBody,
      textBody,
    });
  }

  /**
   * AWS SESを使用してメールを送信
   */
  private async sendEmail(params: {
    to: string;
    subject: string;
    htmlBody: string;
    textBody: string;
  }): Promise<void> {
    const input: SendEmailCommandInput = {
      FromEmailAddress: this.fromAddress,
      Destination: {
        ToAddresses: [params.to],
      },
      Content: {
        Simple: {
          Subject: {
            Data: params.subject,
            Charset: 'UTF-8',
          },
          Body: {
            Html: {
              Data: params.htmlBody,
              Charset: 'UTF-8',
            },
            Text: {
              Data: params.textBody,
              Charset: 'UTF-8',
            },
          },
        },
      },
    };

    try {
      const command = new SendEmailCommand(input);
      await this.client.send(command);
    } catch (error: any) {
      throw new Error(
        `メール送信に失敗しました: ${error.message || 'Unknown error'}`
      );
    }
  }
}

/**
 * メール送信サービスのインスタンスを取得
 * @param env 環境変数
 */
export function getEmailService(env: unknown): EmailService {
  return new EmailServiceImpl(env as SESEnv);
}
