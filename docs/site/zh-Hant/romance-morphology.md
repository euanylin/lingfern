---
title: "義大利語、西班牙語與葡萄牙語的構詞資料"
description: "對照三種語言的派生與屈折資料，說明詞典如何處理拼字變化、不規則詞形及附著代名詞。"
---

改編後的詞典 `content/morphology-{it,es,pt}.json` 和字元計數 `content/morphology-profiles.json` 均依 [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/) 授權釋出。[授權條款全文](../../../public/ipa/CC-BY-SA-3.0.txt) 可離線查閱。請註明原始專案及其貢獻者，以及維基詞典、維基百科和 Lingfern 的貢獻者，說明所作變更，並在改編資料時遵守適用的「相同方式分享」條款。

## 來源與改動 {#sources-and-changes}

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/)。[義大利語](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/ita)、[西班牙語](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/spa)和[葡萄牙語](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/por)的派生與屈折資料檔提供來自維基詞典的派生詞與基詞配對、詞類、詞綴及屈折形式。[原始資料授權](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license)。
- [UniMorph](https://unimorph.github.io/) 貢獻者。Lingfern 參照[義大利語](https://github.com/unimorph/ita/blob/fa2cc6ce173643e748bd8f4162709365bdc98805/README.md)、[西班牙語](https://github.com/unimorph/spa/blob/b9655efb0e5ce0f99809badaa7f4e93017ab8430/README.md)和[葡萄牙語](https://github.com/unimorph/por/blob/fc2778e08e2da476d9d2f27f15f218b1cbb25ad5/README.md)的動詞變位表，補齊缺少的詞形。各連結指向的發布頁均列有署名資訊和 CC BY-SA 3.0 條款。
- Khuyagbaatar Batsuren 與 [SIGMORPHON 2022 共享任務團隊](https://aclanthology.org/2022.sigmorphon-1.11/)。[義大利語](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/ita.word.train.tsv)和[西班牙語](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/spa.word.train.tsv)的單字切分訓練集用於辨識整詞和詞內邊界，也可協助找出義大利語複合詞候選。請參閱[原始資料授權與上游署名](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license)。葡萄牙語分析未使用 SIGMORPHON 資料集。
- 各分析器沿父節點連結進行廣度優先搜尋的方法改編自 Avinash Bhojanapalli 的 [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs)。程式碼附有原始 [MIT 授權聲明](../../../public/licenses/english-morphology/Crosstem-MIT.txt)。

Lingfern 統一 Unicode 編碼形式，映射語法特徵組合，濾除詞類衝突和構詞關係不明確的詞對，補充部分拼寫交替和不規則詞形，再按詞元編排可逆的改寫規則。分析器根據這些詞典中連續三個字元的量化頻數安排本機查詢順序。候選排序只供參考，推斷得出或有歧義的分析可能需要修正。

部分規則參考了以下文法資料。詞包不另附表格或錄音。

- 義大利語分詞的一致關係參照 [Treccani 的說明](https://www.treccani.it/enciclopedia/participio_%28La-grammatica-italiana%29/)。助動詞形式和代詞組合參照 [Zanichelli](https://staticmy.zanichelli.it/catalogo/assets/a03.9788808128300.pdf#page=24)、[Collins](https://www.collinsdictionary.com/it/coniugazione/italiano/avere) 和 [Treccani](https://www.treccani.it/enciclopedia/pronomi-personali_%28La-grammatica-italiana%29/)。
- 西班牙語動詞後接附著代詞時的重音標註遵循 [RAE 拼寫指南](https://www.rae.es/diccionario-estudiante/docs/ortografia.pdf#page=16)。
- 葡萄牙語的不規則形式對照了 [Infopédia 的 morrer 詞條](https://www.infopedia.pt/dicionarios/verbos-portugueses/morrer)以及 Priberam 的 [repor](https://dicionario.priberam.org/conjugar/reposto) 和 [eleger](https://www.dicionario.priberam.org/conjugar/eleger) 詞條。
- 葡萄牙語拼寫和後附代詞的處理依據 Ciberdúvidas 對[過去時詞尾 -ámos](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/a-norma-e-as-terminacoes--amos-e--amos/27730)、[代詞附著](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/pronomes-pessoais/6149)以及 [-lo 和 -no 兩種形式](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/a-origem-de--lo-e--no-pronome-pessoal--o/34400)的說明。

## 復現構建結果 {#reproduction}

使用 `scripts/morphology-romance-sources.json` 中指定的網址和 SHA-256 值。將建置所需的 12 個檔案依照清單上的檔名放在同一個本機目錄中。西班牙語屈折資料分成兩個檔案，兩者都要放入。另請核對葡萄牙語檔案 `pt.inflectional.v1.tsv` 和沒有副檔名的 UniMorph 檔案 `ita`、`spa`、`por`。另外 4 個開發及測試檔案可視需要準備，不參與編譯。

在儲存庫根目錄使用專案指定的 Node.js 環境執行下列指令。重建索引時，去掉編譯指令中的 `--check`。驗證在本機讀取公開資料和合成迴歸測試案例。

```sh
node scripts/morphology-romance.mjs /path/to/files --check
node scripts/morphology-romance-benchmark.mjs --check
node scripts/morphology-romance-benchmark.mjs --evaluation --check
node scripts/morphology-romance-benchmark.mjs --index
node scripts/morphology-romance-benchmark.mjs it /path/to/files/ita.word.test.gold.tsv
node scripts/morphology-romance-benchmark.mjs es /path/to/files/spa.word.test.gold.tsv
```

選用的 SIGMORPHON 檢查只針對由支援的小寫字母組成的詞，核對葉節點序列是否完全一致。來源資料與其他詞典有重疊。這項檢查無法驗證父節點順序、類別或語法特徵。
