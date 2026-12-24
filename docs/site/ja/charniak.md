---
title: "Charniak 解析器と英語 WSJ モデル"
description: "BLLIP の第 1 段階の解析器と同梱モデルを特定し、ブラウザー移植時の変更点、パラメーター、利用条件を確認します。"
---

Lingfernは、最初段階のCharniak解析器および[Apache-2.0 BLLIP配布版](https://github.com/BLLIP/bllip-parser/tree/0eb1ed848a7be0f222e23d451d786a6a0ac24e08)に含まれる英語WSJモデルを使用しています。`first-stage/DATA/EN`にあるモデルファイルは、[ブラウザ用ポート](https://github.com/antimatter15/charniak-emscripten/tree/786e47c7ffdffd67ddaaea43d698f535f39c245c)のファイルとバイト-for-バイト一致しています。[Apache-2.0](../../../public/resources/tree-constituency-v1/LICENSE.txt)および[NOTICE](../../../public/resources/tree-constituency-v1/NOTICE.txt)を参照してください。このパッケージはバンドルされたモデルを含み、リーランカーおよび別途公開されたモデルを省略しています。

ブラウザ用ポートはケビン・クォックが担当しています。[修正バインディング](../../../public/tree-parser/charniak-binding.cpp)は、旧サンプルにおけるnullデリファレンスを修正し、入力オブジェクトを解放します。gzip圧縮された`model.bin`には、Emscriptenのpreloadレイアウトに従って元の英語モデルファイルが含まれています。SHA-256: `f4e5a31887832b735dde42c927f0c2163a3cb5f4bcbcacba715c7847e91b739e`。実行時の通知: [Emscripten](../../../public/resources/tree-constituency-v1/LICENSE-emscripten.txt), [musl](../../../public/resources/tree-constituency-v1/LICENSE-musl.txt), [libc++](../../../public/resources/tree-constituency-v1/LICENSE-libcxx.txt), [libc++abi](../../../public/resources/tree-constituency-v1/LICENSE-libcxxabi.txt).

オプションパッケージは、同オリジンのWeb Workerで実行されます。エディタは元の単語をモデルツリーと比較し、認識された補助タグをPennスタイルのPOSラベルに変換します。曖昧な補助タグまたは形式が不正または変更されたテキストについては、ルールを使用します。ルールが移動跡を検出した場合、エディタはその分析を保持します。他のツリー表示にはそれぞれ独自の生成ルートがあります。

Emscripten 6.0.1, でリンクされたブラウザ用ポートを展開し、`port` をその絶対パスに設定します。Lingfern のルートディレクトリから:

```sh
src="$port/first-stage/PARSE"
printf '%s\n' 'extern "C" void progress_indicator(int, int) {}' > /tmp/charniak-progress.cpp
sources=$(sed -n '/^COMMON_OBJS =/,/^PARSEANDEVAL_OBJS/p' "$src/Makefile" |
  sed -nE 's/^[[:space:]]*([A-Za-z]+)\.o.*/\1.C/p')
(
  cd "$src"
  em++ -std=c++14 -O2 $sources "$OLDPWD/public/tree-parser/charniak-binding.cpp" /tmp/charniak-progress.cpp -I. --no-entry \
    -s DYNAMIC_EXECUTION=0 -s MODULARIZE=1 -s EXPORT_ES6=1 -s ENVIRONMENT=web,worker,node \
    -s INITIAL_MEMORY=134217728 -s ALLOW_MEMORY_GROWTH=1 -s MAXIMUM_MEMORY=201326592 \
    -s 'EXPORTED_FUNCTIONS=["_load_model","_parse_sentence","_set_nth"]' -s 'EXPORTED_RUNTIME_METHODS=["cwrap","HEAPU8"]' \
    --preload-file '../DATA/EN@/model' -o /tmp/parser.mjs
)
gzip -n -c /tmp/parser.data > model.bin
```

`parser.mjs` を `/tree-parser/charniak-v1.js` としてインストールし、`parser.wasm` と `model.bin` をこのリソースディレクトリに配置します。
