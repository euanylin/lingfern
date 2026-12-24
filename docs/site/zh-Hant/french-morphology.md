---
title: "法語形態詞典的編製與評估"
description: "說明如何將法語 MorphyNet 等詞彙資料轉成本機索引，並列出資料授權、建置步驟與評估方式。"
---

## 來源與使用條款 {#sources-and-terms}

Lingfern 將其改編的法語索引發布在 `content/morphology-fr.json` 中，採用 [CC BY-SA 3.0 通用版](https://creativecommons.org/licenses/by-sa/3.0/) 許可。[許可文字](../../../public/ipa/CC-BY-SA-3.0.txt) 可離線獲取。請註明原始專案、維基詞典貢獻者和 Lingfern 貢獻者，說明修改內容，並保留改編資料的共享 alike 條款。

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/)，[French v1](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/fra)。[源許可](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license) 包含來自維基詞典的詞對、分類、詞形變化和分詞內容。
- Khuyagbaatar Batsuren · [SIGMORPHON 2022 共享任務團隊](https://aclanthology.org/2022.sigmorphon-1.11/)，[法語單詞訓練資料劃分](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.train.tsv)，[CC BY-SA 3.0](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license)。該任務基於 Wiktionary、MorphyNet、UniMorph 和 Universal Dependencies。Lingfern 使用此劃分用於複合詞邊界、整體單詞以及重複詞幹的證據。
- [UniMorph 貢獻者，法語詞形變化](https://github.com/unimorph/fra/tree/f672f8cceb2d5f5a1e2241b5622c8845f8274635), [CC BY-SA 3.0](https://github.com/unimorph/fra/blob/f672f8cceb2d5f5a1e2241b5622c8845f8274635/README.md)。Lingfern 保留了在詞形變化詞典中被記錄的動詞的缺失單元格。
- Lingfern 向 [English analyzer](../../../public/licenses/english-morphology/README.md) 提供了廣度優先遍歷的父節點連結，該實現源自 Avinash Bhojanapalli 的 [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs)。該改編遵循 [MIT 通知](../../../public/licenses/english-morphology/Crosstem-MIT.txt)。

Lingfern 對 Unicode 進行歸一化，對映語法特徵，過濾衝突條目和模糊分析，補充不規則形式，記錄表面拼寫變化，並按詞形變化體系對授權重寫進行分組。分析器重建句法樹並在裝置上對備選方案進行排序。推斷關係和歧義讀法需要稽核。不同詞形、拼寫、文體和分析結果的覆蓋情況存在差異。

## 復現構建結果 {#reproduction}

將這四個檔案放在倉庫外部。編譯器在使用前會驗證每個 SHA-256。

- [fra.derivational.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/fra/fra.derivational.v1.tsv)
- [fra.inflectional.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/fra/fra.inflectional.v1.tsv)
- [fra.word.train.tsv](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.train.tsv)
- [fra](https://raw.githubusercontent.com/unimorph/fra/f672f8cceb2d5f5a1e2241b5622c8845f8274635/fra)

從專案根目錄執行 `node scripts/morphology-french.mjs /path/to/files --check` 以逐位元組比較索引。省略 `--check` 將重新生成它。應用程式和普通構建會使用編譯後的資料，而不會接觸原始碼。

## 評估 {#evaluation}

執行 `node scripts/morphology-french-benchmark.mjs` 以處理本地迴歸集，或新增 `--index` 以在捆綁的索引中進行結構和拼寫檢查。對於單獨的分詞診斷，傳遞原始 [法語測試標籤](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.test.gold.tsv) 檔案的路徑。編譯器不會讀取該檔案。分段標籤僅覆蓋葉序列。它們與索引共享底層來源，不評估附著順序或讀音選擇。
