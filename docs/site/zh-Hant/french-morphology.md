---
title: "法語形態詞典的編製與評估"
description: "說明如何將法語 MorphyNet 等詞彙資料轉成本機索引，並列出資料授權、建置步驟與評估方式。"
---

## 來源與使用條款 {#sources-and-terms}

Lingfern 改編的法語索引 `content/morphology-fr.json` 依 [CC BY-SA 3.0 通用版](https://creativecommons.org/licenses/by-sa/3.0/) 授權釋出。[授權條款全文](../../../public/ipa/CC-BY-SA-3.0.txt) 可離線查閱。請註明原始專案、維基詞典貢獻者和 Lingfern 貢獻者，說明所作變更，並在改編資料時遵守適用的「相同方式分享」條款。

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/)，[法語資料](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/fra)。[原始資料授權](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license)涵蓋來自維基詞典的詞對、詞類、屈折形式和切分資訊。
- Khuyagbaatar Batsuren，[SIGMORPHON 2022 共享任務團隊](https://aclanthology.org/2022.sigmorphon-1.11/)，[法語單詞切分訓練集](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.train.tsv)，[CC BY-SA 3.0](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license)。這項任務的資料來自 Wiktionary、MorphyNet、UniMorph 和 Universal Dependencies。Lingfern 用訓練集辨識複合詞內部的邊界、整詞和反覆出現的詞幹。
- [UniMorph 貢獻者提供的法語屈折範式](https://github.com/unimorph/fra/tree/f672f8cceb2d5f5a1e2241b5622c8845f8274635)，[CC BY-SA 3.0](https://github.com/unimorph/fra/blob/f672f8cceb2d5f5a1e2241b5622c8845f8274635/README.md)。Lingfern 僅為屈折詞典已收錄的動詞補齊缺少的變位形式。
- 法語和[英語分析器](../../../public/licenses/english-morphology/README.md)都沿父節點連結做廣度優先搜尋。該方法改編自 Avinash Bhojanapalli 的 [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs)，改編部分適用 [MIT 授權聲明](../../../public/licenses/english-morphology/Crosstem-MIT.txt)。

Lingfern 統一 Unicode 編碼形式，映射語法特徵，濾除相互衝突的詞條和構詞關係不明確的分析，補充不規則詞形，記錄表層拼寫變化，並按屈折範式歸納允許的改寫規則。分析器在本機還原結構樹並對候選結果排序。推斷出的關係和有歧義的分析需要人工核對。收錄範圍隨詞元、拼寫、語體和分析方式而異。

## 復現構建結果 {#reproduction}

將這四個檔案放在儲存庫外的同一個目錄。編譯器在使用前會核對各檔案的 SHA-256 雜湊值。

- [fra.derivational.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/fra/fra.derivational.v1.tsv)
- [fra.inflectional.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/fra/fra.inflectional.v1.tsv)
- [fra.word.train.tsv](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.train.tsv)
- [fra](https://raw.githubusercontent.com/unimorph/fra/f672f8cceb2d5f5a1e2241b5622c8845f8274635/fra)

從專案根目錄執行 `node scripts/morphology-french.mjs /path/to/files --check` 以逐位元組比較索引。移除 `--check` 即可重新產生索引。應用程式執行與一般建置直接使用已編譯的資料，無須連線到上游資料來源。

## 評估 {#evaluation}

執行 `node scripts/morphology-french-benchmark.mjs` 進行本機迴歸測試。加上 `--index` 則改為檢查整個內建索引的結構和拼寫。若要單獨檢查語素切分結果，請在指令後附上原始[法語測試標籤](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.test.gold.tsv)檔案的路徑。編譯器不會讀取該檔案。切分標籤只標示葉節點的序列，與索引有共同的資料來源，無法據此評估詞綴的附著順序或判斷哪種詞形分析較合適。
