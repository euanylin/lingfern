---
title: "義大利語、西班牙語與葡萄牙語的構詞資料"
description: "對照三種語言的派生與屈折資料，說明詞典如何處理拼字變化、不規則詞形及附著代名詞。"
---

Lingfern 按 [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/) 釋出改編後的詞典 `content/morphology-{it,es,pt}.json` 和 `content/morphology-profiles.json` 中的字元計數。[許可全文](../../../public/ipa/CC-BY-SA-3.0.txt)可離線查閱。註明源專案、其貢獻者、維基詞典和維基百科貢獻者以及 Lingfern 貢獻者的出處，識別變更內容，並保留適用於改編資料的共享相同條款。

## 來源與改動 {#sources-and-changes}

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/)。v1 的派生和屈折檔案為 [義大利語](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/ita)、[西班牙語](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/spa) 和 [葡萄牙語](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/por) 提供了來自維基詞典的父詞對、分類、詞綴和屈折形式。[源許可](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license)。
- [UniMorph](https://unimorph.github.io/) 貢獻者。Lingfern 為 [義大利語](https://github.com/unimorph/ita/blob/fa2cc6ce173643e748bd8f4162709365bdc98805/README.md)、[西班牙語](https://github.com/unimorph/spa/blob/b9655efb0e5ce0f99809badaa7f4e93017ab8430/README.md) 和 [葡萄牙語](https://github.com/unimorph/por/blob/fc2778e08e2da476d9d2f27f15f218b1cbb25ad5/README.md) 的詞形變化模式填充了缺失的動詞格。每個版本的釋出均列出了其歸屬資訊和 CC BY-SA 3.0 條款。
- Khuyagbaatar Batsuren · [SIGMORPHON 2022 共享任務團隊](https://aclanthology.org/2022.sigmorphon-1.11/)。[義大利語](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/ita.word.train.tsv) 和 [西班牙語](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/spa.word.train.tsv) 詞訓練劃分提供了整詞和邊界證據，包括義大利語複合詞候選。[源許可證及上游引用](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license)。葡萄牙語未使用 SIGMORPHON 劃分。
- 共享的廣度優先父節點搜尋由 Avinash Bhojanapalli 基於 [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs) 進行了改進。其 [MIT 許可](../../../public/licenses/english-morphology/Crosstem-MIT.txt) 隨附該實現。

Lingfern 對 Unicode 進行歸一化，對映特徵束，過濾衝突類別和不透明對，新增選定的拼寫變體和不規則形式，並按詞根編譯可逆重寫規則。它從這些詞典中提取量化字元三元組計數，以對區域性查詢進行排序。推斷或競爭的讀音可能需要修正。讀音順序是一種啟發式方法。

以下語法參考包含了具體規則。未捆綁額外的表格或記錄。

- 義大利分詞遵循[Treccani的協定描述](https://www.treccani.it/enciclopedia/participio_%28La-grammatica-italiana%29/)。助動詞形式和複合代詞遵循[Zanichelli](https://staticmy.zanichelli.it/catalogo/assets/a03.9788808128300.pdf#page=24)、[Collins](https://www.collinsdictionary.com/it/coniugazione/italiano/avere)和[Treccani](https://www.treccani.it/enciclopedia/pronomi-personali_%28La-grammatica-italiana%29/)。
- 西班牙語附著詞的重音遵循[RAE拼寫指南](https://www.rae.es/diccionario-estudiante/docs/ortografia.pdf#page=16)。
- 葡萄牙語的不規則形式已與[Infopédia中的morrer](https://www.infopedia.pt/dicionarios/verbos-portugueses/morrer)進行比對，同時也與Priberam中的[repor](https://dicionario.priberam.org/conjugar/reposto)和[eleger](https://www.dicionario.priberam.org/conjugar/eleger)進行了對比。
- 葡萄牙語的拼寫和附詞基於 Ciberdúvidas 關於 [過去式結尾 -ámos](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/a-norma-e-as-terminacoes--amos-e--amos/27730)、[代詞附著](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/pronomes-pessoais/6149) 以及 [-lo 和 -no 形式](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/a-origem-de--lo-e--no-pronome-pessoal--o/34400) 的討論。

## 復現構建結果 {#reproduction}

使用固定連結和 SHA-256 值（在 `scripts/morphology-romance-sources.json` 中）。將十二個構建輸入放置在其對應的清單名稱下，位於單個本地目錄中。包含西班牙語屈折部分、名為 `pt.inflectional.v1.tsv` 的葡萄牙語檔案以及無副檔名的 UniMorph 檔案 `ita`、`spa` 和 `por`。四個開發和測試檔案為可選，且不包含在編譯過程中。

在倉庫根目錄下使用 Node 24, 執行以下命令。在編譯命令中省略 `--check` 以重新生成索引。驗證過程會本地讀取公共資料和合成迴歸案例。

```sh
node scripts/morphology-romance.mjs /path/to/files --check
node scripts/morphology-romance-benchmark.mjs --check
node scripts/morphology-romance-benchmark.mjs --evaluation --check
node scripts/morphology-romance-benchmark.mjs --index
node scripts/morphology-romance-benchmark.mjs it /path/to/files/ita.word.test.gold.tsv
node scripts/morphology-romance-benchmark.mjs es /path/to/files/spa.word.test.gold.tsv
```

可選的 SIGMORPHON 檢查會測量支援的全小寫字母集合中的葉序列精確性。源資料與其他詞典存在重疊。這些比較無法驗證父節點順序、類別或語法特徵。
