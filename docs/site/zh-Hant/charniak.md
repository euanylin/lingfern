---
title: "Charniak 成分分析器與英語 WSJ 模型"
description: "追溯 BLLIP 中的第一階段分析器和英語模型，說明移植至瀏覽器時保留的元件、參數轉換方式與授權條款。"
---

Lingfern 使用 [BLLIP 發行版](https://github.com/BLLIP/bllip-parser/tree/0eb1ed848a7be0f222e23d451d786a6a0ac24e08)中的第一階段 Charniak 分析器與英語 WSJ 模型。`first-stage/DATA/EN` 下的模型檔案與[瀏覽器移植版](https://github.com/antimatter15/charniak-emscripten/tree/786e47c7ffdffd67ddaaea43d698f535f39c245c)中的對應檔案逐位元組一致。授權與署名見 [Apache-2.0](../../../public/resources/tree-constituency-v1/LICENSE.txt) 和 [NOTICE](../../../public/resources/tree-constituency-v1/NOTICE.txt)。此套件只包含隨 BLLIP 提供的模型，未包含重新排序器和另外發布的其他模型。

Kevin Kwok 將分析器移植到瀏覽器。[修改後的繫結程式碼](../../../public/tree-parser/charniak-binding.cpp)修正了舊範例中存取空指標的問題，並在使用後釋放輸入物件。經 gzip 壓縮的 `model.bin` 依 Emscripten 的預載入配置儲存原始英語模型檔案。SHA-256 校驗值為 `f4e5a31887832b735dde42c927f0c2163a3cb5f4bcbcacba715c7847e91b739e`。執行階段元件的聲明見 [Emscripten](../../../public/resources/tree-constituency-v1/LICENSE-emscripten.txt)、[musl](../../../public/resources/tree-constituency-v1/LICENSE-musl.txt)、[libc++](../../../public/resources/tree-constituency-v1/LICENSE-libcxx.txt) 和 [libc++abi](../../../public/resources/tree-constituency-v1/LICENSE-libcxxabi.txt)。

這個選用的套件在同源 Web Worker 中執行。編輯器對照原句核對樹中的單字，並將能辨識的助動詞標籤轉換為 Penn 格式的詞性標籤。如果助動詞標籤有歧義、文字格式有誤或原文發生變化，編輯器會改用規則分析。規則分析辨識出移位語跡時，編輯器會保留該分析結果。其他類型的樹各有相應的產生方式。

使用 Emscripten 6.0.1。下載並解壓縮上文連結的瀏覽器移植版，將 `port` 設為解壓縮目錄的絕對路徑。在 Lingfern 根目錄執行下列指令。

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

將 `parser.mjs` 安裝為 `/tree-parser/charniak-v1.js`，再將 `parser.wasm` 和 `model.bin` 放入此資源目錄。
