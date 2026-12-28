---
title: "神經網路句法分析資源包的重建與驗證"
description: "比較 Stanza、Hol-CCG 等模型所需的資源，列出重建瀏覽器套件需要的輸入檔、暫存步驟及重現性檢查。"
---

[編輯器](../../../docs/structure-tree.md#选择英语离线分析器) 選擇已安裝的英文分析器按樹型別進行配置。兩個 Stanza 包提供不同的功能。兩者均需要 UDPipe 包，AJ-BERT 也依賴該包。Hol-CCG 使用自己的分詞器。[本地形態字典](../../../docs/tree-analyzers.md) 與這些句法模型獨立分發。

在相容裝置上，自動選擇優先使用完全安裝的 [AJ-BERT 分析器](../../../scripts/tree-neural/aj-bert/README.md) 以生成英語成分樹。其 24 層模型採用直接的 WebAssembly 核心、九個打包的片段以及一個獨立的 UDPipe 安裝。以下的 ONNX 步驟涵蓋了其他模型。

## 精確復現構建所需的輸入 {#inputs-for-an-exact-rebuild}

- Hol-CCG 使用了 [source revision 0213ca8](https://github.com/ryosuke-yamaki/hol-ccg/tree/0213ca85d2397c5a4fb2c03bc1b20cf1a6283d26) 和 [RoBERTa-base 檢查點 5d8a7ea](https://huggingface.co/ryosuke-yamaki/hol-ccg-roberta-base/tree/5d8a7eaeafbc5b91562b2ce1249042627bbf09d4)。使用源模型的樹庫規則。
- Stanza 成分分析使用 [固定英文模型檔案](https://huggingface.co/stanfordnlp/stanza-en/tree/v1.13.0/models)。檢查點目錄是本地的`en`模型目錄，包含`constituency/ptb3-revised_charlm.pt`、`pretrain/conll17.pt`，以及`forward_charlm/1billion.pt`和`backward_charlm/1billion.pt`。
- Stanza 依存使用一個[獨立的英文模型修訂版](https://huggingface.co/stanfordnlp/stanza-en/tree/03960e981a2e7e86151a898a8e675d2026cecc73/models)。將 `pos/ewt_nocharlm.pt`、`depparse/ewt_nocharlm.pt` 和 `pretrain/conll17.pt` 放入一個獨立的 `en` 目錄下。 [匯出器](../../../scripts/tree-neural/export_dependency.py) 在載入這三個檔案之前會檢查它們的 SHA-256。
- 將 Stanza 和 Hol-CCG 的 Python 依賴項分別置於各自的本地環境中。載入原生模型檔案時，僅使用已驗證的固定版本檢查點。
- 獨立於模型倉庫中的 Apache-2.0 宣告，審查 [CoNLL 2017 向量術語](../../../public/resources/tree-dependency-v1/README.md#word-vectors-and-noncommercial-use)。Stanza 的各個版本均使用這些嵌入。在釋出前，請對照 [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) 檢查其預期用途和分發方式。
- 瀏覽器使用了固定的 ONNX Runtime Web CPU WASM 版本，以及 Hugging Face 分詞器。所包含的內部模組為 `dist/ort.wasm.bundle.min.mjs` 和 `dist/tokenizers.min.mjs`，其源對映引用已被移除。請使用同一 ONNX Runtime npm 版本的原始 `dist/ort-wasm-simd-threaded.wasm` 檔案。封裝時，Node 會執行 `scripts/portable-wasm.mjs` 驗證輸入檔案的雜湊值，將診斷訊息中的建置路徑替換為等長的相對路徑。執行程式碼和模型權重保持不變。

## 暫存並驗證 {#stage-and-verify}

建立具有相應約束條件的獨立 Python 環境。

```sh
# Hol-CCG
python -m pip install 'torch==2.13.0' 'transformers==5.14.1' 'onnx==1.23.2' 'numpy==2.5.5'
# Stanza constituency
python -m pip install 'stanza==1.15.1' 'torch==2.15.0' 'onnx==1.23.2' 'numpy==2.5.5'
# Stanza dependency (Python 3.13)
python -m pip install 'stanza==1.15.1' 'torch==2.15.0' 'onnx==1.23.0' 'numpy==2.5.5'
```

使用已鎖定瀏覽器包中的匹配 WASM、捆綁包和分詞檔案。

```sh
npm pack onnxruntime-web@1.31.1 @huggingface/tokenizers@0.2.0
```

在獨立的 Python 環境中執行每個匯出器。從倉庫根目錄出發，將示例指向已驗證的本地輸入檔案以及位於應用程式外部的全新匯出和暫存目錄。`$ort_wasm` 是原始的 ONNX Runtime WASM 檔案。對於 Hol-CCG，`$checkpoint` 中還必須包含分詞器檔案。

```sh
python scripts/tree-neural/export_hol_ccg.py "$checkpoint" "$exported"
python scripts/tree-neural/package_models.py hol-ccg "$exported" "$ort_wasm" "$staged" --checkpoint "$checkpoint"

python scripts/tree-neural/export_stanza.py "$stanza_en" "$stanza_exported"
python scripts/tree-neural/package_models.py stanza "$stanza_exported" "$ort_wasm" "$stanza_staged"

python scripts/tree-neural/export_dependency.py "$dependency_en" "$dependency_exported"
python scripts/tree-neural/package_models.py dependency "$dependency_exported" "$ort_wasm" "$dependency_staged"
```

英文依存分析器使用原始UDPipe的輸出來確定詞邊界、詞幹以及降級資訊。兩個ONNX會話共享一個行量化向量表。 Worker 僅展開該句的行，將標註器的 XPOS 索引對映到解析器詞彙表中，並解碼單根最大生成樹。參見 [pack notice](../../../public/resources/tree-dependency-v1/README.md) 和 [decoder checks](../../../tests/tree-dependency-decoder.test.mjs)。保持圖結構、後設資料、向量分塊和執行時的一致性。要本地回退，只需移除 Stanza 依賴包即可。獨立的 UDPipe 包仍可正常工作。

在整合已驗證的包時，保留其歸屬說明檔案 README 和許可證。使用 `npm run offline:manifest` 和 `npm run resources:catalogue` 重新生成離線清單和執行時目錄，然後重新執行原始句子和離線編輯器檢查。Stanza 和 Hol-CCG 使用單獨驗證的資料庫下載。參見[資源包](../../../community-content.md#reference-resources)和[九檢視迴歸](../../../tests/tree-nine-form-audit.test.ts)。
