---
title: "AJ-BERT のビルドとオフライン推論の検証"
description: "圧縮モデルを再生成し、ファイルと数値結果を照合した上で、対応端末でオフラインの英語句構造解析を検証します。"
---

対応端末では、AJ-BERT と UDPipe の両方が使えるとき、[自動選択](../../../public/tree-parser/README.md#aj-bert)で AJ-BERT が優先されます。解析器ごとに結果を比較するには、エディターで解析器を指定し、生成された木で実際に使われた解析器を確認します。

専用の WebAssembly カーネル 2 個、9 分割されたパラメーター、語彙表、テンソル定義は、同じモデルの一式として管理します。[モデルの権利表示とライセンスファイル](../../../public/resources/tree-aj-bert-v1/README.md)も一緒に保管してください。品詞タグ付けには別途 [UDPipe パッケージ](../../../public/resources/tree-parser-v1/README.md)だけが必要です。予備の解析器として [Charniak](../../../public/resources/tree-constituency-v1/README.md) も使えます。AJ-BERT では Stanza、外部ベクトル、サーバーを使いません。

## パッケージの再現 {#reproduce-the-pack}

公開およびリリースツリーの外で確認されたローカル入力を使用します。`inputs` に、これらの2つのファイルを含むディレクトリを設定します。ビルドまたはテストステップではチェックポイントがダウンロードされません。

| ファイル | ソース | SHA-256 |
| --- | --- | --- |
| `ptb_bert_graph.pth` | [著者チェックポイント 2a1f6bc](https://huggingface.co/kaiyuy/attach-juxtapose-parser-ptb-bert/tree/2a1f6bcfcb2d30e420cf3bb274a5cb6fb87c1fa4) | `c5aa6b8959aeca912c67ef9ab9f7f689528ba9b54e7cdc3ba622af2abbf6b016` |
| `vocab.txt` | [BERT large uncased](https://huggingface.co/google-bert/bert-large-uncased) | `07eced375cec144d27c900241f3e339478dec958f92fddbc551f295c992038a3` |

[ツールチェーンの設定](../../../scripts/tree-neural/aj-bert/toolchain.json)とプロジェクトにインストール済みの JavaScript 依存パッケージを使用します。エクスポーターは入力のダイジェストを検証し、PyTorch の重み専用モードで CPU に読み込んで、推論パラメーターとラベルだけを残します。

リポジトリのルートで実行し、`stage` には新しい非公開ディレクトリを指定します。`python`、`clang`、`zig` が指定のツールを指すことを確認します。コンパイラーのパスは `--cc` と `--zig` でも指定できます。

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

乱数シードを 1220 とし、較正用の合成文を 16 文ずつ合計 320 文生成します。第 0 層から第 23 層までを残し、二次モーメントを用いて活性値の降順で処理します。減衰率は 1.5%、ブロック幅は 128 列で、各行のスケールを 3 回調整します。埋め込みと BERT 各層の主要な 6 行列には 3 ビット、位置テーブル、タスクの射影、グラフ層には 4 ビットの符号を使います。スケール、バイアス、正規化パラメーターは浮動小数点のままです。ネイティブのスケール探索では元の fast-math の集約順序を保ち、ブラウザーのアテンション計算では浮動小数点演算の融合と fast-math を無効にします。

期待される結合パラメータサイズは 148,788,404 バイトで、SHA-256 は `82db1da90c167be22f40ee49bc0140639fa91a4eb702cf799f3012891c076f84` です。コンパイラーや数値の違いにより再評価が必要です。リリース済みバージョンを上書きしないでください。 [Web ワーカー](../../../public/tree-parser/aj-bert-v1.js)、[デコーダー](../../../public/tree-parser/aj-bert-model-v1.js) および manifest がモデルの構成、カーネル、語彙および品詞入力を定義する。新しいフォーマットには、互換性を保ちながら別々にバージョニングされたスクリプト、ヘッダー規則、およびアセットパスが必要となる。

## 数値の検証とオフラインでの動作確認 {#numerical-checks-and-offline-acceptance}

上のコマンド群の最後に実行する `verify.mjs` は、カーネルの演算、ビットの展開、アテンションを検証します。次に、計算グラフの再利用と全体の再計算の結果を比較し、合成文で両方の SIMD 経路をテストします。カーネルだけを確認するには、パッケージのディレクトリに続く第 2 引数に `--kernels` を指定します。浮動小数点版と比較する場合は、非公開のファイル `$stage/speed.json` に、各項目が `id` と `text` を含む JSON 配列を保存します。文ごとの入力と中間結果はすべて非公開の作業ディレクトリに保管します。

```sh
node --input-type=module - "$stage" <<'JS'
import { readFileSync, writeFileSync } from 'node:fs'
import { treebankTokens } from './public/tree-parser/hol-ccg-tokenizer-v1.js'
const dir = process.argv[2]
const data = JSON.parse(readFileSync(dir + '/speed.json', 'utf8'))
const tokens = data.map(({id, text, source}) => ({ id, leaves: treebankTokens(text ?? source) }))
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

`verify.mjs` は WordPiece の ID と語末の位置を照合します。`matchingFloatActions` では、浮動小数点の重みと量子化した重みでグラフ操作の列が完全に一致した文の数を別に集計します。量子化したモデルの全体再計算、グラフの再利用、厳密な SIMD 経路の結果はすべて一致する必要があります。

754 件の検証では、`benchmark.mjs` に指定の順序で並べた配列を渡します。各項目には `id` と `text`（または `source`）を含めます。すべての項目に `gold` がある場合に限り、F1 を算出します。このフィールドには[プロジェクトの採点ツール](../../../scripts/tree-constituency-evaluation.mjs)が使う入れ子の Penn 形式を用います。スクリプトはループバックサーバーを起動し、実際のパッケージをインストールしてからそのページを閉じ、オフラインの Chrome で解析器とビルド済みのエディター用 Worker を実行します。出力は集計結果とダイジェストだけです。単一のレンダラープロセスの RSS の最大値を 25 ミリ秒ごとに記録するには、`AJ_BENCH_PYTHON` に psutil を導入済みの Python インタープリターを指定します。

時間を計測するときは、全 754 件から別途サンプルを抽出します。

```sh
node --input-type=module - "$stage" <<'JS'
import { readFileSync, writeFileSync } from 'node:fs'
const dir = process.argv[2]
const data = JSON.parse(readFileSync(dir + '/speed.json', 'utf8'))
if (!Array.isArray(data) || data.length !== 754) throw Error('Expected 754 cases')
const sample = [...data.slice(0, 124), data[429], data[451]]
writeFileSync(dir + '/timing.json', JSON.stringify(sample), { flag: 'wx' })
JS
for mode in aj standard light  standard light aj  light aj standard; do
  node "$tools/benchmark.mjs" "$mode" "$stage/timing.json"
done
```

比較では同じ文の順序を使用します。タイミングサンプルでは、754 件のうち、先頭を 1 として 1～124、430、452 番目の文が使用されます。最初のリクエストではキャッシュされたモデルの読み込みが含まれます。残りの 125 件から中央値と最近順位法による P95 を求めます。AJ、標準、軽量の実行順を入れ替え、各モードを新しいブラウザープロセスで 3 回ずつ測定します。中央値と最も遅い回の結果は別々に報告します。インストール、全ページ編集、キャンセルは[ブラウザーテスト](../../../tests/browser/tree-aj-bert.spec.ts)でカバーされています。

## パッケージ化とロールバック {#packaging-and-rollback}

対象モデルのディレクトリにある 4 つの権利表示ファイルと、生成された 13 ファイルを一緒に保管します。 [オフラインリソース](../../../scripts/offline-resources.mjs) に任意の置き換えを登録し、[ZIP生成](../../../scripts/resource-packs.mjs) から除外した上で、`npm run offline:manifest`、`npm run resources:catalogue`、`npm run offline:check`、`npm run packs:check`、`npm run resources:check` を実行します。配布前に [コンポーネントのクレジット](../../../content/about-credits.json)、CSPおよび[リリースガイド](../../../docs/release-runbook.md)を確認してください。このパックには元のチェックポイント、オプティマイザーの状態、Penn Treebankテキストまたは評価資料が含まれていません。

端末で AJ-BERT を使わない場合は、導入済みの別の句構造解析器か内蔵ルールを選びます。オフラインでも切り替えられ、編集した木とインストール済みの依存パッケージは残ります。自動選択に戻すと通常の優先順に戻ります。公開後にロールバックする場合は、問題のあるモデルの配布を停止し、互換性のあるキャッシュは保ったまま、最後に検証したスクリプトとカタログを一緒に復元します。パッケージがない場合や互換性がない場合は、ネットワーク経由で修復せず、端末上で別の方法で解析します。
