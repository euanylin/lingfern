---
title: "AJ-BERT 離線模型的建置與推論驗證"
description: "以指定模型產生瀏覽器使用的壓縮資源，核對檔案和數值結果，並在相容裝置上測試離線英語成分分析。"
---

在相容裝置上，如果 AJ-BERT 和 UDPipe 都已就緒，[自動選擇](../../../public/tree-parser/README.md#aj-bert)會優先使用 AJ-BERT 分析英語成分樹。若需單獨比較，請在編輯器中指定分析器，並核對產生樹上標明的實際引擎。

兩個自訂 WebAssembly 核心、九個參數分片、詞彙表和張量說明須配套使用，並附上[模型說明和許可檔案](../../../public/resources/tree-aj-bert-v1/README.md)。詞性標注需要單獨安裝 [UDPipe 包](../../../public/resources/tree-parser-v1/README.md)。[Charniak](../../../public/resources/tree-constituency-v1/README.md) 可作為備用分析器。AJ-BERT 無需 Stanza、外部詞向量或伺服器。

## 復現資源包 {#reproduce-the-pack}

將驗證過的本機輸入檔案放在公開檔案和發佈目錄之外，讓 `inputs` 指向包含以下兩個檔案的目錄。建置和測試均不會下載模型檢查點。

| 檔案 | 來源 | SHA-256 |
| --- | --- | --- |
| `ptb_bert_graph.pth` | [作者提供的模型檢查點（2a1f6bc）](https://huggingface.co/kaiyuy/attach-juxtapose-parser-ptb-bert/tree/2a1f6bcfcb2d30e420cf3bb274a5cb6fb87c1fa4) | `c5aa6b8959aeca912c67ef9ab9f7f689528ba9b54e7cdc3ba622af2abbf6b016` |
| `vocab.txt` | [BERT large uncased（不區分大小寫）](https://huggingface.co/google-bert/bert-large-uncased) | `07eced375cec144d27c900241f3e339478dec958f92fddbc551f295c992038a3` |

依照[工具鏈設定](../../../scripts/tree-neural/aj-bert/toolchain.json)準備環境，搭配專案已安裝的 JavaScript 相依套件。匯出工具會先驗證輸入檔案摘要，再用 PyTorch 的僅權重模式在 CPU 上載入模型，只保留推論參數與標籤。

請在儲存庫根目錄執行命令。為 `stage` 指定新建的私有目錄。確認 `python`、`clang` 和 `zig` 指向指定工具，也可用 `--cc` 與 `--zig` 指定編譯器路徑。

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

校準使用 320 個合成句子，隨機種子為 1220，每批 16 句。模型保留第 0 至 23 層，使用二階矩，按活化值降序處理，阻尼為 1.5%，每塊 128 欄，對每列的縮放系數最佳化三次。嵌入矩陣及每層 BERT 的六個主要矩陣使用 3 位元編碼，位置表、任務投影和圖網路層使用 4 位元編碼。縮放系數、偏置和歸一化參數保留浮點精度。原生縮放搜索保留快速數學運算的歸約順序，瀏覽器端的注意力計算禁用浮點運算融合和快速數學最佳化。

拼接後的參數應為 148,788,404 位元組，SHA-256 為 `82db1da90c167be22f40ee49bc0140639fa91a4eb702cf799f3012891c076f84`。若編譯器或數值差異導致結果不符，需重新評估。請勿覆蓋已發佈的資源。[Worker](../../../public/tree-parser/aj-bert-v1.js)、[解碼器](../../../public/tree-parser/aj-bert-model-v1.js)和清單共同規定模型佈局、核心、詞彙表及詞性標注輸入。若更改格式，請使用獨立的指令碼和資源路徑，並配套設定回應標頭規則。

## 數值檢查與離線驗收 {#numerical-checks-and-offline-acceptance}

上方指令區塊末尾的 `verify.mjs` 檢查核心運算、位元解包和注意力計算，再比較重用計算圖與完整重算的結果，並用合成文字測試兩條 SIMD 路徑。在資源套件目錄後加上 `--kernels` 可只檢查核心。若要對照浮點結果，請在私有檔案 `$stage/speed.json` 中儲存一個 JSON 陣列，每條記錄包含 `id` 和 `text`。逐句輸入和中間結果均應留在私有暫存目錄。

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

`verify.mjs` 核對 WordPiece 編號和單字結束位置。`matchingFloatActions` 統計使用浮點權重和量化權重時圖操作序列完全一致的範例數。量化模型的完整重算、快取重用及嚴格 SIMD 路徑應得到相同結果。

驗證 754 個範例時，請向 `benchmark.mjs` 傳入按順序排列的陣列，每項含 `id` 和 `text`（也可用 `source`）。只有每一項都提供 `gold` 才會計算 F1。這個欄位採用[專案評分器](../../../scripts/tree-constituency-evaluation.mjs)支援的巢狀 Penn 格式。指令碼啟動本機伺服器，安裝真實資源套件，關閉安裝頁，再在離線 Chrome 頁面中執行解析器和建置後的編輯器 Worker。輸出僅含匯總結果和摘要。若要每 25 毫秒採樣一次占用記憶體最多的渲染程序的常駐記憶體，請將 `AJ_BENCH_PYTHON` 指向已安裝 psutil 的 Python 直譯器。

單獨計時時，從完整的 754 個範例中取出以下子集。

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

每次比較使用相同的句子順序。計時取 754 個範例中的第 1 至 124、430 和 452 項。首個請求包含從快取讀取模型的時間。對其餘 125 個請求計算中位數和按最近秩法得到的 P95。輪換執行 AJ、標準和輕量模式，每種模式分別使用三個全新的瀏覽器程序。分別報告中位結果和最差結果。安裝、全頁編輯和取消操作由[瀏覽器測試](../../../tests/browser/tree-aj-bert.spec.ts)覆蓋。

## 封裝與回復 {#packaging-and-rollback}

將資源套件目錄內的四份署名檔案與 13 個產生檔案放在一起。在[離線資源清單](../../../scripts/offline-resources.mjs)登記替換資源，並從 [ZIP 打包範圍](../../../scripts/resource-packs.mjs)中排除。依次執行 `npm run offline:manifest`、`npm run resources:catalogue`、`npm run offline:check`、`npm run packs:check` 和 `npm run resources:check`。散布前核對[組件署名](../../../content/about-credits.json)、內容安全策略和[發佈手冊](../../../docs/release-runbook.md)。資源套件不含原始檢查點、最佳化器狀態、Penn Treebank 文字或評估材料。

若要在本機停用 AJ-BERT，請選擇其他已安裝的成分分析器或內建規則。離線時同樣可操作，已編輯的樹和已安裝的相依套件會保留。切回自動選擇即可還原預設順序。需要回復時，停止提供受影響的資源，保留可相容的快取，並同時還原經驗證的指令碼和清單。缺少套件或遇到不相容的套件時，編輯器改用本機解析，不會聯網修復。
