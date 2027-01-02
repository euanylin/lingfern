---
title: "認証・リポジトリ同期・MCP の環境設定"
description: "隔離した環境で GitHub 認証、非公開リポジトリとの同期、MCP 接続を検証し、開発環境と本番環境の設定を区別します。"
---

`https://lingfern.com` では本番環境の既存の GitHub App と Worker のバインディングを使います。[`wrangler.jsonc`](../../../wrangler.jsonc) にバインディングとアプリの公開識別子が記載されています。承認の要件と[実際のサービスでの検証範囲](../../../docs/release-runbook.md#acceptance-boundaries)は[公開と復旧の手順](../../../docs/release-runbook.md)を確認し、結果はデプロイごとに記録してください。

## ローカル開発 {#local-development}

ローカル学習にはリモート認証は不要です。

プレビューでローカルの認証データを使う場合は、エミュレーター上のデータベースに現在のマイグレーションを適用します。

```sh
npx wrangler d1 migrations apply lingfern-identity-local --env local --local
```

[ローカルプレビューまたは開発サーバー](../../../docs/development.md#local-preview)を起動します。API のテストには一時ブラウザープロファイルを使います。保存済みデータを確認するときは、保存時と同じプロトコル、ホスト名、ポートで画面を開いてください。

ローカル環境で GitHub にログインするには、別途承認を受けた開発用 GitHub App が必要です。コールバック URL を `http://127.0.0.1:8787/api/auth/callback`、インストール後の戻り先を `/api/auth/setup` に設定します。承認を得て実際のサービスを検証する場合は、専用の非公開リポジトリを使います。Metadata の読み取りと Contents の読み書きだけを許可し、トークンの有効期限を有効にします。メール、管理、ワークフロー、リポジトリの作成や削除の権限は付与しないでください。

承認済みの開発用の値は Git が無視する `.dev.vars.local` に保存します。サーバーの認証情報は Git、チャット、`VITE_*` 変数、スクリーンショット、バックアップに含めないでください。

| 変数/バインディング | 目的 |
|---|---|
| `GITHUB_CLIENT_ID` | GitHub App の公開クライアント ID |
| `GITHUB_CLIENT_SECRET` | サーバー側での認可コードの交換とトークンの管理 |
| `GITHUB_WEBHOOK_SECRET` | 受信したままのリクエスト本文で Webhook の署名を検証 |
| `TOKEN_ENCRYPTION_KEY` | GitHub トークン用の固定鍵。ランダムな 32 バイトを標準 Base64 でエンコード |
| `SHARE_ENCRYPTION_KEY` | 一時共有とエージェントのリクエストや応答に使う別の固定鍵。別途生成したランダムな 32 バイトを標準 Base64 でエンコード |
| `GITHUB_APP_SLUG` | 検証済みのアプリの公開スラッグ。省略時はインストール設定を使用 |
| `SYNC_ENABLED` | 同期には `true` の設定と認証に必要なバインディングおよびシークレットが必要 |

## 本番環境の保守 {#production-maintenance}

リソース、ドメイン、認証情報、データベース移行の変更には、対象ごとに明示的な承認が必要です。関連設定を確認し、本番環境の ID を維持します。シークレットは Worker に保存し、ソースのエクスポートやフロントエンドのファイルに含めないでください。シークレットを設定するコマンドは Worker をアップロードまたはデプロイすることがあります。承認済みの本番手順に従ってください。

二つの鍵には異なる値を設定し、それぞれの値を維持します。トークン用の鍵を失うと、保存済みの GitHub トークンを読み取れません。共有用の鍵を変更すると、既存のスナップショットと処理待ちのエージェントタスクのデータを読み取れません。確認済みの復旧計画に従い、影響を受ける認可を取り消すか期限切れを待ちます。暗号化はサーバーが管理し、データを復号できます。エンドツーエンドの暗号化には対応していません。コードを戻しても鍵や D1 データは復元されません。

| エンドポイント | 目的 |
|---|---|
| `/api/auth/callback` | GitHubの認可コールバック |
| `GET /api/auth/setup` | アカウントとインストール済みの GitHub App の権限を確認し、設定に戻る |
| `POST /api/sync/inspect` | 選択したリポジトリが非公開であることを確認し、アクセス権、内容、既存のプロファイルマーカーを検証 |
| `POST /api/sync/bind` | 接続の確定時にリポジトリを再検証し、`profile.json` がなければ作成してから、接続情報を保存 |
| `/api/auth/webhook` | 署名付き GitHub Webhook の受信 |
| `/mcp` | 共有スナップショット、カタログツール、エージェントタスク向けの Streamable HTTP による MCP 接続 |
| `GET /api/ai/agents?discover=1` | このブラウザーとタブグループのペアリング可否と有効なクライアントを確認。ログインすると認可済みの OAuth クライアントも確認可能 |
| `POST /api/ai/agents/pair` | 使い切りチケットの発行、対象クライアントでの引き換え、またはペアリングの解除 |
| `POST /api/ai/agents/pair/{connectionId}` | ブラウザーの Cookie とタブグループを使ったペアリング済みタスクの送信、状態確認、受信確認、キャンセル |
| `POST /api/ai/agents/{connectionId}` | サイトのセッションと CSRF トークンによる OAuth クライアントのタスク管理 |
| `/oauth/authorize`, `/oauth/resume`, `/oauth/token`, `/oauth/register` | 認可の開始、ログイン後の認可の再開、トークン発行、クライアント登録 |
| `/.well-known/oauth-authorization-server`, `/.well-known/oauth-protected-resource`, `/.well-known/oauth-protected-resource/mcp` | OAuth メタデータの検出 |

GitHub からアクセスできる承認済みの HTTPS URL を使い、SSL 検証は有効にしておきます。イベント `repository` を選択します。GitHub は `github_app_authorization`、`installation`、`installation_repositories` も送信します。GitHub から localhost に Webhook を直接送信することはできません。アクセス用のトンネルは追加しないでください。

## 執筆画面の MCP 接続 {#writing-mcp-connections}

執筆、構造木、相棒の作成、読解やリスニングの採点には同じ接続を使えます。サイトとのペアリング、OAuth による共有済み練習の読み取り、外部ツールの呼び出しにはそれぞれ別の権限が必要です。設定方法は[クライアントガイド](../../../docs/mcp-clients.md)を参照してください。

[外部エージェントのモデル](../../../docs/mcp-clients.md#answer-website-tasks)を有効にする前に、承認を得て [OAuth エージェント](../../../worker/migrations/0009_mcp_agents.sql)と[サイトのペアリング](../../../worker/migrations/0010_agent_pairs.sql)のマイグレーションを設定済みの `AUTH_DB` に適用し、上記の固定鍵 `SHARE_ENCRYPTION_KEY` を設定します。`/api/*` と `/mcp` は Worker で処理し、同一オリジンの Cookie とヘッダーを保ったままキャッシュを迂回します。サイトとエージェントはデプロイ先の同じオリジンに接続します。学習者の端末に中継サービスは不要です。静的ホスティングだけではこれらのエンドポイントを実行できません。

サイトは `/api/ai/agents/pair` で使い切りの招待を発行します。接続先は共通の `/mcp` です。ペアリング用トークンで呼び出せるのは `agent_next` と `agent_reply` だけです。Worker は専用の接頭辞、保存済みのダイジェスト、有効期間を確認し、アカウントの権限に切り替えることはありません。OAuth では保護されたリソースと `mcp:read`、`contexts:read` のスコープを使います。いずれも外部ツールの許可リストへの登録は不要です。ローカル限定のプレビューでは専用のペアリングテーブルと一時鍵を作成できます。再起動後は新しいセッションを開始します。公開環境では絶対に `LOCAL_AUTH` を有効にしないでください。

`WRITING_MCP_ENDPOINTS` に、執筆、構造木、相棒の作品、練習の採点で使う信頼済みの HTTPS URL をカンマで区切って指定します。パスを含む URL 全体を、**MCP サーバー → 外部ツール** または執筆拡張機能の設定と完全に一致させます。クエリパラメーター、フラグメント、認証情報、ポート番号を含めないでください。リストが空の場合、外部ツールへの接続は無効です。必要な場合は利用者自身が接続設定に Bearer トークンを入力します。[利用者向けの設定](../../../docs/writing.md#imported-extensions)

ローカルテストでは、`npm run preview -- --var WRITING_MCP_ENDPOINTS:https://tools.example/mcp` の例示 URL を信頼できるサービスの公開 URL に置き換えます。コマンドラインに認証情報を渡さないでください。プロキシは URL の完全一致を求め、リダイレクトを拒否します。リクエストの送信先を公開アドレスに制限し、同一オリジンの CSP を維持してください。プロキシは学習者の端末のループバックアドレスに接続できず、ローカルプログラムも起動できません。stdio サービスには、別途管理する認証付きの Streamable HTTP ブリッジが必要です。汎用シェル、ファイルシステムへのアクセス、オープンプロキシは公開しないでください。

モデルとツールへのリクエストは同一オリジンの別々の経路を使います。Worker は選択したプロバイダーのキーでモデルへのリクエストを認証します。ツールの短期トークンは対応する許可済みサーバーだけに送ってください。リクエスト本文や認証ヘッダーをログ、キャッシュ、アクセス解析に残さないでください。ペアリングしたタスクはブラウザーの Cookie とタブグループを使います。OAuth のタスクにはサイトへのログイン、CSRF 対策、クライアント個別の認可が必要です。両者の認証情報は分けて管理します。タスクのデータはキャンセル、受信確認、期限切れ後の削除まで暗号化して保存します。

## 関連するパスを変更した後の検証 {#verification-when-these-paths-change}

隔離されたテスト用の架空のアカウントで `npm run test:sync` と `npm run test:mcp` を実行します。承認を得て実際のサービスを検証した結果は別に記録します。[検証範囲](../../../docs/release-runbook.md#acceptance-boundaries)を参照してください。

任意のテスト `npm run test:mcp -- --check-share-expiry` では、テスト用の共有データ 1 件の有効期間を 5 分に短縮します。準備と残りの [MCP と共有のライフサイクルの検証](../../../tests/mcp-worker.mjs)には別途時間がかかります。
