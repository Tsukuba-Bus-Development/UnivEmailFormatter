# EmailFormatter
## 概要
上司、教授、OB・OGの先輩などにメールをする際の敬語や誤字脱字等修正してくれるメールに特化した校正ツール

## 開発環境での起動方法

### バックエンド（Cloudflare Workers）
```bash
cd back
npm install
npm run dev
```
バックエンドサーバーが http://localhost:8787 で起動します。

### フロントエンド（React + Vite）
```bash
cd front
npm install
npm run dev
```
フロントエンドが http://localhost:5173 で起動します。

### API接続について
- **開発環境**: `vite.config.ts`のproxyにより、フロントエンドの`/api`リクエストがバックエンドの`http://localhost:8787`に自動転送されます
- **本番環境**: 環境変数`VITE_API_BASE_URL`でAPIエンドポイントを設定できます

### 校正機能の利用
1. フロントエンドで送信相手（上司、同僚など）を選択
2. メール本文を入力
3. 「文章を校正する」ボタンをクリック
4. AIによる校正結果が表示され、個別に採用/拒否が可能

### 開発環境での注意事項
- **Claude APIキー未設定時**: 開発用のテスト校正機能が動作します
- **Claude APIキー設定時**: 実際のClaude AIによる高品質な校正が動作します

## Claude APIキーの設定（推奨）

実際のAI校正を使用するには、Claude APIキーが必要です。

### 1. Claude APIキーの取得
1. [Anthropic Console](https://console.anthropic.com/) にアクセス
2. アカウント作成またはログイン
3. API Keysセクションでキーを生成
4. `sk-ant-api03-...` で始まるキーをコピー

### 2. 開発環境での設定方法

#### ローカル開発環境: .dev.vars ファイル
```bash
cd back
echo "CLAUDE_API_KEY=sk-ant-api03-your-actual-api-key-here" > .dev.vars
```

#### 本番環境: Cloudflare Workers Dashboard
- Cloudflare Workers Dashboardの環境変数設定でAPIキーを設定
- コードの変更は不要

### 3. 設定確認
APIキーが正しく設定されると、ログに「Claude API校正処理を開始」と表示されます。

## エレベータピッチ
<img width="1142" height="634" alt="スクリーンショット 2025-09-17 16 36 19" src="https://github.com/user-attachments/assets/db1a5f48-2a02-4f88-9d95-2f72d91a4cc5" />
