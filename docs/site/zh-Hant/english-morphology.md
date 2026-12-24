---
title: "英語字根、詞綴與屈折變化的辨識"
description: "說明英語分析器如何沿著詞族關係找出可能的構詞過程，依詞類及詞形變化篩選結果，再為候選分析排序。"
---

[法語](../../../public/licenses/french-morphology/README.md)，[義大利語、西班牙語和葡萄牙語](../../../public/licenses/romance-morphology/README.md) 以及 [德語、俄語、波蘭語、匈牙利語和芬蘭語](../../../public/licenses/paradigm-morphology/README.md) 的分析器使用相同的圖遍歷。每個關聯的說明文件記錄了資料、過濾、許可證和重建步驟。

## 演算法 {#algorithm}

Lingfern 採用了 Avinash Bhojanapalli 的 [Crosstem 遍歷](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs)。該實現附帶了 [原始 MIT 通知](../../../public/licenses/english-morphology/Crosstem-MIT.txt)。Lingfern 保留了沿父連結的廣度優先搜尋，並將英語家庭大小作為排序訊號。它追蹤每條路徑的類別和附著歷史，允許不同路徑匯聚到同一基底，並以 TypeScript 的方式重建中間成分、複合詞和屈折形式。瀏覽器執行時無需 Python 或 Rust 服務。

## 資料 {#data}

`content/morphology-en.json` 中改編後的英語形態索引按 [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/) 釋出。[許可全文](../../../public/ipa/CC-BY-SA-3.0.txt)可離線查閱。各項原始材料保留原有的許可條款。

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia (2021), [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/)。Lingfern 使用了 MorphyNet 的 [English v1](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/eng) 以及 Wiktionary 的貢獻者，[CC BY-SA 3.0](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license)。Lingfern 過濾拼寫變化，檢查類別轉換，按詞綴對授權詞幹進行分組，並保留屈折例外情況。
- Khuyagbaatar Batsuren · [SIGMORPHON 2022 共享任務團隊](https://aclanthology.org/2022.sigmorphon-1.11/)，[英文詞級別訓練資料](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.train.tsv)，[CC BY-SA 3.0](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license)。該任務整合了維基詞典貢獻者的工作、UniMorph、MorphyNet 和 Universal Dependencies 的成果。 Lingfern 提取複合詞的邊界，並將各成員與詞典進行比對。其他聯合形式利用反覆出現的成分和詞典證據。樹狀結構及候選詞排序是 Lingfern 的改進方案。
- [開啟英語WordNet 2025](https://github.com/globalwordnet/english-wordnet/releases/tag/2025-edition) 和普林斯頓WordNet。Lingfern提取詞類、屈折和詞義關係，以驗證和補充索引。參見[詞典版權資訊](../../../public/dictionary/oewn-2025/README.md)、[CC BY 4.0](../../../public/dictionary/oewn-2025/LICENSE.md) 和[普林斯頓WordNet許可協議](../../../public/dictionary/oewn-2025/WNDB_License.txt)。

## 復現構建結果 {#reproduction}

將以下四個公共檔案放在原始碼樹外部的本地目錄中。編譯器在使用前會檢查它們的 SHA-256 校驗和。

- [eng.derivational.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/eng/eng.derivational.v1.tsv)
- [eng.inflectional.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/eng/eng.inflectional.v1.tsv)
- [eng.word.train.tsv](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.train.tsv)
- [english-wordnet-2025-json.zip](https://en-word.net/static/english-wordnet-2025-json.zip)

從專案根目錄執行 `node scripts/morphology-lexicon.mjs /path/to/files --check` 以逐字比較編譯後的索引。省略 `--check` 將重新生成它。正常構建和應用程式均使用已提交的索引。在沒有這些下載的情況下，兩者均可正常工作。

## 評估 {#evaluation}

執行 `node_modules/.bin/vitest run tests/morphology.test.ts tests/structure-tree.test.ts` 進行成分結構、附著、拼寫、類別和編輯檢查。執行 `node scripts/morphology-benchmark.mjs --index` 以檢查拼寫重構和附著連結在捆綁的派生、複合詞及不規則形式中的情況。此操作包含單節點結果，但不評估語言學準確性。

對於單獨的分段診斷，將 [SIGMORPHON 英語測試標籤](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.test.gold.tsv) 儲存在源樹之外，並執行 `node scripts/morphology-benchmark.mjs /path/to/eng.word.test.gold.tsv`。編譯器不會讀取該檔案。該診斷會檢查葉標籤的精確序列，以匹配小寫 ASCII 單詞。它分別報告首選匹配和任一候選匹配。資料來源與 MorphyNet 有重疊。標籤不評估依存順序、詞類或其他解釋。特別是，一個不規則形式可以有一個表面片段和一個不同的底層詞幹。
