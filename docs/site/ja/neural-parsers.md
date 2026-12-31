---
title: "ニューラル構文解析器のパッケージの再構築"
description: "Stanza や Hol-CCG などの依存関係を比較し、ブラウザー用データの生成に必要な入力と再現性の確認手順を示します。"
---

[構造木のエディター](../../../docs/structure-tree.md#选择英语离线分析器)は木の種類に応じて、インストール済みの英語パーサーを選びます。2 つの Stanza パッケージは用途が異なりますが、どちらも AJ-BERT と同様に UDPipe が必要です。Hol-CCG は独自のトークナイザーを使います。[ローカル形態論辞書](../../../docs/tree-analyzers.md)はこれらの構文モデルとは別に配布されます。

対応端末で英語の句構造木を自動解析する場合は、インストールが完了した [AJ-BERT パーサー](../../../scripts/tree-neural/aj-bert/README.md) が優先されます。24 層のモデルが WebAssembly カーネルを直接実行し、9 分割したパラメータと別途インストールした UDPipe を使います。以下の ONNX の手順はほかのモデルが対象です。

## ビルドを正確に再現するための入力 {#inputs-for-an-exact-rebuild}

- Hol-CCG は[指定のソースコード](https://github.com/ryosuke-yamaki/hol-ccg/tree/0213ca85d2397c5a4fb2c03bc1b20cf1a6283d26)、[RoBERTa-base のチェックポイント](https://huggingface.co/ryosuke-yamaki/hol-ccg-roberta-base/tree/5d8a7eaeafbc5b91562b2ce1249042627bbf09d4)、元のモデルのツリーバンク規則を使います。
- Stanza の句構造解析には[指定の英語モデルファイル](https://huggingface.co/stanfordnlp/stanza-en/tree/v1.13.0/models)を使います。チェックポイントの場所には、`constituency/ptb3-revised_charlm.pt`、`pretrain/conll17.pt`、`forward_charlm/1billion.pt`、`backward_charlm/1billion.pt` が入ったローカルの `en` モデルディレクトリを指定します。
- Stanza の依存構造解析には[別の英語モデルファイル](https://huggingface.co/stanfordnlp/stanza-en/tree/03960e981a2e7e86151a898a8e675d2026cecc73/models)を使います。`pos/ewt_nocharlm.pt`、`depparse/ewt_nocharlm.pt`、`pretrain/conll17.pt` をひとつの独立した `en` ディレクトリに置きます。[エクスポートツール](../../../scripts/tree-neural/export_dependency.py)は各ファイルの SHA-256 を照合してから読み込みます。
- Stanza と Hol-CCG の Python 依存パッケージは別々のローカル環境にインストールします。ネイティブ形式のモデルを読み込む際は、指定された検証済みのチェックポイントだけを使ってください。
- 二つの Stanza パックはどちらも CoNLL 2017 の単語ベクトルを使います。[単語ベクトルの利用条件](../../../public/resources/tree-dependency-v1/README.md#word-vectors-and-noncommercial-use)はモデルのリポジトリにある Apache-2.0 の表示と分けて確認してください。公開前に、予定する用途と配布方法を [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) の条件と照らし合わせます。
- ブラウザでは、指定の ONNX Runtime Web CPU WASM ビルドと Hugging Face tokenizer が使用されます。同梱モジュールは `dist/ort.wasm.bundle.min.mjs` および `dist/tokenizers.min.mjs` で、そのソースマップ参照は削除されています。同じ ONNX Runtime の npm ビルドに含まれる元の `dist/ort-wasm-simd-threaded.wasm` を使用します。パッケージ作成時に Node が `scripts/portable-wasm.mjs` を実行し、入力ファイルのハッシュを確認して、診断メッセージのビルドパスを同じ長さの相対パスに置き換えます。実行コードとモデルの重みは変わりません。

## 一時配置と検証 {#stage-and-verify}

依存関係の指定に合わせて、それぞれ独立した Python 環境を作ります。

```sh
# Hol-CCG
python -m pip install -r scripts/tree-neural/requirements/hol-ccg.txt
# Stanza constituency
python -m pip install -r scripts/tree-neural/requirements/stanza-constituency.txt
# Stanza dependency
python -m pip install -r scripts/tree-neural/requirements/stanza-dependency.txt
```

指定されたブラウザー用パッケージから、互いに対応する WASM、バンドル、トークナイザーのファイルを取り出します。

```sh
packages=$(mktemp -d)
xargs npm pack --pack-destination "$packages" < scripts/tree-neural/requirements/browser.txt
printf '%s\n' "$packages"
```

各エクスポートツールは独自のPython環境で実行してください。リポジトリのルートから、例では確認済みのローカル入力データと、アプリケーション外の新しいエクスポートおよびステージングディレクトリを指定します。`$ort_wasm` は元のONNX Runtime WASMファイルです。Hol-CCGの場合、`$checkpoint` にはトークナイザファイルも含まれている必要があります。

Hol-CCG 用の仮想環境を有効にします。指定されたリビジョンのソースコードをローカルに用意し、`holccg` パッケージの親ディレクトリの絶対パスを下の `PYTHONPATH` に設定します。エクスポートに使う Python インタープリターで、先にインポートの成否とパッケージの場所を確認します。

```sh
(
  set -e
  export PYTHONPATH="/absolute/path/to/holccg-parent"
  python - <<'PY'
import os
from pathlib import Path
import holccg
from holccg import InferenceOptions, Parser

if not Path(holccg.__file__).resolve().is_relative_to(Path(os.environ["PYTHONPATH"]).resolve()):
    raise SystemExit("Unexpected holccg source")
PY
  python scripts/tree-neural/export_hol_ccg.py "$checkpoint" "$exported"
  python scripts/tree-neural/package_models.py hol-ccg "$exported" "$ort_wasm" "$staged" --checkpoint "$checkpoint"
)
```

```sh
python scripts/tree-neural/export_stanza.py "$stanza_en" "$stanza_exported"
python scripts/tree-neural/package_models.py stanza "$stanza_exported" "$ort_wasm" "$stanza_staged"

python scripts/tree-neural/export_dependency.py "$dependency_en" "$dependency_exported"
python scripts/tree-neural/package_models.py dependency "$dependency_exported" "$ort_wasm" "$dependency_staged"
```

英語の依存構造解析用 Worker は、単語の境界と見出し語の取得、および代替解析に UDPipe の元の出力を使います。2 つの ONNX セッションが行ごとに量子化したベクトル表を共有します。Worker は対象の文に必要な行だけを展開し、品詞タグ付け器の XPOS インデックスをパーサーの語彙に対応付け、根が 1 つの最大全域木を求めます。[パックの注意事項](../../../public/resources/tree-dependency-v1/README.md)と[デコーダーの検証](../../../tests/tree-dependency-decoder.test.mjs)を参照してください。グラフ、メタデータ、分割したベクトル、ランタイムは一緒に保管します。元の解析に戻すには、オフライン教材で Stanza の依存構造解析パックだけを削除します。独立した UDPipe パックはそのまま使えます。

検証済みのパッケージを組み込む際は、出典を明記した README とライセンスを残します。`npm run offline:manifest` と `npm run resources:catalogue` でオフラインマニフェストと実行時のカタログを再生成し、原文からの解析とエディターのオフライン動作を再確認します。Stanza と Hol-CCG は資料室から直接ダウンロードし、個別に検証します。[リソースパッケージ](../../../community-content.md#reference-resources)と[木の 9 形式の回帰テスト](../../../tests/tree-nine-form-audit.test.ts)を参照してください。
