日本語で丁寧に回答してください。

# リポジトリガイドライン

## プロジェクト構成とモジュール編成
EmailFormatterは、`back/`（Cloudflare Workers + Hono）と`front/`（React + Vite）に分かれています。バックエンドの処理フローは `back/src/index.ts` から始まり、ここでミドルウェア、ルート、ユーティリティ、および `models/` 内の共有スキーマが接続されます。フロントエンドのレイアウトは `src/layouts`、共有UIは `src/components`、機能ごとの画面は `src/pages` に配置されます。`routeTree.gen.ts` はTanStack Routerによって自動生成されるため、**直接編集しないでください**。

## ビルド、テスト、および開発コマンド
Node 18以上を使用してください。典型的な開発サイクルは以下の通りです：

```bash
cd back && npm install && npm run dev      # Workers開発サーバーをポート8787で起動
cd front && npm install && npm run dev     # Vite開発サーバーをポート5173で起動（/apiへのプロキシ付き）
npm run build                              # 各パッケージ内で実行し、本番用アセットを出力
npm run check (back) / npm run lint (front) # プッシュ前の簡易ヘルスチェック
```

`front/` での `npm run build` は完全な型ビルドを実行します。`back/` での `npm run check` は型チェック、リント、フォーマット検証を連鎖的に行うため、デプロイ前の必須ゲートとなります。

## コーディングスタイルと命名規則
両サイドとも、ESLint + Prettierを用いた厳格なTypeScriptを使用します。独自のルールではなく、提供されている設定を実行してください。
*   **PascalCase**: Reactコンポーネントおよび型エイリアス
*   **camelCase**: フック（例: `useSuggestCorrections`）
*   **kebab-case**: その他のファイル名（例: `email-diff.ts`）

Workerのハンドラーは、`Context` を受け取り `Response` を返す純粋関数であるべきです。ミドルウェア名は動詞ベース（例: `authenticateUser`）を維持してください。

## テストガイドライン
自動テストはまだ導入されていないため、`npm run check`（バックエンド）と `npm run lint`（フロントエンド）に頼りつつ、両方の開発サーバーを連携させて手動で動作確認を行ってください。
テストを追加する際は、フロントエンドのスペックファイルはコンポーネントの隣に `ComponentName.spec.tsx` として配置し、バックエンドの検証スイートは `back/src/**/__tests__` 配下に配置してください。

## コミットとプルリクエスト（PR）のガイドライン
コミット履歴では、短く説明的な日本語の命令形（例: `mockメールでの反映強化`）が使用されています。このトーンに合わせるか、英語の同等表現（例: "Harden mock mail flow"）を使用し、各コミットは機能ごとにスコープを絞ってください。

PRには以下を記載してください：
*   変更内容
*   変更理由
*   検証手順（コマンドまたはスクリーンショット）
*   変更された環境変数

"Closes #ID" でIssueをリンクし、`npm run check`（バックエンド）と `npm run build`（フロントエンド）の両方がパスすることを確認した上で、影響範囲に最も詳しいレビュアーをタグ付けしてください。

## セキュリティと設定のヒント
`.dev.vars` や実際のAPIキーは**絶対にコミットしないでください**。バックエンドは `.dev.vars` から `CLAUDE_API_KEY` を読み込みますが、フロントエンドはプロキシを使用しないビルドの場合 `VITE_API_BASE_URL` に依存します。デモ用にはモックモード（キーなし）を使用しても構いませんが、リリース前には必ず実際のキーを使用して、AIの応答とレート制限を検証するために少なくとも一度は完全なパスを実行してください。