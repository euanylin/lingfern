---
title: "以屈折範式分析多種語言的詞形"
description: "介紹德語、俄語、波蘭語、匈牙利語和芬蘭語的屈折變化表來源，以及辨認詞形與還原詞幹時的限制。"
---

`content/morphology-{de,ru,pl,hu,fi}.json` 中改編後的詞典、`content/morphology-paradigm-profiles.json` 中的字元計數以及來自原始材料的測試條目，均按 [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/) 共享。[許可全文](../../../public/ipa/CC-BY-SA-3.0.txt)可離線查閱。註明以下專案及貢獻者，以及 Lingfern 貢獻者，識別所作的修改，並在對這些資料的改編中保留共享相同條款。

## 來源 {#sources}

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/)。Lingfern 使用 [v1 版本](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a) 用於德語、俄語、波蘭語、匈牙利語和芬蘭語的派生形式，以及俄語、匈牙利語和芬蘭語的屈折形式。請致謝貢獻的 Wiktionary 編輯者。
- Khuyagbaatar Batsuren · [SIGMORPHON 2022 共享任務團隊](https://aclanthology.org/2022.sigmorphon-1.11/)。[俄語和匈牙利語詞級訓練集](https://github.com/sigmorphon/2022SegmentationST/tree/ac161e1107e423577e922b05f8c43c6ebad6722a/data) 提供分詞證據和精確的複合詞對。開發集和測試集標籤僅用於可選的對比命令。
- [UniMorph 專案](https://unimorph.github.io/) 及其貢獻者。[德語](https://github.com/unimorph/deu/tree/d226d2112d3490d8f04ece10d4538123d4297a39) 和 [匈牙利語](https://github.com/unimorph/hun/tree/20d5e04211bbab3dd689c99637356a8eab7c5fd7) 部分感謝英語維基詞典。匈牙利語轉換由 Christo Kirov、Ryan Cotterell 和 Khuyagbaatar Batsuren 完成，驗證由 Judit Ács 和 Gábor Bella 完成。[俄語](https://github.com/unimorph/rus/tree/50dcabfd0a04bd4d187ffb0d5cdd54af94863dec) 和 [芬蘭語](https://github.com/unimorph/fin/tree/fe0a2707244ed2ce2fe5d92a4a57c92271b32e1f) 版本感謝維基百科貢獻者。
- [UniMorph Polish](https://github.com/unimorph/pol/tree/021f30fde6529be8433ec2f0e41b062f1c694c4c) · `pol.xz` · [Słownik gramatyczny języka polskiego (SGJP)](https://sgjp.pl/). 作者 · Marcin Woliński, Zygmunt Saloni, Robert Wołosz, Włodzimierz Gruszczyński, Danuta Skowrońska & Zbigniew Bronk. 轉換為 UniMorph 格式 · Witold Kieraś. Saloni et al., *Słownik gramatyczny języka polskiego*, 第 3 版 (2015). Woliński & Kieraś, *The On-Line Version of Grammatical Dictionary of Polish* (LREC 2016). 另有一份維基詞典檔案 `pol`，僅用於對照。
- 遍歷採用了 Avinash Bhojanapalli 的 [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs)。原始的 [MIT 通知](../../../public/licenses/english-morphology/Crosstem-MIT.txt) 隨附該實現。

## 改動與限制 {#modifications-and-limits}

Lingfern 將拼寫標準化為NFC形式，並保留單個單詞、拼寫派生、特徵束以及有據可查的詞根特定編輯。它會去重行資料，排除不支援的多詞和否定派生形式，對相同編輯進行分組，並分別壓縮每個詞典。字元計數的順序決定了拉丁字母查詢的可能性。它們永遠不會建立派生關係。複合詞猜測、productive擴充套件和競爭性讀法被標記為不確定。

- 德語查詢會摺疊大小寫。編譯器根據不定式證據恢復可分離的片語，排除截斷的複合詞，並在保留以-e結尾的形式的同時，增加現代無標記的賓格形式。分析器能夠區分連線元素與格字尾，並處理不連續的分詞標記。
- 俄羅斯語言查詢在缺少 ё 符號時會作為降級處理。編譯器會現代化最終的硬音符號，填補不同來源之間的空白，並過濾掉與過去分詞重複的時態標籤。反身字尾可以跟在單獨證實的有限形式之後。連詞保持其完整形式以及圍繞 о 或 е 的表面詞幹。補充形式單獨列出。
- 第二人稱 -sz 和 -cie 詞形的標籤根據單數和複數進行對齊。完美時動詞的合成非過去時形式獲得將來時。肯定分詞和動名詞保留其變格形式。編譯器還排除了缺少最終 NEG 標籤的否定主動分詞。
- 匈牙利語使用帶有外部格標記的已知所有格形式，包括同化字尾。芬蘭語允許在所有格前使用格標記，並允許有界附著語序。編譯器會過濾引用被佔有詞或已變格詞作為新詞類的示例。它將選定的芬蘭語屈折類擴充套件到 käsi、vuosi、kieli、päivä 和 sade。芬蘭語施事名詞為 -aja/-äjä 和 -ija/-ijä 使用獨立的類別。
- `scripts/morphology-supplements.mjs` 列出了額外的詞形變化、型別修正和關係，但這些內容的優先順序較低。這些分析描述了孤立詞的若干讀法。詞化意義、方言、專有名詞、不常見的複合詞以及高度產生成的形式可能需要人工分析。

## 復現構建結果 {#reproduction}

使用專案 Node 版本和依賴項，加上 `xz` 命令。將原始位元組儲存到 `scripts/morphology-paradigms-sources.json` 中的基名下。它列出了不可變的 URL 和 SHA-256 值。 16 構建輸入包括五個 MorphyNet 派生表、三個屈折表（保持俄語 ZIP 檔案不變）、兩個 SIGMORPHON 訓練檔案，以及 UniMorph `deu`、`rus`、`pol.xz`、`hun`、`fin.1` 和 `fin.2`。不要解壓或重新命名兩個壓縮輸入檔案。

```sh
node --max-old-space-size=4500 scripts/morphology-paradigms.mjs /path/to/files --check
node scripts/morphology-paradigms-benchmark.mjs --check
node scripts/morphology-paradigms-benchmark.mjs --review --check
node scripts/morphology-paradigms-benchmark.mjs --evaluation
node scripts/morphology-paradigms-benchmark.mjs --index
node scripts/morphology-paradigms-benchmark.mjs --projections
node scripts/morphology-paradigms-benchmark.mjs ru /path/to/files/rus.word.test.gold.tsv
node scripts/morphology-paradigms-benchmark.mjs hu /path/to/files/hun.word.test.gold.tsv
node scripts/morphology-paradigms-benchmark.mjs de /path/to/files/deu.inflectional.v1.tsv
node scripts/morphology-paradigms-benchmark.mjs pl /path/to/files/pol
```

在編譯器中省略 `--check` 以重新生成所有詞典和查詢檔案。普通構建和執行時分析無需訪問這些倉庫。

迴歸、複審以及未經過濾的源樣本在每種語言中使用不重疊的標註詞彙表。複審集在篩選出競爭性案例和無標記複合詞後檢查源示例。未經過濾的集保留這些衝突以便診斷。可選的 SIGMORPHON 對比分析測量葉序列，但無法確定內部附著、詞類或屈折準確性。單獨的德語 MorphyNet 和波蘭語 UniMorph 檔案則透過詞根、拼寫、格和數來測量名詞詞典的重疊度。上游來源存在重疊。
