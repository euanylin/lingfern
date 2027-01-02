---
title: "以屈折範式分析多種語言的詞形"
description: "介紹德語、俄語、波蘭語、匈牙利語和芬蘭語的屈折變化表來源，以及辨認詞形與還原詞幹時的限制。"
---

改編後的詞典 `content/morphology-{de,ru,pl,hu,fi}.json`、字元計數 `content/morphology-paradigm-profiles.json` 以及取自原始材料的測試項目均依 [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/) 授權釋出。[授權條款全文](../../../public/ipa/CC-BY-SA-3.0.txt) 可離線查閱。請註明下列專案及其貢獻者和 Lingfern 貢獻者，說明所作變更，並在改編資料時遵守適用的「相同方式分享」條款。

## 來源 {#sources}

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/)。Lingfern 使用[這些資料檔](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a)分析德語、俄語、波蘭語、匈牙利語及芬蘭語的派生，以及俄語、匈牙利語及芬蘭語的屈折變化。請註明參與貢獻的維基詞典編輯者。
- Khuyagbaatar Batsuren 與 [SIGMORPHON 2022 共享任務團隊](https://aclanthology.org/2022.sigmorphon-1.11/)。[俄語和匈牙利語詞級訓練集](https://github.com/sigmorphon/2022SegmentationST/tree/ac161e1107e423577e922b05f8c43c6ebad6722a/data)提供語素切分的依據，標明複合詞由哪兩個成分組成。開發集和測試集的標註只用於選用的對照檢查。
- [UniMorph 專案](https://unimorph.github.io/)及其貢獻者。[德語](https://github.com/unimorph/deu/tree/d226d2112d3490d8f04ece10d4538123d4297a39)和[匈牙利語](https://github.com/unimorph/hun/tree/20d5e04211bbab3dd689c99637356a8eab7c5fd7)資料註明來源為英文維基詞典。匈牙利語資料由 Christo Kirov、Ryan Cotterell 和 Khuyagbaatar Batsuren 轉換，Judit Ács 和 Gábor Bella 驗證。[俄語](https://github.com/unimorph/rus/tree/50dcabfd0a04bd4d187ffb0d5cdd54af94863dec)和[芬蘭語](https://github.com/unimorph/fin/tree/fe0a2707244ed2ce2fe5d92a4a57c92271b32e1f)資料也為維基百科貢獻者署名。
- [UniMorph Polish](https://github.com/unimorph/pol/tree/021f30fde6529be8433ec2f0e41b062f1c694c4c) · `pol.xz` · [Słownik gramatyczny języka polskiego (SGJP)](https://sgjp.pl/). 作者 · Marcin Woliński, Zygmunt Saloni, Robert Wołosz, Włodzimierz Gruszczyński, Danuta Skowrońska & Zbigniew Bronk. 轉換為 UniMorph 格式 · Witold Kieraś. Saloni et al., *Słownik gramatyczny języka polskiego*, 第 3 版 (2015). Woliński & Kieraś, *The On-Line Version of Grammatical Dictionary of Polish* (LREC 2016). 另有一份維基詞典檔案 `pol`，僅用於對照。
- 走訪方法改編自 Avinash Bhojanapalli 的 [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs)。程式碼附有原始 [MIT 授權聲明](../../../public/licenses/english-morphology/Crosstem-MIT.txt)。

## 改動與限制 {#modifications-and-limits}

Lingfern 將拼寫規範化為 NFC 形式，保留單詞、標有類型的派生關係、語法特徵組合和有詞形依據的詞元改寫規則。編譯器去除重複項和不支持的多詞、否定範式，合併相同的改寫規則，分別壓縮每部詞典。字元頻數只用於安排拉丁字母詞的查詢順序。複合詞推測、按能產規則擴展的詞形和有歧義的分析都會標為不確定。

- 德語查詢不區分大小寫。編譯器根據不定式還原可分小品詞，排除截斷的複合詞，保留仍在使用的 -e 與格形式，並補入現代德語無標記的與格形式。分析器能區分連接成分與格後綴，也能處理分布在詞幹兩側的分詞標記。
- 俄語查詢允許把漏寫兩點的 е 還原為 ё。編譯器按現代拼寫處理詞尾硬音符號，用不同來源相互補缺，濾掉與過去分詞重複的殘缺時態標籤。有獨立證據的限定動詞形式後可接反身後綴。參與複合的名詞保留完整詞形和連接元音 о 或 е 兩側的實際詞幹。經核對的異幹互補形式另列。
- 波蘭語第二人稱詞尾 -sz 和 -cie 分別標為單數和複數。完成體動詞的綜合式非過去時標為將來時。肯定式分詞和動名詞保留變格形式。編譯器還排除末尾缺少 NEG 標籤的否定式主動分詞。
- 匈牙利語採用有詞例支持的領屬形式，格標記接在領屬標記之後，也包括發生同化的後綴。芬蘭語允許格標記先於領屬標記，也允許有限的附著詞序列。編譯器會濾掉把帶領屬標記或已變格的詞誤列為新詞元的條目。käsi、vuosi、kieli、päivä 和 sade 也適用選定的芬蘭語屈折類別。施事名詞的 -aja/-äjä 和 -ija/-ijä 分屬不同類別。
- `scripts/morphology-supplements.mjs` 列出補充範式、按類型標註的修正和優先順序較低的關係。這些分析只涵蓋單個詞在沒有上下文時的部分可能解釋。詞彙化義、方言、專名、罕見複合詞和能產性很高的形式可能需要人工分析。

德語中，如果詞典同時收錄兩個名詞及其派生關係，分析器可將 -en 識別為構詞後綴。不可分前綴後不另加分詞標記 ge-。以 -er 或 -em 結尾的形容詞後若緊接著首字母大寫的名詞，分析器會參考該名詞的性、數和格來排列候選。編輯器依優先順序列出最多六種讀法。如果同一讀法有不同的構詞結構，清單末尾還會顯示最多兩棵可單獨選取的樹。

匈牙利語輸入可用 + 標出構詞邊界，分析器會核對有記錄的詞幹變化和 -ik 派生。若名詞有獨立的屈折範式，且較短的複合成分在複數中變換詞幹，整詞讀法可能優先，複合詞讀法仍可選。若還有從動詞中心語派生的記錄，完整複合詞樹排在標有 MorphyNet 的讀法之前。兩種讀法都保留修飾成分。

## 復現構建結果 {#reproduction}

使用專案指定的 Node.js 環境、相依套件和 `xz` 指令。依照 `scripts/morphology-paradigms-sources.json` 中的檔名、來源網址和 SHA-256 校驗值準備 16 份原始檔。MorphyNet 提供五種語言的派生表和俄語、匈牙利語、芬蘭語的三份屈折表，另需兩份 SIGMORPHON 訓練檔和六份 UniMorph 檔案（`deu`、`rus`、`pol.xz`、`hun`、`fin.1`、`fin.2`）。俄語 ZIP 和波蘭語 XZ 檔案須保留原名和壓縮格式。

```sh
node --max-old-space-size=4500 scripts/morphology-paradigms.mjs /path/to/files --check
node scripts/morphology-paradigms-benchmark.mjs --check
node scripts/morphology-paradigms-benchmark.mjs --review --check
node scripts/morphology-paradigms-benchmark.mjs --evaluation --check
node scripts/morphology-paradigms-benchmark.mjs --index
node scripts/morphology-paradigms-benchmark.mjs --projections
node scripts/morphology-paradigms-benchmark.mjs ru /path/to/files/rus.word.test.gold.tsv
node scripts/morphology-paradigms-benchmark.mjs hu /path/to/files/hun.word.test.gold.tsv
node scripts/morphology-paradigms-benchmark.mjs de /path/to/files/deu.inflectional.v1.tsv
node scripts/morphology-paradigms-benchmark.mjs pl /path/to/files/pol
```

省略 `--check` 即可重新產生詞典和查詢設定。一般建置和本機分析都無須存取來源儲存庫。

加上 `--check` 後，每種語言的每組樣本都採用相同的驗收標準。200 個分析項目中至少 170 個首選符合標註，100 個對照詞中誤拆不超過 3 個。

每種語言的迴歸集、複核集和未篩選樣本使用互不重疊的標註詞表。複核集排除了格有多種解讀的詞形和未標出構詞邊界的複合詞，未篩選樣本保留這些例子供診斷。SIGMORPHON 對照只比較葉節點序列，無法驗證內部附著關係、詞類或屈折分析。另用德語 MorphyNet 和波蘭語 UniMorph 檔案，按詞元、拼法、格和數比對名詞詞典的重合程度。上游資料來源有重疊。
