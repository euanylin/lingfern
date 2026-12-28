---
title: "ニューラル構文解析器のパッケージの再構築"
description: "Stanza や Hol-CCG などの依存関係を比較し、ブラウザー用データの生成に必要な入力と再現性の確認手順を示します。"
---

[editor](../../../docs/structure-tree.md#选择英语离线分析器) は、樹構造ごとにインストールされた英語のパーサーを選択します。2つの Stanza パッケージは異なるタスクを担当しています。両方とも UDPipe パッケージを必要とし、AJ-BERT にもUDPipeパッケージが必要です。Hol-CCG は独自のトークナイザーを使用します。[ローカルな形態学辞書](../../../docs/tree-analyzers.md) はこれらの文法モデルとは別に提供されます。

対応端末では、自動選択は英語の構文木用に完全にインストールされた [AJ-BERT parser](../../../scripts/tree-neural/aj-bert/README.md) を優先します。この 24層モデルは、直接WebAssemblyカーネルを使用し、9つのパッケージ化されたシャードと別途のUDPipeインストールを用います。以下に示すONNXステップは、その他のモデルをカバーしています。

## ビルドを正確に再現するための入力 {#inputs-for-an-exact-rebuild}

- Hol-CCG は [source revision 0213ca8](https://github.com/ryosuke-yamaki/hol-ccg/tree/0213ca85d2397c5a4fb2c03bc1b20cf1a6283d26) および [RoBERTa-base チェックポイント 5d8a7ea](https://huggingface.co/ryosuke-yamaki/hol-ccg-roberta-base/tree/5d8a7eaeafbc5b91562b2ce1249042627bbf09d4) を使用します。ソースモデルの treebank ルールが適用されます。
- Stanzaの構文解析は[pinned Englishモデルファイル](https://huggingface.co/stanfordnlp/stanza-en/tree/v1.13.0/models)を使用します。チェックポイントディレクトリは、ローカルの`en`モデルディレクトリで、`constituency/ptb3-revised_charlm.pt`、`pretrain/conll17.pt`、および`forward_charlm/1billion.pt`と`backward_charlm/1billion.pt`の両方を含む。
- Stanzaの依存関係は[別々の英語モデルリビジョン](https://huggingface.co/stanfordnlp/stanza-en/tree/03960e981a2e7e86151a898a8e675d2026cecc73/models)を使用します。`pos/ewt_nocharlm.pt`、`depparse/ewt_nocharlm.pt`、`pretrain/conll17.pt`を別々の`en`ディレクトリの下に配置します。 [エクスポーター](../../../scripts/tree-neural/export_dependency.py)は、3つのファイルのSHA-256を確認した上でそれらをロードする。
- StanzaおよびHol-CCGのPython依存関係をそれぞれのローカル環境に配置してください。ネイティブモデルファイルをロードする際は、確認済みのピンされたチェックポイントを使用してください。
- [CoNLL 2017 ベクトル用語](../../../public/resources/tree-dependency-v1/README.md#word-vectors-and-noncommercial-use) を、モデルリポジトリの Apache-2.0 の宣言とは独立して確認してください。Stanza の各パッケージがこれらの埋め込みを使用しています。リリース前に [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) と照らし合わせ、意図された使用方法および配布方法を確認してください。
- ブラウザでは、ピン留めされた ONNX Runtime Web CPU WASM ビルドと Hugging Face tokenizer が使用されます。インストール済みモジュールは `dist/ort.wasm.bundle.min.mjs` および `dist/tokenizers.min.mjs` で、そのソースマップ参照は削除されています。同じ ONNX Runtime の npm ビルドに含まれる元の `dist/ort-wasm-simd-threaded.wasm` を使用します。パッケージ作成時に Node が `scripts/portable-wasm.mjs` を実行し、入力ファイルのハッシュを確認して、診断メッセージのビルドパスを同じ長さの相対パスに置き換えます。実行コードとモデルの重みは変わりません。

## 一時配置と検証 {#stage-and-verify}

それぞれのPython環境にその対応する制約を設定します。

```sh
# Hol-CCG
python -m pip install 'torch==2.13.0' 'transformers==5.14.1' 'onnx==1.23.2' 'numpy==2.5.5'
# Stanza constituency
python -m pip install 'stanza==1.15.1' 'torch==2.15.0' 'onnx==1.23.2' 'numpy==2.5.5'
# Stanza dependency (Python 3.13)
python -m pip install 'stanza==1.15.1' 'torch==2.15.0' 'onnx==1.23.0' 'numpy==2.5.5'
```

ピンされたブラウザパッケージからマッチングされた WASM、バンドル、トークナイザーファイルを使用します。

```sh
npm pack onnxruntime-web@1.31.1 @huggingface/tokenizers@0.2.0
```

各エクスポートツールは独自のPython環境で実行してください。リポジトリのルートから、例では確認済みのローカル入力データと、アプリケーション外の新しいエクスポートおよびステージングディレクトリを指定します。`$ort_wasm` は元のONNX Runtime WASMファイルです。Hol-CCGの場合、`$checkpoint` にはトークナイザファイルも含まれている必要があります。

```sh
python scripts/tree-neural/export_hol_ccg.py "$checkpoint" "$exported"
python scripts/tree-neural/package_models.py hol-ccg "$exported" "$ort_wasm" "$staged" --checkpoint "$checkpoint"

python scripts/tree-neural/export_stanza.py "$stanza_en" "$stanza_exported"
python scripts/tree-neural/package_models.py stanza "$stanza_exported" "$ort_wasm" "$stanza_staged"

python scripts/tree-neural/export_dependency.py "$dependency_en" "$dependency_exported"
python scripts/tree-neural/package_models.py dependency "$dependency_exported" "$ort_wasm" "$dependency_staged"
```

英語の依存解析ワーカーは、単語境界、ラマ（lemmas）およびフォールバックのために元のUDPipe出力を使用する。2つのONNXセッションは、1つの行量子化ベクトルテーブルを共有する。 Workerはこの文の行のみを展開し、タガーのXPOSインデックスをパーザーの語彙にマップし、単一ルートの最大スパンツリーをデコードする。[パッキング通知](../../../public/resources/tree-dependency-v1/README.md)および[デコードチェック](../../../tests/tree-dependency-decoder.test.mjs)を参照。グラフ、メタデータ、ベクトルチャンク、およびランタイムを一緒に保持する。ローカルで元に戻すには、Offline content から Stanza の依存関係パッケージのみを削除します。独立した UDPipe パッケージは引き続き動作します。

verified pack を統合する際には、その署名付きの README およびライセンスを保持してください。`npm run offline:manifest` および `npm run resources:catalogue` を使用してオフラインマニフェストおよびランタイムカタログを再生成し、その後 raw-sentence およびオフラインエディタチェックを再実行してください。Stanza および Hol-CCG は、個別に検証されたライブラリのダウンロードを使用します。 [リソースパッケージ](../../../community-content.md#reference-resources) および [9ビュー回帰](../../../tests/tree-nine-form-audit.test.ts) をご確認ください。
