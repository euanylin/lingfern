---
title: "Lingfern のローカル開発とビルドの確認"
description: "開発用プレビューを起動し、ビルド済みサイトを検証します。画面の読み込みや文書変換の問題を調べる手順も掲載しています。"
---

## ローカルプレビュー {#local-preview}

[今日](http://127.0.0.1:8787/today)を構築した後、[セットアップコマンド](../../../README.md#readme-development)に従ってください。[`.nvmrc`](../../../.nvmrc)からNode.jsを使用し、リポジトリのルートでコマンドを実行します。合成プロファイルを使用します。

ライブ編集を行う場合は、`npm run dev`を別のターミナルで実行してください。Viteは、API、MCP、OAuthリクエストを`127.0.0.1:8787`にあるワーカーに送信します。各ポートには、別々のブラウザストレージがあります。Playwrightと併用して編集する場合は、`npm run dev -- --port 5197 --strictPort`を使用してください。そうすることで、fixtureサーバーが5173を利用できるようになります。

デフォルトのローカルプレビューでは、`/api/session` へのリクエストは HTTP 503 と `AUTH_NOT_CONFIGURED` を返します。[Worker checks](../../../scripts/check-worker.mjs) がこの応答を確認します。ローカルプロファイル、Today、About は正常に動作します。隔離されたクライアントおよびペアリングフローでは `npm run test:mcp` を使用します。

## 検証項目 {#checks}

```sh
npm run check -- --plan
npm run check
npm run check -- --full --browser
```

[Selection](../../../scripts/local-check.mjs) は未コミットのパスを使用しています。コミット済みのワークを含めるには `--full` を使用し、インタラクションカバレッジを取得するには `--browser`、Vitest および Playwright を1つのワーカーに制限するには `--serial` を使用します。Node のビルトインテストランナーは独自のコンカレンシー設定を持ちます。フルローカルチェックは、lint、ポータブルテスト、ソースエクスポート検証、ビルド、アセットチェック、デプロイメントドライラン、および分離されたWorkerを実行します。ビルドの公開は行われません。

| 別々のチェック | どのようなタイミングで使用するか |
| --- | --- |
| `npm run check:repo` · `npm run check:workflow` | 依存関係のインストールまたはワークフローの変更以前のドキュメント |
| `npm run test:source-evidence` | 公開チェックアウト外でオリジナルファイルを保持しながらソース準備 |
| `npm run test:worker -- --isolated` | 構築されたサイトを使用して一時的なローカル Worker を開始し、公開ルートとプライベートルートを確認し、リソース ZIP を確認せよ。プレビューポートを使用しない。 |
| `npm run test:worker` · `npm run test:first-screen` | 8787 でのプレビューを `dist` と比較し、すべての 14 ロケールについて、新規の Chrome コンテキストで Today を測定する。 |
| `npm run test:sync` · `npm run test:mcp` | ローカル Worker を演習し、一時的な D1 データベースおよびシミュレートされたプロバイダーを使用する。MCP テストに `-- --check-share-expiry` を追加して有効期限の確認を行う。 |
| `npm run worker:types -- --check` | Workerの設定またはWranglerの変更後 |
| `npm run test:e2e -- tests/browser/writing` | 現在のビルドと逆方向で記述。テストファイクス用に5173を空らせる。 |
| `npm run test:offline` · `npm run test:update` | オフライン用のフィクスチャと更新回復。以前のビルドと比較するには `node tests/sw-update.mjs --previous-dist=/path/to/previous/dist` を使用します |

完全なローカルブラウザツールキットにはChromeとPlaywright WebKitエンジンが必要です。後者のインストールは`npx playwright install webkit`で行います。実行前に`npm run test:e2e`をビルドしてください。このツールキットは、8787上の実行中のプレビューと5173上の**test-fixtures**サーバーを再利用できます。5173上の通常のViteサーバーは異なるデータを提供します。テスト中にビルドを安定させます。ポート8788が使用されていない状態で`npm run test:offline`を別々に実行してください。

`node tests/sw-update.mjs --assistant-recovery --previous-dist=/path/to/previous/dist` に、共有モデルおよびMCP設定を含む独自のビルドを付与することで、一時的なブラウザプロファイルで実際のサービスワーカー更新を有効にし、暗号化キー、グローバルおよび読み取りモデルの選択、MCPエンドポイントのオフライン状態を検証した後、回復されたキーを合成応答と比較検証する。

### 本番用バンドル {#production-bundles}

`npm run build`を実行してから`npm run check:dist`を実行します。[asset check](../../../scripts/check-dist.mjs)はサービスワーカーおよびパブリックファイルを確認します。デフォルトのJavaScript制限は`dist/assets`で、1ファイルあたり500,000バイト（モジュールワーカーを含む）です。ダイアグラムのレイアウト、パーサーおよびGraphvizのチャンクはそれぞれ600,000, 680,000 850,000バイトの制限を持ちます。[チャンクグループ](../../../scripts/build-chunks.ts)は機能データとエディタコードをラグリーメントインポートで隠します。[エンジンの分割](../../../scripts/bundle-modules.ts)は事前にバンドルされたESM依存関係を処理します。これらの依存関係を変更した後、Wordの編集、PDFインポート、およびオフライン回復を、ビルドされたプレビューに対して実行してください。

### ガイドと「About」ページ {#guides-and-about}

[英語ガイド](../../../README.md) および `docs/README.*.md` にある 13 に翻訳されたガイドは、アンカーポイントとパブリックデスティネーションを共有しています。簡体中文ガイドでは、ファイル名に`zh-CN`、[インターフェイス文字列](../../../src/locales/zh-Hans/messages.json)に`zh-Hans`を使用しています。各ロケールにコントロール名を対応させます。リンク、コマンド、ラベルの確認のために`npm run check:repo`を実行します。

[このアプリについて](../../../src/app/About.tsx) はすべてのロケールで同じ [英語のコピー](../../../src/app/aboutCopy.ts) を表示しています。バックリンクおよび[メタデータ](../../../src/shared/seo.ts) はインターフェイス言語に従います。[クレジットカタログ](../../../content/about-credits.json) およびソースノートを確認してください。 Aboutの変更、そのクレジット、サービス通知、またはロケールの`seo.json`がビルドされたサイトに影響を与える。ビルド後、`npx vitest run tests/aboutCredits.test.ts tests/seo.test.ts`と`npm run test:e2e -- tests/browser/about`を実行する。ローカルライセンスリンクの[オフラインチェック](../../../tests/offline/about.spec.ts)を含める。

[indirect package index](../../../content/about-packages.json)は、ブラウザビルドのソースマップおよびサービスワーカーおよびサーバーにコードを提供するモジュールの入力から導かれます。ビルド後に`node scripts/about-packages.mjs`を実行してインデックスを比較します。依存関係が変更された場合、`node scripts/about-packages.mjs --write`を実行し、差分を確認の上、再ビルドを行います。 [監査スクリプト](../../../scripts/about-packages.mjs)は、同じパッケージが複数のバンドルに含まれる場合も個別の通知を保持します。組み込みの WebAssembly、フォント、データ、アイコンについては、それぞれの通知を別途確認してください。

### ドキュメントサイトの保守 {#documentation-site}

公開記事の一覧は `docs/site/catalogue.json` で管理します。各言語の `docs/site/<locale>` に Markdown でチュートリアルを追加し、冒頭のメタデータに `title` と `description` を記入します。記事のスラッグと `{#check}` などの見出し ID は全言語で統一し、維持してください。`public/docs-media` の画像には架空のデータを使い、個人の記録、過去の作業メモ、公開に制限のある資料は一覧に含めません。

参照資料は原文と翻訳を一緒に修正します。リンク、コード、例を確認してから、元ファイルの SHA-256 値 `digest` と更新日 `updated` を変更します。`npm run build` と `npm run test:worker -- --isolated` を実行します。`/docs` でブラウザーの言語への追従と手動選択を試し、JavaScript が無効でも記事が読めること、再読み込み後も節へのリンクが機能することを確かめます。

### アシスタントへのリクエスト {#assistant-requests}

書き込み、構造ツリー、コンパニオンの作成および練習評価は、[モデルピッカー](../../../src/app/api/AssistantModels.tsx)を共有しています。APIモデルについては、4つのアシスタントルートがプロバイダーにオプションの出力制限を提供します。Anthropic Messagesには`max_tokens`が必要です。 Workerはモデルカタログの値を使用し、必要に応じてモデルを検索し、どちらも値を提供しない場合にのみ8192にフォールバックする。クライアントはデータが5分経過しても届かない場合、リクエストを終了する。アクティブなストリームには全体のタイムアウトは設けられない。個別にバッファリングされた応答、イベント、およびツール引数にはまだメモリガードが存在します。プロバイダーの長さ停止は手動リトライを必要とします。

プロジェクトのルートから `node tests/assistant-worker.mjs` を実行します。[ローカル Worker テスト](../../../tests/assistant-worker.mjs) はすべての上流リクエストをキャッチします。 4つのAIルート（Responsesを含む）およびSDKツールサーバー、正確なAllowlisting、JSONとストリーメッドリプライ、Unicodeの分割、プロバイダーエラー、ツールフェイルバック、並列リクエストをサポートしています。キーの必要なし、プレビューの実行も不要です。ドキュメント、ツリー、コンパニオン、および評価の動作については、ブラウザのスイートを使用します。

[ウェブサイトペアリング](../../../worker/agentPairs.ts) および [OAuthクライアント](../../../docs/mcp-clients.md#use-a-native-mcp-connector) は、別々のテーブルと認可を用いて [タスクキュー実装](../../../worker/agents.ts) を共有しています。一時的なコードはタスク受取者をのみ確立します。ブラウザからのアクセスには、同じオリジンのHttpOnlyクッキーおよびタブごと、プロファイルごとのグループが必要です。 Workerは招待、クライアントのbearer、およびブラウザの証明をハッシュ化して保存する。未処理タスクのボディおよび返信は、受信者、ジョブ、および方向を追加データとしてAES-GCMで暗号化する。各キューは未期限のジョブを1つだけ受け入れる。クレームは状態を原子的に変更する。 [D1バッチ](https://developers.cloudflare.com/d1/worker-api/d1-database/#batch)は、キューの状態と暗号化されたデータを一緒にコミットします。アノテーションの処理によって、暗号化されたデータは無効になります。[デプロイの前提条件](../../../worker/identity-setup.md#writing-mcp-connections)

OAuth、ウェブサイトペアリング、オプション検証、返信配信およびキャンセルをテストするために、`npm run test:mcp` をビルド済みのサイトで実行します。[隔離ブラウザテスト](../../../tests/agent-pairs.mjs) はすべての公開オリジンへのリクエストをキャプチャし、シミュレートされたエージェントとともに信頼できる [設定コード](../../../docs/lingfern-agent.en.md) を実行します。 [CLIアダプターテスト](../../../tests/browser/agent-pairing.spec.ts) は、プライベートPATH上の合成実行可能ファイルを使用したPython 3で実装されている。これにより外部モデルへのアクセスが確認されていない。[Codexアプリサーバー](https://developers.openai.com/codex/app-server) はメタデータを提供する。生成では、対応するエージェントがオプションのヘルパーを実行した場合にのみ [Codex exec](https://developers.openai.com/codex/cli/reference) または [Claude Code print mode](https://code.claude.com/docs/en/cli-reference) を使用する。タスクおよび画像データはプロセス引数に含めない。

[所有権の取得](../../../src/app/api/request.ts) および [検証](../../../src/app/api/turn.ts) は、Vercelの[チャット](https://github.com/vercel/ai/blob/main/packages/ai/src/ui/chat.ts) および[ツールパーサー](https://github.com/vercel/ai/blob/main/packages/ai/src/generate-text/parse-tool-call.ts) におけるキャンセルおよび修復パターンに従う。キャンセルまたは上書きされたリクエストは、後のターンを完了できない。検証失敗は1回の修正をトリガーできる。トランスポートの中断はターンを終了する。

[共有デコーダー](../../../src/shared/providerStream.ts)はアクションを返す前に完了を確認します。上流のプロトコル変更に関しては、[OpenAIの選択処理](https://github.com/openai/openai-node/blob/main/src/lib/ChatCompletionStream.ts)、[Anthropicのコンテンツブロック](https://github.com/anthropics/anthropic-sdk-typescript/blob/main/src/lib/MessageStream.ts)、および[eventsource-parserの行処理](https://github.com/rexxars/eventsource-parser/blob/main/src/parse.ts)を比較してください。編集者は保存前にターゲットとリビジョンを確認しています。

カタログの発見は、元のプロバイダーURLで[Claudeのページネーション](https://platform.claude.com/docs/en/api/models/list)および[Geminiのページトークン](https://github.com/googleapis/googleapis/blob/master/google/ai/generativelanguage/v1beta/model_service.proto)に従います。カスタムゲートウェイは、リストを提供できます `data` または `models`。発見はサーバーが提供するURLを追跡しません。

[outbound proxy](../../../worker/externalMcp.ts) は [Streamable HTTP](https://modelcontextprotocol.io/specification/latest/basic/transports/streamable-http) の制限されたサブセットを実装している。それは [legacy initialization and session management](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports) とは別に、現代の発見を独立して探求している。ブラウザは永続的なサーバートークンを使用しない。 [公式SDK](https://github.com/modelcontextprotocol/typescript-sdk)は受信されるMCPトラフィックを処理し、テストサーバーを提供します。その[browser validator](https://github.com/cfworker/cfworker/tree/main/packages/json-schema)は、Web Worker内で時間制限付きで入力と構造化された出力を検証します。未認識の方言や解決できない参照は実行や結果の共有をブロックします。 `tests/mcp-transport.test.ts` はアダプターを扱い、`tests/browser/assistant-runtime.spec.ts` はローカルSDKサーバーと合成モデルを使用して構築されたUIをテストする。

[planner](../../../src/app/api/toolLoop.ts) には、ターンごとの登録機能があります。チャット完了、メッセージ、応答、およびGeminiのリプレイ対象となるネイティブツール結果は、呼び出しIDに基づいて登録されます。テキストプランおよび省略されたプロバイダーIDは、承認された証拠をもとに別々のパスを使用します。プライベートな状態が必要な推論プロトコルでは、アダプターは検証された証拠をもとに新たに1回の処理を実行する。Responsesアダプターではストレージは必要とせず、完了した出力スナップショットを読み込む。 [プランナーのテスト](../../../tests/provider-runtime.test.ts)は、引数の分割、無効な受取人、重複呼び出し、キャンセル、および中断された読み取りをカバーしています。ページアクションは計画とは別に扱われ、独自の検証および修正チェックを経ます。

### 「今日」の学習パートナー {#todays-companion}

`node scripts/growth-resources.mjs --check` を使用して、[フォーマットと例](../../../docs/growth.md) を実行時スケーマおよび内蔵図面と比較します。更新するには `node scripts/growth-resources.mjs --overview` を実行します。これにより、4つの成長ポイントでの 40 デザインが `output/playwright/growth/overview.html` にレンダリングされ、3つのPNGシートに保存され、2つのインポート可能なZIP例とサンプルプロダクションプロンプトが提供されます。隔離されたChromeと合成データを使用しています。

ターゲットチェックのために `npx vitest run tests/growth*.test.ts` と `npm run test:e2e -- tests/browser/growth` を実行します。オフラインツールはアートワークおよび画像回復を試験します。作成、キャンセル、リトライテストではローカルモデルスタブを使用します。プロフィールアーカイブおよび同期のループを、ポータブルワークフォーマットとは別に検証します。

### 更新テストの再現手順 {#repeatable-update-matrix}

両方のビルドの実際の入力値を記録し、それぞれは別々のチェックアウトから来ており、それぞれに独自のロックファイルを持つようにする。古いチェックアウトがマトリクスランナー[matrix runner](../../../tests/sw-update-matrix.mjs)を持っていない場合は、その使用を検討する。

```bash
node tests/sw-update-matrix.mjs --record /absolute/dist COMMIT_SHA NODE_VERSION LOCKFILE_SHA256 'npm run build'
LINGFERN_SW_TEST_DIST=/absolute/candidate/dist node tests/sw-update-matrix.mjs /absolute/previous/dist /absolute/previous-retained/dist
```

元のビルドがすべての4つのラージ・チャンク（辞書、ツリーダイアグラム、IPAチャート、文法検索）と候補ビルドが共有可能である場合にのみ、別途保持されるタブのプレデッセントを提供する。同ビルドの待機作業者は、バージョン間の回復を示すことはできない。

## 端末上での Word 文書の変換 {#local-word-conversion}

オプションの macOS アダプターは `sandbox-exec` でネットワークを遮断して変換します。`pandoc` を `PATH` に追加してください。DOC の入力と DOC／PDF の出力には `soffice`、PDF の入力には `pdftotext` も必要です。スキャンした PDF にはテキスト層が必要です。入出力形式を分け、新しい保存先を指定してください。入力および出力はそれぞれ 24 MiB 以内でなければなりません。[ブラウザ形式のサポート](../../../docs/writing.md#storage-and-exchange)

```sh
node scripts/writing-convert.mjs source.doc converted.html
node scripts/writing-convert.mjs draft.docx exported.doc
node scripts/writing-convert.mjs draft.md exported.docx
node scripts/writing-convert.mjs source.pdf extracted.md
```

ブラウザ用DOCエクスポートをLibreOfficeで実行する際は、`soffice`を`PATH`に設定し、通常のプレビューを停止します。これらのコマンドは別々のターミナルで実行してください。アダプターの検証時には合成プロファイルを使用します。

```sh
npx wrangler dev --env local --local --ip 127.0.0.1 --port 8789
node scripts/writing-doc-preview.mjs
```

## メンテナンス {#maintenance}

新しい依存関係が追加された場合、[About credits](../../../content/about-credits.json) を更新し、`npm run notices` を実行して `npx vitest run tests/aboutCredits.test.ts` を確認してください。ビルドされたサイトでソースリンクおよびオフラインライセンスコピーを確認してください。変更されたアセットやインストールされたパッケージについても記録してください。

[言語検出](../../../src/shared/tree-language.ts)はローカルで追加小型のELDモデルを使用します。検出の変更または[解析選択](../../../docs/tree-analyzers.md)時に`npx vitest run tests/tree-language.test.ts tests/tree-analyzers.test.ts`を確認してください。

`npm run tree:lexicon` で木構造語彙を再生成します。`scripts/build-dictionary.py --clause-frames <source-zip> --check` で変更された抽出を確認します。曖昧な付属関係や解決されていないカテゴリは文脈による確認が必要です。[モデル再構築](../../../scripts/tree-neural/README.md) · [リソースパッケージ](../../../community-content.md#reference-resources)

[ソース復元](../../../docs/project-backups.md) · [プロフィールバックアップ](../../../README.md#readme-backup) · [識別情報設定](../../../worker/identity-setup.md) · [リリースおよび復元](../../../docs/release-runbook.md)
