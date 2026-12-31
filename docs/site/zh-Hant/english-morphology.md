---
title: "英語字根、詞綴與屈折變化的辨識"
description: "說明英語分析器如何沿著詞族關係找出可能的構詞過程，依詞類及詞形變化篩選結果，再為候選分析排序。"
---

[法語](../../../public/licenses/french-morphology/README.md)、[義大利語、西班牙語和葡萄牙語](../../../public/licenses/romance-morphology/README.md)以及[德語、俄語、波蘭語、匈牙利語和芬蘭語](../../../public/licenses/paradigm-morphology/README.md)的分析器沿用同一套圖遍歷方法。各語言的說明列出了資料來源、篩選規則、授權和重建步驟。

## 演算法 {#algorithm}

Lingfern 採用 Avinash Bhojanapalli 的 [Crosstem 遍歷方法](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs)，並附上[原始 MIT 授權聲明](../../../public/licenses/english-morphology/Crosstem-MIT.txt)。分析器沿父節點連結做廣度優先搜尋，排序時參考英語詞族的規模。它分別記錄每條路徑的詞類和附著順序，允許多條路徑回到同一個基礎形式，再用 TypeScript 還原中間成分、複合詞和屈折形式。瀏覽器執行時無需 Python 或 Rust 服務。

## 資料 {#data}

英語形態索引 `content/morphology-en.json` 及據此整理的詞典詞形對照表 `src/shared/dictionary-inflections.json` 均依 [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/) 授權釋出。[授權條款全文](../../../public/ipa/CC-BY-SA-3.0.txt) 可離線查閱。各項原始材料仍適用各自的授權條款。

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia (2021), [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/)。MorphyNet 與維基詞典貢獻者提供的[英語資料](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/eng)採用 [CC BY-SA 3.0](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license) 授權。Lingfern 篩選拼寫變化、檢查詞類轉換、按詞綴歸類符合條件的詞基，並保留不規則屈折形式。
- Khuyagbaatar Batsuren 與 [SIGMORPHON 2022 共享任務團隊](https://aclanthology.org/2022.sigmorphon-1.11/)，[英語詞級訓練資料](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.train.tsv)，[CC BY-SA 3.0](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license)。這項任務整合了維基詞典貢獻者的成果以及 UniMorph、MorphyNet 和 Universal Dependencies 的資料。Lingfern 擷取複合詞內部的分界，對照詞典核實各個構詞成分，並根據反覆出現的成分和詞典紀錄補充連寫形式。構詞樹和候選分析排序由 Lingfern 據此產生。
- [Open English WordNet](https://github.com/globalwordnet/english-wordnet/releases/tag/2025-edition) 和 Princeton WordNet。Lingfern 擷取詞類、屈折形式和詞彙關係，用來核對和補充索引。參見[詞典署名](../../../public/dictionary/oewn-2025/README.md)、[CC BY 4.0](../../../public/dictionary/oewn-2025/LICENSE.md) 和 [Princeton WordNet 授權條款](../../../public/dictionary/oewn-2025/WNDB_License.txt)。

## 復現構建結果 {#reproduction}

將以下四個公共檔案放在原始碼樹外部的本地目錄中。編譯器在使用前會檢查它們的 SHA-256 校驗和。

- [eng.derivational.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/eng/eng.derivational.v1.tsv)
- [eng.inflectional.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/eng/eng.inflectional.v1.tsv)
- [eng.word.train.tsv](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.train.tsv)
- [english-wordnet-2025-json.zip](https://en-word.net/static/english-wordnet-2025-json.zip)

在專案根目錄執行 `node scripts/morphology-lexicon.mjs /path/to/files --check`，逐位元組核對編譯後的索引與儲存庫中的檔案是否一致。移除 `--check` 即可重新產生索引。一般建置和應用程式執行時都使用已提交的索引，無須下載原始檔案。

## 評估 {#evaluation}

執行 `node_modules/.bin/vitest run tests/morphology.test.ts tests/structure-tree.test.ts` 檢查構詞成分、詞綴附著、拼寫、詞類和編輯器功能。執行 `node scripts/morphology-benchmark.mjs --index`，核對索引所收派生詞、複合詞和不規則詞形的拼寫還原及詞綴附著關係。後一項檢查涵蓋單節點分析，不評估語言學上的準確性。

若要單獨檢查語素切分結果，請將 [SIGMORPHON 英語測試標籤](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.test.gold.tsv) 儲存在原始碼目錄之外，並執行 `node scripts/morphology-benchmark.mjs /path/to/eng.word.test.gold.tsv`。編譯器不會讀取該檔案。診斷只檢查由小寫 ASCII 字母組成的單字，比對葉節點的標籤序列是否完全一致，分別統計首選分析和任一候選分析的相符筆數。資料來源與 MorphyNet 有重疊。這些標籤不評估詞綴的附著順序、詞類或其他可能的分析。不規則詞形即使在表層只切分出一段，也可能與詞典原形不同。
