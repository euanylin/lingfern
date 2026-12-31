---
title: "神經網路句法分析資源包的重建與驗證"
description: "比較 Stanza、Hol-CCG 等模型所需的資源，列出重建瀏覽器套件需要的輸入檔、暫存步驟及重現性檢查。"
---

[編輯器](../../../docs/structure-tree.md#选择英语离线分析器)根據樹型選擇已安裝的英語分析器。兩種 Stanza 資源套件分別用於成分分析和依存分析，都和 AJ-BERT 一樣需要 UDPipe。Hol-CCG 使用自己的分詞器。[本機形態詞典](../../../docs/tree-analyzers.md)與這些句法模型分開提供。

在相容裝置上，自動選擇會優先使用已安裝且依賴齊全的 [AJ-BERT 分析器](../../../scripts/tree-neural/aj-bert/README.md)生成英語成分樹。這個 24 層模型直接使用 WebAssembly 核心、九個壓縮的參數分片和單獨安裝的 UDPipe。下文的 ONNX 步驟適用於其他模型。

## 精確復現構建所需的輸入 {#inputs-for-an-exact-rebuild}

- Hol-CCG 使用[固定的上游原始碼](https://github.com/ryosuke-yamaki/hol-ccg/tree/0213ca85d2397c5a4fb2c03bc1b20cf1a6283d26)、[RoBERTa-base 模型權重](https://huggingface.co/ryosuke-yamaki/hol-ccg-roberta-base/tree/5d8a7eaeafbc5b91562b2ce1249042627bbf09d4)和原模型的樹庫規則。
- Stanza 成分分析使用[指定的英語模型檔案](https://huggingface.co/stanfordnlp/stanza-en/tree/v1.13.0/models)。檢查點目錄為本機的 `en` 模型目錄，其中須有 `constituency/ptb3-revised_charlm.pt`、`pretrain/conll17.pt`、`forward_charlm/1billion.pt` 和 `backward_charlm/1billion.pt`。
- Stanza 依存分析使用[另一組英語模型檔案](https://huggingface.co/stanfordnlp/stanza-en/tree/03960e981a2e7e86151a898a8e675d2026cecc73/models)。將 `pos/ewt_nocharlm.pt`、`depparse/ewt_nocharlm.pt` 和 `pretrain/conll17.pt` 放入單獨的 `en` 目錄。[匯出器](../../../scripts/tree-neural/export_dependency.py)會在載入前逐一驗證這三個檔案的 SHA-256。
- 將 Stanza 和 Hol-CCG 的 Python 依賴項分別置於各自的本地環境中。載入原生模型檔案時，僅使用已驗證的固定版本檢查點。
- 兩個 Stanza 資源包都使用 CoNLL 2017 詞向量。[詞向量的使用條款](../../../public/resources/tree-dependency-v1/README.md#word-vectors-and-noncommercial-use)與模型儲存庫的 Apache-2.0 聲明須分開核對。發布前，請依 [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) 檢查預定用途和散布方式。
- 瀏覽器使用了固定的 ONNX Runtime Web CPU WASM 版本，以及 Hugging Face 分詞器。所包含的內部模組為 `dist/ort.wasm.bundle.min.mjs` 和 `dist/tokenizers.min.mjs`，其源對映引用已被移除。請使用同一 ONNX Runtime npm 版本的原始 `dist/ort-wasm-simd-threaded.wasm` 檔案。封裝時，Node 會執行 `scripts/portable-wasm.mjs` 驗證輸入檔案的雜湊值，將診斷訊息中的建置路徑替換為等長的相對路徑。執行程式碼和模型權重保持不變。

## 暫存並驗證 {#stage-and-verify}

按各自的依賴要求分別建立獨立的 Python 環境。

```sh
# Hol-CCG
python -m pip install -r scripts/tree-neural/requirements/hol-ccg.txt
# Stanza constituency
python -m pip install -r scripts/tree-neural/requirements/stanza-constituency.txt
# Stanza dependency
python -m pip install -r scripts/tree-neural/requirements/stanza-dependency.txt
```

從指定的瀏覽器套件中取出相互匹配的 WASM 檔案、打包後的模組和分詞器檔案。

```sh
packages=$(mktemp -d)
xargs npm pack --pack-destination "$packages" < scripts/tree-neural/requirements/browser.txt
printf '%s\n' "$packages"
```

在各自的 Python 環境中執行匯出工具。從儲存庫根目錄執行以下指令，指定已驗證的本機輸入檔案，並在應用程式目錄之外新建匯出目錄和暫存目錄。`$ort_wasm` 指向原始 ONNX Runtime WASM 檔案。對於 Hol-CCG，`$checkpoint` 目錄還須包含分詞器檔案。

啟用 Hol-CCG 虛擬環境。在上文指定版本的本機原始碼中，找到直接包含 `holccg` 套件的目錄，將其絕對路徑填入下方的 `PYTHONPATH`。匯出前，同一個 Python 直譯器會先檢查能否從該路徑匯入所需介面。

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

英語依存分析的 Worker 採用 UDPipe 原始輸出中的斷詞邊界和詞元，必要時改用 UDPipe 的分析結果。兩個 ONNX 工作階段共用一張逐行量化的向量表。Worker 只展開目前句子用到的行，將標註器的 XPOS 索引對應到解析器的詞表，再解碼出一棵單根最大生成樹。參見[資源套件說明](../../../public/resources/tree-dependency-v1/README.md)和[解碼測試](../../../tests/tree-dependency-decoder.test.mjs)。模型圖、中繼資料、向量分塊和執行環境要配套使用。若要在本機復原，只需在離線內容中移除 Stanza 依存分析套件。獨立的 UDPipe 套件仍可使用。

整合已驗證的資源套件時，保留注明來源的 README 和授權條款。用 `npm run offline:manifest` 和 `npm run resources:catalogue` 重新生成離線清單和執行階段目錄，然後再次檢查原句剖析和編輯器的離線使用。Stanza 和 Hol-CCG 均從資料庫直接下載，逐包驗證。參見[資源套件](../../../community-content.md#reference-resources)和[九種樹型的迴歸測試](../../../tests/tree-nine-form-audit.test.ts)。
