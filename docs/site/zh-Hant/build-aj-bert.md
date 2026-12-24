---
title: "AJ-BERT 離線模型的建置與推論驗證"
description: "以指定模型產生瀏覽器使用的壓縮資源，核對檔案和數值結果，並在相容裝置上測試離線英語成分分析。"
---

在相容裝置上，[自動選擇](../../../public/tree-parser/README.md#aj-bert) 在模型和UDPipe均準備就緒時會使用AJ-BERT。若需單獨對比，可在編輯器中明確選擇分析器，並在生成的句法樹中確認當前啟用的引擎。

兩個自定義的 WebAssembly 核心、九引數分片、詞彙表和張量描述構成一個版本化的模型。需隨同附帶 [模型說明和許可檔案](../../../public/resources/tree-aj-bert-v1/README.md)。僅需單獨的 [UDPipe 包](../../../public/resources/tree-parser-v1/README.md) 用於詞性標註。[Charniak](../../../public/resources/tree-constituency-v1/README.md) 提供可選的回退方案。 AJ 路徑不使用 Stanza、外部向量或伺服器。

## 復現資源包 {#reproduce-the-pack}

使用已驗證的本地輸入檔案，這些檔案位於公共和釋出樹之外。將 `inputs` 設定為包含這兩個檔案的目錄。無需構建或測試步驟下載檢查點。

| 檔案 | 原始檔 | SHA-256 |
| --- | --- | --- |
| `ptb_bert_graph.pth` | [作者檢查點位於 2a1f6bc](https://huggingface.co/kaiyuy/attach-juxtapose-parser-ptb-bert/tree/2a1f6bcfcb2d30e420cf3bb274a5cb6fb87c1fa4) | `c5aa6b8959aeca912c67ef9ab9f7f689528ba9b54e7cdc3ba622af2abbf6b016` |
| `vocab.txt` | [BERT 大型模型（無大小寫）](https://huggingface.co/google-bert/bert-large-uncased) | `07eced375cec144d27c900241f3e339478dec958f92fddbc551f295c992038a3` |

參考主機為 macOS arm64，Python 3.13.14, torch 2.13.0, numpy 2.5.1, tokenizers 0.21.4, Apple clang 21.0.0 (clang-2100.5.3.3)，Zig 0.14.1 和 Node 24.24.0。使用專案已安裝的 JS 依賴項。匯出器在載入 CPU 上的 PyTorch 權重-only 模式前會檢查輸入摘要。它僅保留推理引數和標籤詞彙表。

從倉庫根目錄執行。使用一個全新的私有 `stage` 目錄。點選 `python`、`clang` 和 `zig` 處的固定工具，或透過 `--cc` 和 `--zig` 傳遞編譯器路徑。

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

構建生成 320 個合成校準句子，種子為 1220，分批大小為 16。它保留第 0 到 23 層，並使用第二矩、降序啟用、1.5% 阻尼、128 列塊以及三行縮放最佳化。嵌入向量和每個 BERT 層的六個主矩陣使用 3 位編碼。位置表、任務投影和圖層使用 4 位碼。尺度、偏置和歸一化保留浮點運算。原生尺度搜尋使用其原始的快速數學約簡順序。瀏覽器注意力實現禁用了收縮和快速數學運算。

預期的引數拼接大小為 148,788,404 位元組，SHA-256 值為 `82db1da90c167be22f40ee49bc0140639fa91a4eb702cf799f3012891c076f84`。由於編譯或數值差異，需要重新評估。請勿覆蓋已釋出的版本。一起，[worker](../../../public/tree-parser/aj-bert-v1.js)、[decoder](../../../public/tree-parser/aj-bert-model-v1.js) 和 manifest 確定了模型佈局、核心、詞彙表以及詞性標註輸入。需要一種新的格式，包含相容且獨立版本化的指令碼、標頭檔案規則和資源路徑。

## 數值檢查與離線驗收 {#numerical-checks-and-offline-acceptance}

上述第一條命令首先檢查核心算術、位解包和注意力機制，然後比較圖重用與完整重新計算，並在合成文字上測試兩條SIMD路徑。在pack目錄後以`--kernels`作為第二個引數進行快速核心檢查。對於可選的浮點數比較，使用包含 `id` 和 `text` 的私有 JSON 記錄陣列。將所有句子級別的輸入和中間結果保留在私有暫存目錄中。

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

浮點檢查會比較WordPiece ID和詞尾。浮點與量化權重在圖操作上的差異單獨計數。量化全圖、快取圖和嚴格SIMD執行必須保持一致。對於 754 形式接受，傳遞包含 `id`、`text`（或 `source`）以及可選的 `gold` 的有序陣列，在巢狀的 Penn 格式中，該格式由 [專案評分器](../../../scripts/tree-constituency-evaluation.mjs) 使用。指令碼啟動一個迴環伺服器，安裝真實包，關閉安裝頁面，並在離線 Chrome 頁面中執行分析器以及內建的編輯器工作執行緒。它僅輸出彙總結果和摘要。將 `AJ_BENCH_PYTHON` 設定為帶有 psutil 的 Python 直譯器，以每 25 毫秒的間隔取樣最大單個渲染器的 RSS。

使用相同的句子順序進行每項比較。定時樣本在 754-情況序列中使用一基位置 1–124, 430 和 452。第一個請求包含讀取快取的模型。計算剩餘 125 的中位數和最近秩 P95。在每種模式（AJ、標準、輕量級）下，分別在三個新的瀏覽器程序中旋轉。分別報告中位數和最差執行結果。安裝、全頁編輯和取消操作由[browser測試](../../../tests/browser/tree-aj-bert.spec.ts)覆蓋。

## 打包與回滾 {#packaging-and-rollback}

將四個歸屬檔案與 13 生成的檔案一同保留在版本目錄中。在[離線資源](../../../scripts/offline-resources.mjs)中註冊任何替換項，將其排除於[ZIP生成](../../../scripts/resource-packs.mjs)之外，並執行`npm run offline:manifest`、`npm run resources:catalogue`、`npm run offline:check`、`npm run packs:check`和`npm run resources:check`。分發前請檢查 [元件信用](../../../content/about-credits.json)、CSP 以及 [釋出執行手冊](../../../docs/release-runbook.md)。該包不包含原始檢查點、最佳化器狀態、Penn Treebank 文字或評估材料。

要停止本地使用AJ-BERT，請選擇另一個已安裝的成分分析器或內建規則。該功能支援離線使用，並保留編輯後的句法樹及已安裝的依賴項。返回自動選擇可恢復預設順序。在版本回滾時，停止提供受影響的版本，保持相容的快取版本不變，並恢復最後驗證過的指令碼和目錄檔案。若缺少或不相容的包，則回退到本地解析，且不進行網路修復。
