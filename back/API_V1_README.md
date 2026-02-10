# API v1 実装ガイド

## 概要

このドキュメントは、新しく実装されたAPI v1エンドポイント構造について説明します。

## 実装内容

### 新規ファイル

```
back/src/
├── middleware/
│   └── auth.ts                    # 認証ミドルウェア（Supabase JWT検証）
└── routes/
    └── v1/
        ├── index.ts               # v1ルーター統合
        ├── auth.ts                # 認証関連エンドポイント（認証不要）
        ├── support.ts             # サポートエージェント（認証不要）
        └── user.ts                # ユーザー関連エンドポイント（認証必須）
```

### エンドポイント構造

#### `/api/v1/auth/*` - 認証不要

- `POST /api/v1/auth/signup` - 新規登録
- `POST /api/v1/auth/login` - ログイン
- `POST /api/v1/auth/forgot-password` - パスワードリセット依頼
- `POST /api/v1/auth/reset-password` - パスワード更新（トークン必要）

#### `/api/v1/user/*` - 認証必須

- `POST /api/v1/user/logout` - ログアウト
- `GET /api/v1/user/session` - セッション確認
- `POST /api/v1/user/analytics` - メール校正（認証版）

#### `/api/v1/support` - 認証不要

- `POST /api/v1/support` - サポート依頼の受付

### 既存エンドポイント（下位互換性のため維持）

- `/api/auth/*` - 既存の認証エンドポイント
- `/analytics` - 既存のメール校正エンドポイント（認証不要）

## 認証ミドルウェア

### 機能

`back/src/middleware/auth.ts`は以下の処理を行います：

1. Authorizationヘッダーからトークンを取得
2. Supabase.auth.getUser(token)でトークンを検証
3. 検証成功時：`c.set('user', user)`でユーザー情報を設定し、next()を呼び出す
4. 検証失敗時：401エラーを返す

### 使用方法

```typescript
import { authMiddleware } from '../../middleware/auth';

const userRouter = new Hono();

// すべてのエンドポイントに認証を適用
userRouter.use('*', authMiddleware);

// または特定のエンドポイントのみ
userRouter.post('/protected', authMiddleware, async (c) => {
  const user = c.get('user'); // 認証済みユーザー情報
  // ...
});
```

## v1ルーター構造

### auth.ts（認証不要）

既存の`/api/auth/*`と同じ機能を提供。認証関連の操作を処理。

### user.ts（認証必須）

- すべてのエンドポイントで`authMiddleware`を使用
- 認証済みユーザーのみアクセス可能
- `/analytics`ルーターをマウントして認証版メール校正を提供

### index.ts（統合）

authルーターとuserルーターを統合し、`/api/v1`配下にマウント。

## メインルーターへの統合

`back/src/index.ts`で以下のように統合：

```typescript
import v1Router from './routes/v1/index';

// ルーティング
app.route('/api/v1', v1Router);      // 新しいv1エンドポイント
app.route('/api/auth', authRouter);  // 既存（互換性）
app.route('/analytics', analyticsRouter); // 既存（互換性）
```

## テスト方法

### 1. ローカル開発サーバー起動

```bash
cd back
npm run dev
```

### 2. エンドポイントテスト

#### ログイン（認証不要）

```bash
curl -X POST http://localhost:8787/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "password123"
  }'
```

#### セッション確認（認証必須）

```bash
curl -X GET http://localhost:8787/api/v1/user/session \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN"
```

#### メール校正・認証不要版

```bash
curl -X POST http://localhost:8787/analytics \
  -H "Content-Type: application/json" \
  -d '{
    "situation": "professor",
    "text": "よろしくお願いします。"
  }'
```

#### メール校正・認証必須版

```bash
curl -X POST http://localhost:8787/api/v1/user/analytics \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN" \
  -d '{
    "situation": "professor",
    "text": "よろしくお願いします。"
  }'
```

#### サポート依頼（認証不要）

```bash
curl -X POST http://localhost:8787/api/v1/support \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Taro",
    "email": "taro@example.com",
    "subject": "ログインできない",
    "message": "認証エラーが出ます。"
  }'
```

## 環境変数

以下の環境変数が必要です（`.dev.vars`または環境変数で設定）：

```
SUPABASE_URL=your_supabase_url
SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key
FRONTEND_URL=http://localhost:5173
CLAUDE_API_KEY=your_claude_api_key (optional)
```

## 今後の拡張

`/api/v1/user/*`配下に以下の機能を追加可能：

- Gmail API連携
- メール履歴の保存・取得
- ユーザー設定の管理
- カスタム辞書機能
- チーム機能
- 使用統計・分析

## トラブルシューティング

### 401エラー（Unauthorized）

- Authorizationヘッダーが正しく設定されているか確認
- トークンの有効期限を確認
- Supabaseの設定（URL、ANON_KEY）を確認

### 500エラー（Internal Server Error）

- Supabase環境変数が正しく設定されているか確認
- ログを確認してエラー詳細を特定

### CORS エラー

- `back/src/index.ts`のCORS設定を確認
- フロントエンドのURLが許可されているか確認

## まとめ

- ✅ 既存のエンドポイントは完全に維持
- ✅ 新しいv1エンドポイントで認証不要/必須を明確に分離
- ✅ 認証ミドルウェアで統一的な認証処理
- ✅ 将来の拡張に対応した柔軟な構造
- ✅ 下位互換性を保ちながら段階的な移行が可能
