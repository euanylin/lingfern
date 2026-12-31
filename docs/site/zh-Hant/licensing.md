---
title: "Lingfern 程式碼、文件與教材的授權"
description: "區分專案程式碼、原創內容與第三方材料適用的條款，查閱再利用模型、文字、圖形與錄音時的姓名標示要求。"
---

Lingfern 的程式碼、文件、學習材料和圖稿適用不同的許可。下文僅涉及相應 Lingfern 貢獻者有權許可的部分。檔案收錄在儲存庫中，不能據此認定所有權，也不會因此取代更具體的宣告。

## 各項許可的適用範圍 {#what-each-licence-covers}

| 材料 | 適用條款 |
|---|---|
| Lingfern 自行編寫的軟體，包括程式邏輯、建置和前置處理工具、測試、樣式與功能設定 | [Apache License 2.0](../../../LICENSE)。保留適用的版權、許可和署名宣告。所含第三方程式碼仍按其各自的條款使用。 |
| Lingfern 編寫的文件和原創的非程式碼文字，包括原創介面文案、教學內容和說明文字 | [CC BY 4.0](../../../LICENSES/CC-BY-4.0.txt)。請為貢獻者和專案署名，附上許可連結並註明改動。包含這些文字的軟體按程式碼另行許可。 |
| 另有條款的第三方程式碼、詞典、文章節選、引文、錄音、轉寫、字型、模型和輸出 | 依照各來源或各元件的具體條款。Lingfern 的許可不會取代這些條款，也不會解除現有限制。這裡不為公有領域的材料增加限制。 |
| Lingfern 的名稱、標誌和衍生的品牌圖示 | 適用單獨的[品牌政策](../../../BRAND.md)。專案未將這些圖稿納入 Apache 或 CC BY 的一般授權範圍。 |

第三方作品的譯文和引用文字不會自動成為 Lingfern 自有的內容。來源、貢獻者、版次和地域方面的現有限制仍然有效。倉庫收錄了預處理記錄，也不等於相關來源已獲准分發或用於課程。

## 署名 {#attribution}

專案名為 **Lingfern**  
貢獻者署名為 **Lingfern contributors**  
專案連結為 **https://lingfern.com**  
原始碼儲存庫為 **https://github.com/euanylin/lingfern**

署名時請使用專案連結。各項服務涉及哪些資料，可參閱[資料與隱私指南](../../../README.md#readme-privacy)。

對於採用 Apache 許可的軟體，請保留許可要求的各項宣告和隨附的 [NOTICE](../../../NOTICE)。NOTICE 中列出的 Lingfern 名稱和專案連結用於標明來源。這份宣告不要求展示徽章、投放廣告或事先取得批准，也不增加商業使用限制或其他許可條件。

對於適用 CC BY 的文件和原創非程式碼內容，可以參考以下署名方式。

> 本作品基於 Lingfern contributors 創作的 Lingfern，專案地址為 <https://lingfern.com>，採用 CC BY 4.0 許可，許可全文見 <https://creativecommons.org/licenses/by/4.0/>。請在此說明所做的改動。

請按實際許可選擇適合發表媒介的署名方式。示例的措辭可調整，也不表示專案提供背書。第三方作者應得的署名須另行保留。

版權宣告「2026 Lingfern contributors」用於標明由專案控制的貢獻部分。它不主張對第三方作品的所有權，也不指代獨立的法律實體。

## 第三方材料 {#third-party-material}

再分發材料時，請隨附原始署名、許可檔案和特定來源的宣告。可先查閱[內容與執行時依賴宣告](../../../public/THIRD_PARTY_NOTICES.md)和[開發依賴宣告](../../../Dependency_Notices.md)，再核對具體文字、詞典或錄音隨附的宣告。

[署名目錄](../../../content/about-credits.json)列出直接依賴、打包的元件、各自用途、上游儲存庫和許可標識。「關於」頁面和自動生成的元件宣告共用這份目錄。[分析器資源包說明](../../../public/THIRD_PARTY_NOTICES.md#vendored-and-adapted-components)連結到各引擎、模型和執行時的來源及保留的宣告。

[間接依賴套件索引](../../../content/about-packages.json)列出應用程式和 Worker 建置結果中實際包含的套件。如果同一個套件的不同副本附有不同聲明，索引會在該套件名稱下分別列出。[已安裝依賴套件的聲明](../../../public/THIRD_PARTY_NOTICES.md)也保留了已安裝但未納入執行程式碼的套件記錄。

| 元件 | 原始碼和改編記錄 |
| --- | --- |
| Word 排版和編輯控制元件 | [HarfBuzz](../../../public/licenses/@docx-editor.dev__core@2.43.0/licenses/HarfBuzz-COPYING.txt), [harfbuzzjs](../../../public/licenses/@docx-editor.dev__core@2.43.0/THIRD_PARTY_NOTICES.md), [Material Symbols](../../../public/licenses/@docx-editor.dev__react@2.43.0/licenses/MaterialSymbols-NOTICE.md) 和 [shadcn/ui](../../../public/licenses/@docx-editor.dev__react@2.43.0/licenses/shadcn-ui-MIT.md) |
| DOT 渲染 | [HPCC WebAssembly](../../../public/licenses/@hpcc-js__wasm-graphviz@1.32.1/THIRD-PARTY-NOTICES.txt) 包含 Graphviz、Expat、zlib 和 Emscripten 元件。 |
| 可選的英語分析器 | [Stanza 成分分析器](../../../public/resources/tree-stanza-v1/README.md)、[Stanza 依存分析器](../../../public/resources/tree-dependency-v1/README.md)和 [Hol-CCG](../../../public/resources/tree-hol-ccg-v1/README.md)。兩個 Stanza 包所用的詞向量另有使用條款。 |
| 內建構詞詞典 | [英語](../../../public/licenses/english-morphology/README.md)、[法語](../../../public/licenses/french-morphology/README.md)、[義大利語、西班牙語和葡萄牙語](../../../public/licenses/romance-morphology/README.md)、[德語、俄語、波蘭語、匈牙利語和芬蘭語](../../../public/licenses/paradigm-morphology/README.md)、[馬來語和印度尼西亞語](../../../public/licenses/malindo-morphology/README.md)、[土耳其語](../../../public/licenses/turkish-morphology/README.md)及[其餘 13 種語言](../../../public/licenses/multilingual-morphology/README.md)。 |
| 瀏覽器中的 JSON Schema 驗證 | [@cfworker/json-schema](../../../public/licenses/@cfworker__json-schema@4.1.1/LICENSE.md)，隨 MCP SDK 打包。 |

可選的 [AJ-BERT 資源包](../../../public/resources/tree-aj-bert-v1/README.md)附有 [BSD-2-Clause 宣告](../../../public/resources/tree-aj-bert-v1/LICENSE-aj.txt)、[BERT 的 Apache-2.0 許可條款](../../../public/resources/tree-aj-bert-v1/LICENSE-bert.txt)和[轉換說明](../../../public/resources/tree-aj-bert-v1/NOTICE.txt)。它使用另行安裝的 [UDPipe 檔案和模型](../../../public/resources/tree-parser-v1/README.md)，必要時可以回退到 [Charniak](../../../public/resources/tree-constituency-v1/README.md)。請保留各元件的使用條款。商業分發前，請分別審查實際分發內容與訓練資料來源。這些宣告不授予訪問 Penn Treebank 資料的權限。

結構樹編輯器使用 [Efficient Language Detector](https://github.com/nitotm/efficient-language-detector-js) 的超小型模型在本機辨識語言，應用程式隨附其 [Apache-2.0 許可證](../../../public/licenses/eld@2.1.1/LICENSE)。匯出 PDF 時可以嵌入 Fern Tree Bold，它是 [DejaVu Sans Bold 2.37](https://dejavu-fonts.github.io/) 的重新命名字型子集。詳見[字型版權與許可](../../../public/licenses/fern-tree/LICENSE)。

樹狀圖的 LaTeX 匯出使用 Noto Sans、Noto Sans CJK SC 和 Plangothic 的重新命名字型子集。[字型著作權與 SIL 開放字型授權條款](../../../public/licenses/fern-tree-latex/OFL.txt)。

[原始 Java 版 tidy-tree 演算法](https://github.com/cwi-swat/non-layered-tidy-trees/blob/e84be1bb8cc825fbe16ff000443cb8cf25ce8dd8/treelayout/algorithm/Paper.java#L3-L8)的原始檔頭宣告其程式碼屬於公有領域。Lingfern 所用的 [JavaScript 移植版](https://github.com/stetrevor/non-layered-tidy-tree-layout)宣告採用 MIT 許可，並保留了[原始 MIT 宣告](../../../public/licenses/non-layered-tidy-tree-layout@2.0.2/LICENSE)。

<a id="pending-provenance-checks"></a>

### 短語中心語規則的來源 {#phrase-head-rule-provenance}

Lingfern 根據語法類別和成分位置，自行編寫了確定短語中心語的啟發式規則。標籤的含義見 Penn Treebank II 括號標註指南。[中心語判定實現](../../../src/shared/tree-forms.ts) · [Penn Treebank II 指南](https://languagelog.ldc.upenn.edu/myl/PennTreebank1995.pdf)

這些條款不授權公開個人學習資料、認證資訊或非公開的查核資料。公開原始碼也不授予存取使用者學習紀錄或已連結服務的權限。

## 許可證全文 {#licence-texts}

[LICENSE](../../../LICENSE) 和 [LICENSES/CC-BY-4.0.txt](../../../LICENSES/CC-BY-4.0.txt) 保留了標準許可的原文。請以這些許可及適用的具體宣告為準，專案附加條件不能取代它們。
