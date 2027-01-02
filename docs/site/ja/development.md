---
title: "Lingfern のローカル開発とビルドの確認"
description: "開発用プレビューを起動し、ビルド済みサイトを検証します。画面の読み込みや文書変換の問題を調べる手順も掲載しています。"
---

## ローカルプレビュー {#local-preview}

[セットアップ手順](../../../README.md#readme-development)に従ってサイトをビルドし、[「今日」のプレビュー](http://127.0.0.1:8787/today)を開きます。[`.nvmrc`](../../../.nvmrc) で指定されたバージョンの Node.js を使用し、リポジトリのルートでコマンドを実行してください。テストには架空のデータを使ったプロフィールを使用してください。

変更をすぐに確認するには、別のターミナルで `npm run dev` を実行します。Vite は API、MCP、OAuth のリクエストを `127.0.0.1:8787` の Worker に転送します。ローカルプロファイルはポートごとに保存されます。GitHub ログインを設定している場合、ログイン後はポート 8787 に戻ります。

AI リクエストやエージェントのペアリングを試すには、`127.0.0.1` のポート 8787 または 5173 でアプリを開きます。Playwright の実行中は 5173 をテスト用サーバーに割り当て、`npm run dev -- --port 5197 --strictPort` は画面のプレビューにのみ使います。

既定のローカルプレビューでは、`/api/session` へのリクエストに対して HTTP 503 と `AUTH_NOT_CONFIGURED` が返ります。[Worker のテスト](../../../scripts/check-worker.mjs) でこの応答を確認します。ローカルプロフィール、「今日」、「このアプリについて」は引き続き利用できます。クライアントとペアリングの動作を隔離環境で確認するには `npm run test:mcp` を実行します。

## 検証項目 {#checks}

```sh
npm run check -- --plan
npm run check
npm run check -- --full --browser
```

[テストの選択](../../../scripts/local-check.mjs)には未コミットの変更があるパスを使います。コミット済みの内容も含めるには `--full`、ブラウザー操作の確認には `--browser` を指定します。`--serial` を指定すると Vitest と Playwright はそれぞれ 1 ワーカーで動作します。Node 標準のテストランナーは独自の並列実行設定を使います。ローカルの全項目チェックでは、静的解析、非公開の原本がなくても実行できるテスト、ソースのエクスポート検証、ビルド、配信ファイルの検証、デプロイの予行演習、隔離した Worker の確認を行います。公開は行いません。

資料準備のテストには Python 標準ライブラリを使います。`python3` が見つからない場合は、Python が必要な検査をスキップします。`PYTHONOPTIMIZE` が設定されていてもアサーションが有効になるよう、検証スクリプトは `python3 -E` で実行し、`-O` と `-OO` は付けないでください。

| 個別のチェック | 実行する場面 |
| --- | --- |
| `npm run check:repo` | ドキュメントのリンク、コマンド、画面上のラベルを確認します。`npm ci` の前でも実行できます。 |
| `npm run check:workflow` | `npm ci` で依存パッケージをインストールしてから、バックアップ、チェック、リリースの各手順に加えた変更をテストします。 |
| `npm run test:source-evidence` | 公開リポジトリの外に保管している原本と照合し、教材の処理結果を確認します。 |
| `npm run test:worker -- --isolated` | ビルド済みのサイトで一時的なローカル Worker を起動し、公開ルート、アクセス制限のあるルート、リソースの ZIP ファイルを確認します。プレビュー用のポートは使いません。 |
| `npm run test:worker` · `npm run test:first-screen` | ポート 8787 のプレビューを `dist` と照合し、14 言語それぞれで Chrome のコンテキストを新規に作成して「今日」の読み込みを計測します。 |
| `npm run test:sync` · `npm run test:mcp` | ローカル Worker、一時的な D1 データベース、模擬プロバイダーを使って同期と MCP をテストします。共有の期限切れを確認するには、MCP テストに `-- --check-share-expiry` を追加します。 |
| `npm run worker:types -- --check` | Worker の設定や Wrangler を変更した後に型を確認します。 |
| `npm run test:e2e -- tests/browser/writing` | ポート 8787 のビルド済みサイトのプレビューとポート 5173 のテストデータ用サーバーを使い、執筆機能をテストします。 |
| `npm run test:offline` · `npm run test:update` | テスト用データを使ったオフライン動作と更新後の復旧を検証します。以前のビルドとの比較には `node tests/sw-update.mjs --previous-dist=/path/to/previous/dist` を使います。 |

ローカルでブラウザーテストをすべて実行するには Chrome と Playwright の WebKit が必要です。`npx playwright install webkit` で WebKit をインストールします。`npm run test:e2e` の実行前にサイトをビルドしてください。ポート 8787 で起動済みのプレビューと、ポート 5173 の **test-fixtures** サーバーを再利用できます。通常の Vite サーバーではテストデータが異なります。テスト中は再ビルドしないでください。`npm run test:offline` はポート 8788 を空けて別途実行します。ブラウザーとオフラインのテストデータは、プロジェクトのコピーごとに `output/test-fixtures` に保存されます。

`node tests/sw-update.mjs --assistant-recovery --previous-dist=/path/to/previous/dist` には、共通のモデル設定と MCP 設定を含む別の旧ビルドを指定します。一時的なブラウザープロフィールで実際に Service Worker を更新し、暗号化されたキー、全体用と読解用のモデル選択、MCP エンドポイントをオフラインで確認します。その後、模擬応答を使って復元したキーをテストします。

### 本番用バンドル {#production-bundles}

`npm run build` に続けて `npm run check:dist` を実行します。[配信ファイルの検査](../../../scripts/check-dist.mjs)ではサービスワーカーと公開ファイルを確認します。`dist/assets` 内の JavaScript ファイルは、モジュールワーカーや図の描画用チャンクを含め、1 ファイルあたり 500,000 バイトが上限です。[チャンクのグループ分け](../../../scripts/build-chunks.ts)により、各機能のデータとエディターのコードは必要なときに読み込まれます。[エンジンの分割処理](../../../scripts/bundle-modules.ts)はバンドル済みの ESM 依存関係を扱います。依存関係を変更したら、ビルド済みのプレビューで Word の編集、PDF の読み込み、オフラインでの復旧を試してください。

ダウンロード用パッケージの更新が中断した場合は、`content/resource-packs.json.retiring.tmp` を残し、同じ入力ファイルで `npm run packs:build` を再実行します。一覧にない ZIP ファイルが更新を妨げている場合は、移動する前に出所を確認してください。

### ガイドと「このアプリについて」 {#guides-and-about}

[英語版のガイド](../../../README.md)と `docs/README.*.md` の 13 言語の翻訳は、同じアンカーと公開リンク先を使います。簡体字中国語版では、ファイル名に `zh-CN`、[画面の文言](../../../src/locales/zh-Hans/messages.json)に `zh-Hans` を使います。各言語の画面に操作項目の名前を合わせ、`npm run check:repo` でリンク、コマンド、ラベルを確認します。

[「このアプリについて」](../../../src/app/About.tsx)は全言語で同じ[英語の本文](../../../src/app/aboutCopy.ts)を表示します。戻るリンクと[メタデータ](../../../src/shared/seo.ts)は画面の言語に合わせて変わります。[クレジット一覧](../../../content/about-credits.json)を出典の権利表示と照合してください。このページやクレジット、配信する権利表示、各言語の `seo.json` を変更すると、ビルド結果に影響します。ビルド後に `npx vitest run tests/aboutCredits.test.ts tests/seo.test.ts` と `npm run test:e2e -- tests/browser/about` を実行し、ローカルのライセンスへのリンクは[オフラインテスト](../../../tests/offline/about.spec.ts)で確認します。

[間接依存パッケージの索引](../../../content/about-packages.json)はブラウザー用ビルドのソースマップと、サービスワーカーやサーバーにコードを提供するモジュールから作成します。ビルド後に `node scripts/about-packages.mjs` で索引を照合します。依存関係を変更した場合は、`node scripts/about-packages.mjs --write` を実行して差分を確認し、再ビルドします。[監査スクリプト](../../../scripts/about-packages.mjs)はバンドル内に同じパッケージの複数のコピーがあれば、それぞれの告知を残します。組み込まれた WebAssembly、フォント、データ、アイコンについては各コンポーネントの告知を個別に確認してください。

### ドキュメントサイトの保守 {#documentation-site}

公開記事の一覧は `docs/site/catalogue.json` で管理します。各言語の `docs/site/<locale>` に Markdown でチュートリアルを追加し、冒頭のメタデータに `title` と `description` を記入します。記事のスラッグと `{#check}` などの見出し ID は全言語で統一し、維持してください。`public/docs-media` の画像には架空のデータを使い、個人の記録、過去の作業メモ、公開に制限のある資料は一覧に含めません。

参照資料は原文と翻訳を一緒に修正します。リンク、コード、例を確認してから、元ファイルの SHA-256 値 `digest` と更新日 `updated` を変更します。`npm run build` と `npm run test:worker -- --isolated` を実行します。`/docs` でブラウザーの言語への追従と手動選択を試し、JavaScript が無効でも記事が読めること、再読み込み後も節へのリンクが機能することを確かめます。

モデルパッケージでは同梱の権利表記を `source` に指定し、`original` は省略します。英語を含む各言語に閲覧用の文書があります。同梱の文書を編集すると、パッケージのハッシュ値が変わります。

### アシスタントへのリクエスト {#assistant-requests}

執筆、構造木、相棒の作成、練習の採点では[モデル選択画面](../../../src/app/api/AssistantModels.tsx)を共用します。API モデルを使う 4 つの経路では、省略できる出力上限はプロバイダーに任せます。Anthropic Messages では `max_tokens` が必須です。Worker はモデル一覧の値を使い、値がなければモデル情報を照会します。どちらにも値がない場合だけ 8192 を使います。データが 5 分間届かないと、クライアントはリクエストを終了します。受信中のストリームに総時間の上限はありませんが、バッファにためる応答、イベント、ツールの引数にはそれぞれメモリ制限があります。プロバイダーが出力の長さの上限で生成を停止した場合は、手動で再試行してください。

プロジェクトのルートで `node tests/assistant-worker.mjs` を実行します。[ローカル Worker のテスト](../../../tests/assistant-worker.mjs)では上流へのリクエストをすべて捕捉し、Responses を含む 4 つの AI 経路、SDK のツールサーバー、許可リストとの完全一致、JSON とストリーミングの応答、複数のチャンクにまたがる Unicode 文字、プロバイダーのエラー、ツールの代替処理、同時リクエストを検証します。キーの設定やプレビューの起動は不要です。文書、構造木、相棒、採点の動作はブラウザーテストで確認します。

[ウェブサイトペアリング](../../../worker/agentPairs.ts) および [OAuthクライアント](../../../docs/mcp-clients.md#use-a-native-mcp-connector) は、別々のテーブルと認可を用いて [タスクキュー実装](../../../worker/agents.ts) を共有しています。使い捨てのコードで登録できるのはタスクの受信先だけです。ブラウザからのアクセスには、同一オリジンの HttpOnly Cookie と、タブとプロファイルの組み合わせごとのグループが必要です。Worker は招待コード、クライアントの Bearer トークン、ブラウザーの証明をハッシュ化して保存します。処理待ちのタスク本文と応答は、受信者、ジョブ、送信方向を追加認証データとして AES-GCM で暗号化します。各キューが一度に受け付ける有効期限内のジョブは 1 件だけです。ジョブを取得すると、その状態がアトミックに更新されます。 [D1バッチ](https://developers.cloudflare.com/d1/worker-api/d1-database/#batch)は、キューの状態と暗号化されたデータを一緒にコミットします。受信を確認すると、そのジョブの暗号化されたデータ片を削除します。[デプロイの前提条件](../../../worker/identity-setup.md#writing-mcp-connections)

ビルド後に `npm run test:mcp` を実行し、OAuth、サイトでのペアリング、オプションの検証、応答の配信、キャンセルを確認します。[隔離したブラウザーでのテスト](../../../tests/agent-pairs.mjs)では公開オリジン宛てのリクエストをすべて捕捉し、模擬エージェントを使って信頼済みの[設定コード](../../../docs/lingfern-agent.en.md)を実行します。[CLI アダプターのテスト](../../../tests/browser/agent-pairing.spec.ts)では `python3` とテスト専用の PATH に置いた模擬実行ファイルを使います。どちらのテストも外部モデルへのアクセスは確認しません。[Codex のアプリサーバー](https://developers.openai.com/codex/app-server)はメタデータを提供します。[Codex exec](https://developers.openai.com/codex/cli/reference) または [Claude Code の出力モード](https://code.claude.com/docs/en/cli-reference)で応答を生成するのは、対応するエージェントが任意の補助ツールを実行したときだけです。タスクの内容や画像データをプロセスの引数に渡さないでください。

[リクエストの管理](../../../src/app/api/request.ts)と[検証](../../../src/app/api/turn.ts)では、Vercel の[チャット](https://github.com/vercel/ai/blob/main/packages/ai/src/ui/chat.ts)と[ツールパーサー](https://github.com/vercel/ai/blob/main/packages/ai/src/generate-text/parse-tool-call.ts)のキャンセルおよび修正処理を参考にしています。キャンセル済みのリクエストや新しいリクエストに置き換わったものが、後のターンを完了させることはありません。検証に失敗した場合は一度だけ修正でき、通信が途切れた場合はそのターンを終了します。

[共有デコーダー](../../../src/shared/providerStream.ts)はアクションを返す前に完了を確認します。上流のプロトコル変更に関しては、[OpenAIの選択処理](https://github.com/openai/openai-node/blob/main/src/lib/ChatCompletionStream.ts)、[Anthropicのコンテンツブロック](https://github.com/anthropics/anthropic-sdk-typescript/blob/main/src/lib/MessageStream.ts)、および[eventsource-parserの行処理](https://github.com/rexxars/eventsource-parser/blob/main/src/parse.ts)を比較してください。エディターは保存前に対象とリビジョンを確認します。

モデル一覧の取得には、常に元のプロバイダーの URL を使います。続きは [Claude のページ分割規則](https://platform.claude.com/docs/en/api/models/list)や [Gemini のページトークン](https://github.com/googleapis/googleapis/blob/master/google/ai/generativelanguage/v1beta/model_service.proto)に従って取得します。カスタムゲートウェイは一覧を直接返すか、`data` または `models` に入れて返せます。応答に含まれる別の URL にはアクセスしません。

[送信用プロキシ](../../../worker/externalMcp.ts)は [Streamable HTTP](https://modelcontextprotocol.io/specification/latest/basic/transports/streamable-http) の一部を実装しています。新しい検出方式を[従来の初期化とセッション管理](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports)とは別に確認します。ブラウザーでは永続的なサーバートークンを使いません。[公式 SDK](https://github.com/modelcontextprotocol/typescript-sdk) が受信した MCP リクエストを処理し、テストサーバーも提供します。SDK の[ブラウザー用バリデーター](https://github.com/cfworker/cfworker/tree/main/packages/json-schema)は時間制限付きの Web Worker で入力と構造化出力を検証します。未知のスキーマ方言や解決できない参照があると、実行または結果の共有が止まります。`tests/mcp-transport.test.ts` はアダプターを確認し、`tests/browser/assistant-runtime.spec.ts` はローカルの SDK サーバーと模擬モデルを使ってビルド済みの画面を検証します。

[プランナー](../../../src/app/api/toolLoop.ts)は会話のターンごとに呼び出しを記録します。Chat Completions、Messages、Responses、Gemini では、条件を満たすネイティブツールの結果を呼び出し ID に対応付けて送り返します。テキスト形式の計画やプロバイダーが ID を返さない場合には、承認済みの資料を別のリクエストで送信します。非公開の推論状態を必要とするプロトコルでは、確認した資料を使って新しいリクエストを開始します。Responses アダプターは保存を無効にするよう指定し、完了時の出力全体を読み取ります。[プランナーのテスト](../../../tests/provider-runtime.test.ts)では、引数の分割、無効な送信先、重複呼び出し、キャンセル、読み取りの中断を検証します。ページ上の操作は計画とは別に処理し、個別に入力とリビジョンを確認します。

### 今日の相棒 {#todays-companion}

`node scripts/growth-resources.mjs --check` で[形式とサンプル](../../../docs/growth.md)を実行時のスキーマと内蔵の図柄に照らして確認します。更新には `node scripts/growth-resources.mjs --overview` を使います。隔離した Chrome と架空のデータで 40 種類の作品をそれぞれ 4 段階の成長時点で描画し、`output/playwright/growth/overview.html` と 3 枚の PNG 一覧画像に出力します。読み込み可能な ZIP サンプル 2 件と制作用のプロンプト例も生成します。

相棒の機能を確認するには `npx vitest run tests/growth*.test.ts` と `npm run test:e2e -- tests/browser/growth` を実行します。オフラインテストでは作品と画像の復旧を確認します。作成、キャンセル、再試行のテストにはローカルの模擬モデルを使います。プロファイルのバックアップと復元、端末間の同期、作品単体の読み込みと書き出しは別々に検証します。

### 更新テストの再現手順 {#repeatable-update-matrix}

両方のビルドに実際に使った入力を記録します。それぞれ別のチェックアウトと固有のロックファイルを使ってください。以前のチェックアウトに[テストマトリクスの実行スクリプト](../../../tests/sw-update-matrix.mjs)がなければ、候補側のものを使います。

```bash
node tests/sw-update-matrix.mjs --record /absolute/dist COMMIT_SHA NODE_VERSION LOCKFILE_SHA256 'npm run build'
LINGFERN_SW_TEST_DIST=/absolute/candidate/dist node tests/sw-update-matrix.mjs /absolute/previous/dist /absolute/previous-retained/dist
```

直前のビルドと候補ビルドで、遅延読み込みする 4 つのモジュール（Dictionary、TreeDiagram、IpaChart、GrammarLookup）のハッシュがすべて同じ場合は、少なくとも 1 つが異なる別の旧ビルドを記録してください。開いたままのタブをテストするため、そのパスを第 2 引数に指定します。それ以外の場合は第 1 引数だけで十分です。同一ビルドの待機中の Service Worker だけでは、ビルドをまたぐ復旧を確認できません。

## 端末上での Word 文書の変換 {#local-word-conversion}

オプションの macOS アダプターは `sandbox-exec` でネットワークを遮断して変換します。`pandoc` を `PATH` に追加してください。DOC の入力と DOC／PDF の出力には `soffice`、PDF の入力には `pdftotext` も必要です。スキャンした PDF にはテキスト層が必要です。入出力形式を分け、新しい保存先を指定してください。入力および出力はそれぞれ 24 MiB 以内でなければなりません。[ブラウザ形式のサポート](../../../docs/writing.md#storage-and-exchange)

```sh
node scripts/writing-convert.mjs source.doc converted.html
node scripts/writing-convert.mjs draft.docx exported.doc
node scripts/writing-convert.mjs draft.md exported.docx
node scripts/writing-convert.mjs source.pdf extracted.md
```

ブラウザーから LibreOffice で DOC を書き出すには、`soffice` を `PATH` に追加し、通常のプレビューを停止します。次の 2 つのコマンドを別々のターミナルで実行し、テスト用のプロファイルで動作を確認します。

```sh
npx wrangler dev --env local --local --ip 127.0.0.1 --port 8789
node scripts/writing-doc-preview.mjs
```

`http://127.0.0.1:8787` を開いて DOC への書き出しを確認します。生成した DOCX ファイルが 4,000,000 バイトを超える場合、Lingfern は内蔵の変換機能を使います。

## メンテナンス {#maintenance}

依存パッケージを追加した場合は、[「このアプリについて」のクレジット](../../../content/about-credits.json)を更新して `npm run notices` を実行し、`npx vitest run tests/aboutCredits.test.ts` で確認します。ビルド済みのサイトで出典へのリンクとライセンスのオフラインコピーを確認します。インストールしたパッケージに加え、加工して使用した素材も記載してください。

[構造木の言語判定](../../../src/shared/tree-language.ts)には端末上で動く超小型の ELD モデルを使います。言語判定や[解析器の選択](../../../docs/tree-analyzers.md)を変更したら `npx vitest run tests/tree-language.test.ts tests/tree-analyzers.test.ts` を実行してください。

`npm run dictionary:index` で辞書の検索候補、語形変化の対応表、品詞索引を生成します。`npm run dictionary:check` ではファイルに書き込まずに内容を検証できます。

`npm run tree:lexicon` で構造木の語彙辞書を再生成します。抽出規則を変更したら `python3 scripts/build-dictionary.py --clause-frames release.zip --check` で結果を確認します。係り先が曖昧な場合や品詞が確定しない場合は文脈に照らして確認してください。[モデルの再構築](../../../scripts/tree-neural/README.md) · [リソースパッケージ](../../../community-content.md#reference-resources)

[ソース復元](../../../docs/project-backups.md) · [プロフィールバックアップ](../../../README.md#readme-backup) · [認証設定](../../../worker/identity-setup.md) · [リリースおよび復元](../../../docs/release-runbook.md)
