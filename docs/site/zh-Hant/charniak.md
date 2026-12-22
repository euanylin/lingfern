---
title: "Charniak 英語成分分析器"
description: "追溯 Charniak 分析器和轉換後引數的來源，查閱使用條款。"
---

Lingfern 使用第一階段 Charniak 分析器以及包含在 [Apache-2.0 BLLIP 分佈版](https://github.com/BLLIP/bllip-parser/tree/0eb1ed848a7be0f222e23d451d786a6a0ac24e08) 中的英文 WSJ 模型。路徑 `first-stage/DATA/EN` 下的模型檔案與 [瀏覽器版本](https://github.com/antimatter15/charniak-emscripten/tree/786e47c7ffdffd67ddaaea43d698f535f39c245c) 中的檔案逐字完全一致。參見 [Apache-2.0](../../../public/resources/tree-constituency-v1/LICENSE.txt) 和 [NOTICE](../../../public/resources/tree-constituency-v1/NOTICE.txt)。該包包含捆綁的模型，省略了重排器以及單獨釋出的模型。

瀏覽器埠由Kevin Kwok開發。[修改後的繫結](../../../public/tree-parser/charniak-binding.cpp) 修復了舊示例中的空指標解引用問題，並釋放了輸入物件。gzip壓縮的`model.bin`包含原始英文模型檔案，採用Emscripten的預載入佈局。SHA-256: `f4e5a31887832b735dde42c927f0c2163a3cb5f4bcbcacba715c7847e91b739e`。執行時提示：[Emscripten](../../../public/resources/tree-constituency-v1/LICENSE-emscripten.txt), [musl](../../../public/resources/tree-constituency-v1/LICENSE-musl.txt), [libc++](../../../public/resources/tree-constituency-v1/LICENSE-libcxx.txt), [libc++abi](../../../public/resources/tree-constituency-v1/LICENSE-libcxxabi.txt).

可選包在同源 Web Worker 中執行。編輯器會將原始詞語與模型樹進行比對，並將識別出的輔助標籤轉換為 Penn 格式詞性標籤。對於存在歧義的輔助標籤或格式錯誤或已更改的文字，則使用規則處理。當規則發現移動跡時，編輯器會保留該分析結果。其他樹結構展示方式有其獨立的生成路徑。

使用 Emscripten 6.0.1, 解壓連結的瀏覽器埠，並將 `port` 設定為其絕對路徑。從 Lingfern 根目錄開始：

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

安裝 `parser.mjs` 為 `/tree-parser/charniak-v1.js`，並將 `parser.wasm` 和 `model.bin` 放入此資源目錄中。
