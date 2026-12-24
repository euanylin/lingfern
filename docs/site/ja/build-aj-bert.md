---
title: "AJ-BERT のビルドとオフライン推論の検証"
description: "圧縮モデルを再生成し、ファイルと数値結果を照合した上で、対応端末でオフラインの英語句構造解析を検証します。"
---

対応端末で、[自動選択](../../../public/tree-parser/README.md#aj-bert)は、モデルとUDPipeが準備されている場合、AJ-BERTを使用します。孤立した比較を行う場合、編集画面でパーザーを明示的に選択し、生成された木のアクティブエンジンを確認してください。

2つのカスタムWebAssemblyカーネル、9パラメータのシェード、辞書およびテンソルの説明が1つのバージョン管理されたモデルを形成します。その中で、[モデルの注意書きおよびライセンスファイル](../../../public/resources/tree-aj-bert-v1/README.md)を一緒に保持してください。POSタグには、[UDPipeパック](../../../public/resources/tree-parser-v1/README.md)のみが必要です。[Charniak](../../../public/resources/tree-constituency-v1/README.md)はオプションのフォールバックを提供します。 AJパスはStanza、外部のベクトル、またはサーバーを使用しません。

## パッケージの再現 {#reproduce-the-pack}

公開およびリリースツリーの外で確認されたローカル入力を使用します。`inputs` に、これらの2つのファイルを含むディレクトリを設定します。ビルドまたはテストステップではチェックポイントがダウンロードされません。

| ファイル | ソース | SHA-256 |
| --- | --- | --- |
| `ptb_bert_graph.pth` | [著者チェックポイント 2a1f6bc](https://huggingface.co/kaiyuy/attach-juxtapose-parser-ptb-bert/tree/2a1f6bcfcb2d30e420cf3bb274a5cb6fb87c1fa4) | `c5aa6b8959aeca912c67ef9ab9f7f689528ba9b54e7cdc3ba622af2abbf6b016` |
| `vocab.txt` | [BERT large uncased](https://huggingface.co/google-bert/bert-large-uncased) | `07eced375cec144d27c900241f3e339478dec958f92fddbc551f295c992038a3` |

参照ホストは、macOS arm64 で Python 3.13.14, torch 2.13.0, numpy 2.5.1, tokenizers 0.21.4, Apple clang 21.0.0 (clang-2100.5.3.3)、Zig 0.14.1 および Node 24.24.0 でした。インストールされたJS依存関係を使用します。エクスポート機能は、CPUでPyTorchの重みのみモードでロードされる前に、入力のハッシュ値を確認します。インフェンスパラメータとラベル語彙のみを保持します。

リポジトリのルートから実行します。新しいプライベート `stage` ディレクトリを使用します。ピンされたツールに点 `python`、`clang`、`zig` を表示し、または `--cc` および `--zig` を使用してコンパイラパスを渡してください。

```sh
set -eu
tools=scripts/tree-neural/aj-bert
pack=public/resources/tree-aj-bert-v1
export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 PYTHONDONTWRITEBYTECODE=1
for run in 1 2; do
  python "$tools/export.py" "$inputs" "$stage/model$run" --work "$stage/build$run"
done
for first in "$stage/model1/"*; do
  file=$(basename "$first")
  cmp "$first" "$stage/model2/$file"
  cmp "$first" "$pack/$file"
done
node "$tools/verify.mjs" "$stage/model1"
```

ビルドは、シード 1220 を使用して、16 個ずつバッチ単位で 320 個の合成校正文を生成します。 0 から 23 のレイヤーを保持し、降下アクティベーション順序、1.5% の減衰、128 列のブロック、および3つの行スケーリングの精緻化を使用する。埋め込みとBERTレイヤーごとの6つの主要マトリクスは3ビットコードを使用する。ポジションテーブル、タスク投影およびグラフレイヤーは4ビットコードを使用します。スケール、バイアスおよび正規化は浮動小数点を保持します。ネイティブスケール検索は元の高速数学リダクション順序を使用します。ブラウザのアテンション実装では収縮および高速数学が無効になります。

期待される結合パラメータサイズは 148,788,404 バイトで、SHA-256 は `82db1da90c167be22f40ee49bc0140639fa91a4eb702cf799f3012891c076f84` です。コンパイラーや数値の違いにより再評価が必要です。リリース済みバージョンを上書きしないでください。 [worker](../../../public/tree-parser/aj-bert-v1.js)、[decoder](../../../public/tree-parser/aj-bert-model-v1.js) および manifest がモデルの構成、カーネル、語彙および品詞入力を定義する。新しいフォーマットには、互換性を保ちながら別々にバージョニングされたスクリプト、ヘッダー規則、およびアセットパスが必要となる。

## 数値の検証とオフラインでの動作確認 {#numerical-checks-and-offline-acceptance}

上記の最初のコマンドは、カーネルの算術演算、ビット展開、注意力処理を確認し、グラフの再使用と完全な再計算を比較した上で、合成テキストで両方のSIMDパスをテストします。2番目の引数として、パックディレクトリの後に`--kernels`を指定することで高速なカーネルチェックが可能です。オプションの浮動小数点比較では、`id` と `text` を使用するプライベート JSON 配列のレコードを用意します。すべての文レベルの入力および中間結果は、プライベートステージングディレクトリに保持します。

```sh
node --input-type=module - "$stage" <<'JS'
import { readFileSync, writeFileSync } from 'node:fs'
import { treebankTokens } from './public/tree-parser/hol-ccg-tokenizer-v1.js'
const dir = process.argv[2]
const data = JSON.parse(readFileSync(dir + '/speed.json', 'utf8'))
const tokens = data.map(({id, text}) => ({ id, leaves: treebankTokens(text) }))
writeFileSync(dir + '/leaves.json', JSON.stringify(tokens), { flag: 'wx' })
JS
python "$tools/reference.py" "$inputs" "$stage/leaves.json" "$stage/float.jsonl"
node "$tools/verify.mjs" "$pack" "$stage/leaves.json" "$stage/float.jsonl"
npm run build
npm run check:dist
for mode in aj standard light solo; do
  node "$tools/benchmark.mjs" "$mode" "$stage/speed.json"
done
```

floatチェックは、WordPiece IDと単語の終了位置を比較する。floatと量子化重み間のグラフ操作の差は別々にカウントされる。量子化フルグラフ、キャッシュされたグラフ、そして厳格なSIMD実行は一致しなければならない。 754-ケースの受付には、`id`、`text`（または`source`）および必要に応じて`gold`を含む順序付き配列を、[プロジェクトスコアラー](../../../scripts/tree-constituency-evaluation.mjs)が使用するネストされたペン形式で渡してください。スクリプトはループバックサーバを開始し、実際のパックをインストールして、インストールページを閉じ、オフラインのChromeページでパーサーおよび構築されたエディタワーカーを実行します。結果は集計データおよび要約のみを出力します。 psutilを使用したPythonインタプリタに`AJ_BENCH_PYTHON`を設定し、25msごとに最大の単一レンダラーのRSSをサンプリングする。

比較では同じ文の順序を使用します。タイミングサンプルでは、754-ケースシーケンスにおいて1ベースの位置1–124, 430および452が使用されます。最初のリクエストではキャッシュされたモデルの読み込みが含まれます。残りの 125 について中央値および最近傍ランク P95 を計算する。AJ、標準、軽量モードをそれぞれ3つの新しいブラウザプロセスで回転させる。中央値および最悪の実行結果を別々に報告する。インストール、全ページ編集、キャンセルは[browser tests](../../../tests/browser/tree-aj-bert.spec.ts)でカバーされています。

## パッケージ化とロールバック {#packaging-and-rollback}

バージョンディレクトリから4つの著作権ファイルを、13 が生成されたファイルと共に保持します。 [オフラインリソース](../../../scripts/offline-resources.mjs) に任意の置き換えを登録し、[ZIP生成](../../../scripts/resource-packs.mjs) から除外した上で、`npm run offline:manifest`、`npm run resources:catalogue`、`npm run offline:check`、`npm run packs:check`、`npm run resources:check` を実行します。配布前に [コンポーネントの利用許諾](../../../content/about-credits.json)、CSPおよび[リリースガイド](../../../docs/release-runbook.md)を確認してください。このパックには元のチェックポイント、最適化ステート、Penn Treebankテキストまたは評価資料が含まれていません。

AJ-BERTをローカルで使用しない場合、別のインストール済みの構文解析器または組み込みルールを選択してください。この方法はオフラインで動作し、編集された木構造とインストール済みの依存関係を保持します。自動選択に戻すことで通常の順序に戻します。リリースのロールバックでは、影響を受けるバージョンを提供しないで、互換性のあるキャッシュされたバージョンを保持し、最後に検証されたスクリプトおよびカタログを復元する。パッケージが欠落または互換性がない場合、ネットワーク修復なしにローカル解析にフォールバックする。
