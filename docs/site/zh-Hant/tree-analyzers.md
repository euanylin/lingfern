---
title: "本機句法與形態分析器的整合"
description: "開發人員可依語言和樹型註冊分析器，檢查資源載入與輸出結構，並驗證離線或結果無效時的替代行為。"
---

[英語介面卡](../../../src/data/treeAnalyzers/english.ts)提供句法和形態分析，[法語介面卡](../../../src/data/treeAnalyzers/french.ts)、[意、西、葡語介面卡](../../../src/data/treeAnalyzers/romance.ts)、[德、俄、波、匈、芬語介面卡](../../../src/data/treeAnalyzers/paradigms.ts)、[印尼語、馬來語介面卡](../../../src/data/treeAnalyzers/malindo.ts)、[土耳其語介面卡](../../../src/data/treeAnalyzers/turkish.ts)和[另十三種詞典介面卡](../../../src/data/treeAnalyzers/dictionaries.ts)只提供形態分析。新增語言時，在同一目錄實現 `TreeAnalyzers`，再在[登錄檔](../../../src/data/treeAnalyzers.ts)的 `analyzers` 中加入一項。編輯器會把註冊的語言加入手動選單。[自動識別](../../../src/shared/tree-language.ts)與介面語言、本地演算法各自獨立。註冊地區變體不會讓識別器自動推斷地區。

## 註冊和選擇 {#注册和选择}

當前的[分析語言選單](../../../src/shared/tree-language.ts)有 26 種語言，全部支援本地形態分析。英語介面卡還提供[七種句法樹型](../../../src/shared/tree-diagram.ts)。選單語言、自動識別結果、介面語言和 IPA 發音表的語言清單各有用途。不要用介面語言數量推斷詞典覆蓋範圍。擴充套件登錄檔時同步核對[使用者指南](../../../docs/structure-tree.md#分析单词)、各語言 README、頁面摘要和[關於頁範圍檢查](../../../tests/aboutCredits.test.ts)。

句法樹型和形態分析約定分別匹配。以假設的 `zh-Hant-TW` 為例，按 `zh-Hant-TW`、`zh-Hant`、`zh` 依次查詢，忽略標籤大小寫。若地區介面卡只支援形態分析，句法仍可用上級介面卡。若上級只實現依存樹，其他樹型繼續向上查詢。傳給演算法和儲存在樹上的語言始終是本次選定或識別的完整標籤。

下面是接入示例，假定已經實現了對應模組。僅接入一種模式時，省略另一種模式及其限制。

```ts
import type { TreeAnalyzers } from '../treeAnalyzers';

export const adapter:TreeAnalyzers = {
  forms:['dependency'],
  syntax:async()=>({analyze:(await import('./dependency')).parse}),
  conventions:['standard'],
  morphology:async()=>({analyze:(await import('./words')).analyzeWord}),
};
```

| 介面 | 約定 |
| --- | --- |
| `syntax` | 按需建立引擎。其 `analyze` 接收 `SyntaxInput`，包含 `source`、`language`、`form` 和 `signal`，返回 `ProjectedTree`。 |
| `forms` | 限制支援的句法樹型。省略時允許所有樹型。 |
| `morphology` | 按需建立引擎。其 `analyze` 接收 `WordInput`，包含原詞、語言、`convention`、可選的 `pos` 和 `context` 以及 `signal`，返回非空的 `TreeDiagram[]`，首項為優先讀法。 |
| `conventions` | 限制支援的形態分析約定。省略時允許所有約定。 |
| `written` | 可選的本機詞素切分與構詞步驟處理。只接受符合輸入邊界的完整分析。找不到匹配時保留使用者標出的邊界。 |
| `recognizesWord` | 可選的本機詞典查詢。手選語言跳過詞典競爭。自動模式下可用已識別的上下文和本地詞條判斷同形詞。 |
| `defaultForWords` | 預設單詞詞典。當前為英語。明確命中時優先保留，只有推測性詞綴時返回 `inferred`，允許其他已證實的詞條覆蓋。 |

## 公共形態引擎 {#公共形态引擎}

新詞典可參照[法語介面卡](../../../src/data/treeAnalyzers/french.ts)，把字元範圍和動態匯入函式交給 [`localWords`](../../../src/data/treeAnalyzers/words.ts)。它為同一語言提供普通詞、手寫輸入和本機詞條識別三個入口。載入失敗時，編輯器保留原樹與輸入，提示重新聯網載入。括號樹始終由通用輸入模組直接讀取。

[形態引擎](../../../src/shared/morphology-engine.ts)定義 `WordRules`、詞類、構詞關係和候選樹。每種語言提供父詞查詢、可接受的拼寫變化、顯式切分的還原方式和候選排序。反查時逐路徑防環，保留能抵達同一詞基的不同附加次序。從詞基正向重建時，`form` 是分析形式，`surface` 是這一層的實現，`links` 指向本層詞基。每次生成至多返回六個互相獨立的候選。

[通用輸入處理](../../../src/shared/morphology-input.ts)保留括號、詞素邊界和使用者提供的構詞步驟。瀏覽器按需載入[英語規則](../../../src/shared/morphology-en.ts)、[法語規則](../../../src/shared/morphology-fr.ts)、[意、西、葡語規則](../../../src/shared/morphology-romance.ts)、[德、俄、波、匈、芬語規則](../../../src/shared/morphology-paradigm-analyzer.ts)、[印尼語、馬來語規則](../../../src/shared/morphology-malindo.ts)、[土耳其語規則](../../../src/shared/morphology-tr.ts)或[其他語言的獨立詞典](../../../src/data/treeAnalyzers/dictionaries.ts)。命令列審查可用[同步入口](../../../src/shared/morphology.ts)。法語索引按共享詞形變化模式編譯，僅在詞基所屬的模式中應用逆向規則。應用預快取覆蓋分塊和許可檔案，分析時無需聯網獲取原始資料。

意、西、葡語分別載入獨立索引，共用[詞形還原](../../../src/shared/morphology-romance-lexicon.ts)和候選構建邏輯。編譯器按詞基記錄可逆的拼寫變換和特徵，執行時用詞基的合法規則反查。手動選語言時只載入對應模組。自動模式先查語境中的語言線索和詞條，再沿用已有英法選擇。未命中時[字元三元組](../../../src/shared/morphology-profiles.ts)決定查詢順序，仍需詞典或構詞證據。多種語言都能成立時建議手動選定。詞典載入出錯會保留輸入及原樹。

- [英語](../../../public/licenses/english-morphology/README.md)、[法語](../../../public/licenses/french-morphology/README.md)、[意、西、葡語](../../../public/licenses/romance-morphology/README.md)和[德、俄、波、匈、芬語](../../../public/licenses/paradigm-morphology/README.md)的重建說明列出許可、固定資料版本與校驗方法。
- `node scripts/morphology-romance.mjs /path/to/files --check` 對照[來源清單](../../../scripts/morphology-romance-sources.json)復建三個獨立索引和識別用的三元組表，逐位元組比較。編譯不讀取回歸集或公開開發、測試集。
- `node scripts/morphology-romance-benchmark.mjs --check` 執行每種語言的首組 300 詞開發迴歸。加 `--evaluation` 執行第二組，並檢查兩組標註的詞基、中間形式和目標詞無重疊。每組手選語言後，200 個複雜詞的首選至少匹配 170 個，100 個對照詞誤拆不超過 3 個。`auto` 統計自動選對語言的數量，`autoMiss` 統計手選首選正確但自動選錯語言的數量。兩組都用於開發複核，不能據此外推出任意文字的準確率。加 `--index` 改為逐詞檢查表層還原、附加關係和候選名稱。另見[變位、手寫、歧義與六類理論測試](../../../tests/morphology-romance.test.ts)。
- `node scripts/morphology-french-benchmark.mjs --check` 執行第一組 300 詞迴歸，加 `--evaluation` 執行第二組。指令碼校驗兩組標註詞基和目標詞不重複。`--verbose` 顯示不匹配項。每組按手選法語核對詞基、派生次序、詞綴、詞類、指定屈折特徵和歧義候選。首選至少匹配 170/200，另 100 個對照詞的誤拆不超過 3 個。自動判為法語的數量單列。兩組都用於開發複核，成績不能外推到任意法語詞。
- 分別執行 `node scripts/morphology-benchmark.mjs --index` 和 `node scripts/morphology-french-benchmark.mjs --index`，遍歷已編譯的索引並核對節點和附加關係。外部切分評測單獨執行，無法判定派生層級。
- 接入新語言時應在[註冊測試](../../../tests/tree-analyzers.test.ts)和[形態迴歸測試](../../../tests/morphology-french.test.ts)一併覆蓋手選、自動、地區標籤、歧義、缺包、切換和取消。分析失敗時保留原輸入，禁止轉交遠端重試。

### 德語、俄語、波蘭語、匈牙利語和芬蘭語 {#德语俄语波兰语匈牙利语和芬兰语}

手選時[介面卡](../../../src/data/treeAnalyzers/paradigms.ts)只載入指定詞包。孤立單詞沿用原有五語命中的優先順序，再按文字系統和[字元三元組](../../../src/shared/morphology-paradigm-profiles.ts)查詢。俄語可嘗試把 `е` 恢復成 `ё`。鄰近主語等明確語境線索須經詞條核實才能改變語言選擇。識別表只負責篩選和排序，不能單獨產生讀法。五個新介面卡都沒有註冊句法能力。

[詞形索引](../../../src/shared/morphology-paradigms.ts)先校驗詞包語言、解壓邊界、校驗和、規則和詞條引用。檢索按拼寫變化反查候選原形，再檢查原形所屬的正規化。共享的拼寫變換隻用於查詞，不能直接當成詞素邊界。[構詞規則](../../../src/shared/morphology-word-formation.ts)分別處理詞綴、複合詞中心語和連線成分。[德語與斯拉夫語屈折](../../../src/shared/morphology-inflection.ts)及[匈牙利語與芬蘭語屈折](../../../src/shared/morphology-uralic.ts)保留詞幹變化、零形式和各層特徵。複合詞猜測、類推和競爭讀法標為不確定。[專項測試](../../../tests/morphology-paradigms.test.ts)覆蓋形態層級、地區標籤、手寫輸入、語境、取消、損壞資料和六種理論的往返轉換。

- `node --max-old-space-size=4500 scripts/morphology-paradigms.mjs /path/to/files --check` 按[來源清單](../../../scripts/morphology-paradigms-sources.json)驗證原檔案並逐位元組復建詞包。需要本機 `xz`。普通應用構建直接使用已生成的檔案。
- `node scripts/morphology-paradigms-benchmark.mjs --check` 和加 `--review` 的命令分別執行迴歸集和複核集。每種語言各含 200 個複雜詞和 100 個對照詞，首選至少匹配 170 個，誤拆最多 3 個。自動選語、未分析和不確定項單列。加 `--verbose` 可定位未命中項。
- `--evaluation` 單獨執行未經人工消歧的上游抽樣。它只認可標註中的詞基深度和指定格，可能把其他合法讀法判為不匹配。三組在同一語言核心對標註詞基、中間詞和目標詞無交集。它們與編譯詞表有共同來源，不能據此推算開放詞彙準確率。
- `--index` 逐詞遍歷全部索引，驗證每棵候選的結構、附加關係和拼寫。另用 `--projections` 抽查六種理論和 JSON 回讀。詞典對照、外部切分的入口與限制見[復建說明](../../../public/licenses/paradigm-morphology/README.md)。

## 載入和結果校驗 {#加载和结果校验}

輸入提示與提交共用 `createTreeAnalyzerSession`。預覽時只選演算法，可能查詢本機詞典。執行 `run` 才會呼叫載入函式。載入函式可使用編輯器提供的分析 Worker 和本次載入的取消訊號。每次 `analyze` 都會收到新的訊號，耗時操作應及時響應取消。不要把第一次請求的訊號當作引擎的生命週期。

引擎可實現 `dispose(keep?)`。傳入樹型時，釋放不再需要的資源，保留可複用的分析。無引數時，終止任務並清空快取。跨語言、跨模式執行和退出編輯器時，不共享上一次分析的模型狀態。

所有候選都要透過[樹結構](../../../src/shared/tree-diagram.ts)和[原文校驗](../../../src/shared/tree-validation.ts)。句法分析保留原文次序，允許無空格語言分詞和多詞表達。依存詞序從 1 連續編號，非根節點標註依存關係。投射前的成分樹放在 `basis`，多種讀法在 `readings` 中使用互不重複的名稱。形態樹的根節點用 `morph.form` 或標籤保留完整詞形，候選可附帶 `analysis.reading` 和 `analysis.uncertain`。編輯器統一寫入語言、自動選擇狀態和輸入設定。

括號、縮排、依存記法、顯式構詞步驟和檔案匯入沿用本地路徑。只有使用者按回車提交普通原文且缺少對應的本地分析器時，編輯器才請求助手解析。載入失敗、空結果、校驗失敗或取消都不會觸發助手解析。自動審查是獨立選項。

執行 `npx vitest run tests/tree-analyzers.test.ts tests/tree-language.test.ts`，參照[合成介面卡測試](../../../tests/tree-analyzers.test.ts)覆蓋語言標籤、模式、樹型、詞形、取消和異常，再用[瀏覽器測試](../../../tests/browser/structure-tree.spec.ts)驗證支援的輸入不請求 AI，未支援的輸入只提交一次。新模型還需核對許可、離線資源清單和離線載入。接入測試只驗證呼叫和結果格式，語言學準確性需用相應語言的獨立標註樣本檢驗。

## 英語疑問句與移位 {#英语疑问句与移位}

規則解析器和本地成分模型都在 [tree-parse.ts](../../../src/shared/tree-parse.ts) 中先恢復獨立問句的從句邊界，再根據主語、謂語和介詞的實際位置分配空位。手寫樹和匯入樹跳過這一步。對有明確證據的短問句，[結果檢查](../../../src/shared/tree-question-review.ts)還會核對疑問詞與空位是否屬於同一條鏈。無法可靠恢復的模型輸出交給下一套本地解析器，片段保留複核提示。

以 `Who are you` 為例，`you` 作主語，前置的 `Who` 對應名詞性表語。預設 X′ 樹顯示錶語鏈和系詞的 V → T → C 兩步移位。選擇 GB 時保留 IP 和謂語內的主語位置，最簡方案按配置顯示低位副本。依存樹和 CCG 分別用依存關係和範疇表達分析。遇到 `Who is John?` 這樣的歧義句，候選各自保留可重新投射的底稿。

執行 `npx vitest run tests/tree-wh-questions.test.ts tests/tree-parser.test.ts` 可重放 [30 句雙模型原始輸出](../../../tests/fixtures/tree-wh-questions.ts)，並檢查原文、空位型別、分段箭頭、理論轉換和本地回退。模型輸出只用作介面卡的輸入。新增用例時應明確寫出預期語法關係，不能僅按下標數量判斷。

## 助手生成的樹 {#助手生成的树}

[解析目標](../../../src/app/structure/context.ts)區分畫布上的樹與下一次提交的樹型。原文框直接提交只傳送當前輸入、有效配置和任務指引。對話中要求新建整樹時也使用待解析的設定，審查和區域性編輯仍以畫布上的樹為準。成分樹、X′ 和裸短語結構按當前樹型選擇對應的理論。簡化樹、特徵樹、依存樹和 CCG 使用[各自的記法](../../../src/shared/tree-instructions.ts)，不繼承其他樹型的短語結構預設。

缺少本地分析器時，若原文和語言未變，且生成的樹沒有經過節點編輯，切換成分樹、X′ 或裸短語結構會先嚐試在本地轉換。透過目標理論、詞序和圖結構校驗後才更新畫布，支援撤銷。單獨切換理論後仍可繼續轉換。遇到區域性理論或缺少可恢復的成分資訊時，保留原樹，等待使用者明確提交。切換本身不傳送請求。

原文框和助手對話新建句法樹時，助手可以重複使用中心語標籤，但每個節點都要有獨立編號。編輯器會統一轉換整棵新樹的編號和引用。遇到重號、缺失引用、多父節點或孤立節點時，要求助手返回修正後的完整結果。編輯已有樹仍嚴格使用原節點編號。

[投射前處理](../../../src/shared/syntax-source.ts)只在能確定唯一中心語時補齊簡寫。切出含動詞短語內部主語的理論時，只移除可確認的同分句單一主語痕跡或副本，保留獨立的賓語移位、提升和多步移位。

[結構校驗](../../../src/shared/tree-conformance.ts)由生成、審查建議、修正和編輯共用。特徵樹和 CCG 按詞項核對原文，保留類別標記。簡化樹允許省略獨立標點。依存樹要求連續的詞序和單根關係。形態樹按所選框架核對詞形、結構和構詞資訊。

[新建整樹](../../../src/shared/tree-generation.ts)時可依據已有成分和詞類補齊投射。[修改現有樹](../../../src/shared/tree-agent.ts)時，以編輯前的樹型和理論為準，在副本上執行完整操作組，核對每個節點繼承的區域性理論及整樹的詞序、支配關係和移位鏈。審查只為可獨立應用的建議提供操作，批次接受和對話接受都要再次核對最終結果。明確要求理論轉換時，轉換及附帶修改須共同滿足目標理論。普通修正不能借機切換分析。

無法確定的修改沿用一次修正機會。手寫和匯入仍允許保留待完善的結構。請結合[多語種生成測試](../../../tests/tree-generation.test.ts)和[助手編輯測試](../../../tests/tree-assistant-theory.test.ts)檢查可轉換的中間結構、獨立建議、組合衝突、子樹邊界和各服務商的請求約定。合成回覆只能檢驗請求與處理流程，不能衡量具體模型的語言分析準確率。

## 英語成分樹的本地引擎 {#英语成分树的本地引擎}

[解析順序和資源規劃](../../../src/data/treeEngines.ts)按樹型區分手動偏好和自動選擇。未儲存偏好時，英語成分樹依次檢查 AJ-BERT、Stanza、Charniak，使用首個已安裝且依賴完整的模型，否則使用內建規則。AJ-BERT 僅支援英語成分樹，需要 UDPipe 標註詞性。提交原句後由 [AJ Worker](../../../public/tree-parser/aj-bert-v1.js)分詞，返回括號樹。[原文投影](../../../src/shared/tree.ts)繼續校驗詞序、還原表面標點、生成讀法和語跡。

手動選擇任何演算法都會寫入當前檔案和樹型的本機偏好，包括標準模式。重新啟用自動選擇會清除該偏好。舊版本沒有單獨記錄手動選擇標準模式的操作，因此缺少偏好的舊檔案也採用自動選擇。安裝與移除只改變可用資源，保留手動偏好和當前樹。

每次請求核對兩個資源組的版本和完成標記。Worker 從已安裝的快取按片讀取，校驗後直接展開到 WASM 記憶體，啟動時自測 SIMD 點積和注意力。執行時不會下載缺片。單次模型推理沿用 12 秒期限，AJ 空閒 60 秒後釋放。故障時優先回退至已安裝的 Charniak，再走本地規則。只有特定句子被拒絕時，下一句仍可用 AJ。啟動或記憶體錯誤會暫停重試，校驗失敗需顯式修復相應資源。

要在當前檔案停用 AJ-BERT，手選 **Stanza · 標準** 即可。恢復自動選擇後，編輯器仍會優先考慮可用的 AJ-BERT。[演算法偏好](../../../src/data/treeEnginePreference.ts)按檔案和樹型存放在本機，和可同步的理論預設分開。安裝、移除和切換時可用[瀏覽器測試](../../../tests/browser/tree-engine-choice.spec.ts)核對未提交文字、節點編輯、撤銷和跨標籤頁的偏好變化。

若包版本不相容，停止分發該版本並一同恢復匹配的指令碼和清單。保留可用的舊快取及共享依賴。詳見[復建說明](../../../scripts/tree-neural/aj-bert/README.md)、[排程測試](../../../tests/tree-aj-bert.test.ts)及[離線安裝和回滾測試](../../../tests/browser/tree-aj-bert.spec.ts)。

## 英語依存分析 {#英语依存分析}

[排程器](../../../src/data/treeParser.ts)按樹型檢查本機資源。增強依存包 `tree-dependency` 和成分包 `tree-stanza` 分別安裝，都依賴 `tree-parser`。增強依存 [Worker](../../../public/tree-parser/dependency-v1.js) 先回傳 UDPipe 結果，再用同一詞序和原形執行 Stanza。增強結果、回退結果各自透過原文、單根、連通和無環檢查。取消時終止正在執行的任務，避免啟動下一個模型。

同一句話在樹型間切換時，編輯器可複用已透過校驗的模型輸出，每次重新生成節點。載入另一個模型前釋放當前模型。離開分析器時清空這份臨時結果。請用[排程測試](../../../tests/tree-enhanced-dependency.test.ts)和[離線瀏覽器測試](../../../tests/browser/tree-enhanced-dependency.spec.ts)驗證安裝、缺包、切換和取消。模型輸入、權重校驗和打包方式見[構建說明](../../../scripts/tree-neural/README.md)。

## 印尼語和馬來語 {#印尼语和马来语}

兩個形態入口按需載入一個[共享詞包](../../../content/morphology-malindo.json)。每條路徑標明適用語種和來源，分語種保留詞類與拼寫。手選始終優先。無語境時先保留原十語詞典的選擇，新語種同形時沿用相容的檢測結果，缺乏線索時按固定順序選擇。只有原詞出現在語境中且已提示印尼語或馬來語時才使用[兩語線索](../../../src/shared/morphology-malindo-context.ts)。詞界和詞形由[拼寫規則](../../../src/shared/morphology-malindo-forms.ts)複核，句法識別不使用這套規則。

- [編譯器與許可說明](../../../public/licenses/malindo-morphology/README.md)列明原表範圍及復建命令。`node scripts/morphology-malindo.mjs /path/to/files --check` 校驗[來原始檔](../../../scripts/morphology-malindo-sources.json)並逐位元組比較詞包。普通構建只讀取詞包。
- `node scripts/morphology-malindo-benchmark.mjs --check --verbose` 執行[固定樣本](../../../tests/fixtures/morphology-malindo.txt)。每語 200 個複雜詞中首選至少 170、前六候選至少 190，100 個對照詞的首選誤拆至多 3 個。兩語共享部分題目，手選、自動語言標籤、自動結構命中分別計數。
- 同一指令碼加 `--index` 檢查兩種約定的所有詞形、候選、連結和表層還原，抽查六種投射及 JSON 回讀。加 `--projections` 會對全部詞形在兩種約定下分別檢查六種投射。傳本地原表目錄可對照 UniMorph 印尼語及 MALINDO 已檢查記錄。詞表部分同源，這些對照只反映覆蓋和指定欄位的一致性。

## 土耳其文 {#土耳其语}

- [詞包](../../../content/morphology-tr.json)使用兩個帶詞類的詞典。僅把副詞表中明確標作整詞的讀法加入索引，同形的名詞、形容詞和可驗證的派生保留為獨立候選。[來源清單](../../../scripts/morphology-tr-sources.json)固定提交、檔名和 SHA-256。[許可與編譯說明](../../../public/licenses/turkish-morphology/README.md)列出上游及保留的原始宣告。用 Node 24 執行 `node scripts/morphology-tr.mjs /path/to/files --check` 可離線逐位元組複核詞包。
- [索引](../../../src/shared/morphology-tr-index.ts)按詞幹和可能的變體檢索。[拼寫規則](../../../src/shared/morphology-tr-forms.ts)在土耳其語內部處理大小寫、和諧、軟化、母音脫落和子音重疊。每條路徑都需正向還原輸入。[派生](../../../src/shared/morphology-tr-derive.ts)最多四層，其他規則各有次數限制，總路徑最多十二步。候選會保留所有中間詞基、本層詞綴、表層和附加方向。
- [名詞](../../../src/shared/morphology-tr-nominal.ts)按複數、領屬、格展開，支援一次關係字尾 `-ki` 後重開名詞屈折。[動詞](../../../src/shared/morphology-tr-finite.ts)區分語態、否定、能願、時體和人稱。`gelemeyebilirsiniz` 的 `gel + eme + yebil + ir + siniz` 分開記錄不能和可能。標準形式把未顯現的第三人稱單數記在詞形上，顯式零詞素另加 `∅` 節點。組合形式和同形詞可能有多個解釋，按詞類與句中區域性線索排序。
- 手選及地區標籤優先。自動模式讓原十二語先匹配，再用土耳其語拼寫線索篩選。ASCII 詞若同時屬於原印尼語、馬來語單純詞表，沿用原有選擇。句法入口不載入土耳其語詞典。
- `node scripts/morphology-tr-benchmark.mjs --check --all --verbose` 先核對[凍結的 300 詞](../../../tests/fixtures/morphology-tr.txt)及兩種約定下的六種投射。複雜詞的每層詞類、詞基、詞綴順序和指定特徵須一致。首選目標為 170/200，前六候選為 190/200，100 個對照詞至多誤拆 3 個。`--all` 增加全詞表及合成屈折檢查，`--projections` 對每棵候選樹都做六種投射及 JSON 往返。合成檢查驗證結構、拼寫和連結，語言質量另行評估。

### 可選外部對照 {#可选外部对照}

將 [UniMorph tur](https://github.com/unimorph/tur/tree/6c179ace7d2f3d7f3484020e5304c1544d07bb6b) 的 `tur` 和 [UD Turkish BOUN](https://github.com/UniversalDependencies/UD_Turkish-BOUN/tree/09521f40c90904df85524b8e0b43afba6e4c7823) 的開發、測試兩個 `.conllu` 檔案放在獨立目錄。[對照指令碼](../../../scripts/morphology-tr-reference.mjs)校驗原件雜湊，保留完整分母和剔除項，按詞類統計。詞元可命中樹中的同詞類中間詞基。UniMorph 另核對能對映的格、數、領屬、人稱、時體、語氣及極性。UD 只比較有適配詞類的單詞詞次。連字元、專名撇號及非法標點均保留在比較分母裡。

本機已備 [Zemberek](https://github.com/ahmetaa/zemberek-nlp) 及依賴時，可附加[切分邊界對照](../../../scripts/CheckTurkish.java)。以下命令在專案根目錄執行，`refs` 指向上述三個原件的目錄，`jars` 指向本地 Java 依賴目錄。臨時目錄儲存純評測資料。普通構建和瀏覽器都不需要 Java、語料或外部服務。

```sh
work=$(mktemp -d)
node scripts/morphology-tr-reference.mjs "$refs" --words > "$work/words.txt"
javac -proc:none -encoding UTF-8 -cp "$jars/*" -d "$work" scripts/CheckTurkish.java
java -Xmx1100m -cp "$jars/*:$work" CheckTurkish < "$work/words.txt" > "$work/reference.tsv"
node scripts/morphology-tr-reference.mjs "$refs" "$work/reference.tsv"
```

詞素邊界對照按實際表層的累計位置統計，忽略專名撇號和空標記。任一參照讀法的全部位置吻合即算邊界一致。該指標不衡量派生方向、所有特徵或特定語境下的釋義。

## 其餘十三種形態詞典 {#其余十三种形态词典}

固定選單的 26 種語言均可在本機分析單個詞項。英語仍是唯一提供本機句法分析的語言。手選及地區標籤優先。[形態選語](../../../src/shared/morphology-routes.ts)先按文字和區域性語境篩選。拉丁字母裸詞沿用前十三種詞典的選擇，再嘗試他加祿語、斯瓦希里語和越南語。語境須包含目標詞且有本機詞條或構詞依據。純漢字同形詞可藉助實際包含該詞的假名語境區分。自動模式不保證區分所有同形詞。

| 語言與入口 | 支援範圍和邊界 |
| --- | --- |
| [他加祿語](../../../src/shared/morphology-tl.ts) | 中綴、前字尾、環綴、部分重疊和體。`lumiliban` 先複製 `li`，再在 `l\|iliban` 處插入 `um`。|
| [史瓦希里文](../../../src/shared/morphology-sw.ts) | 名詞類別、數和處所字尾。動詞區分主語、時體、賓語、否定及詞幹擴充套件。`amefua` 的兩層字首各自附著。 |
| [中文](../../../src/shared/morphology-zh.ts) | 字位分佈、完整詞和構詞成分共同限制複合、派生和重疊。`对接点` 先成“對接”。並列、動賓、偏正分別標註，證據不足時保留整詞。簡繁按實際字形檢索。 |
| [日語](../../../src/shared/morphology-ja.ts) | 五段、一段及部分不規則詞、形容詞、使役和被動、可能、否定、敬體和多層助動詞。`読んでいました` 保留 `読む` 及連用形變化。 |
| [韓語](../../../src/shared/morphology-ko.ts) | 謂詞變體、縮合、敬語、過去時、句末詞尾和名詞助詞。末尾子音在原位置復原，標註保留可讀的詞典形。 |
| [印地語](../../../src/shared/morphology-hi.ts)、[烏都文](../../../src/shared/morphology-ur.ts) | 共用[性數、格和一致規則](../../../src/shared/morphology-hindustani.ts)，各自檢索詞形。斜格單數和直接格複數可同形，後置詞只參與排序。烏爾都語不自動轉寫印地語詞形。 |
| [坦米爾文](../../../src/shared/morphology-ta.ts) | 數、格、有限動詞的時態和人稱。`மரங்களில்` 的詞幹、複數和處所格分別保留底層形式及表面母音符號。詞典僅有原形的部分 `-am` 名詞可按[規則變格](https://ccat.sas.upenn.edu/plc/tamilweb/book/chapter2/node3.html)，推導結果標為不確定。已有變格表優先，不給僅收錄單數表的名詞補複數。 |
| [波斯文](../../../src/shared/morphology-fa.ts) | 半空格、複數、領屬、比較級、否定、現在與過去詞幹、連寫完成式。只接受有依據的半空格位置。|
| [阿拉伯語](../../../src/shared/morphology-ar.ts) | 現代標準語的前後附著成分、詞根模板、性數人稱和部分格。三張相容表約束詞幹及附著組合。已有附標參與篩選，無附標時優先保留有區別的詞元和語態。 |
| [希伯來文](../../../src/shared/morphology-he.ts) | 冠詞、介詞、並列連詞、性數、動詞變位和有依據的詞型。與阿拉伯語共用[附標比對](../../../src/shared/morphology-pointed.ts)，母音點保留在原文中。 |
| [越南文](../../../src/shared/morphology-vi.ts)、[泰文](../../../src/shared/morphology-th.ts) | 共用[有詞項依據的複合和重疊](../../../src/shared/morphology-compounds.ts)。保留越南語聲調及詞內空格、泰語 `ๆ` 的複製範圍。不把任意短語或整句切分成樹。 |

[新詞典索引](../../../src/shared/morphology-dictionary.ts)把詞元、詞類與其他構詞證據分開，首次使用時解壓並校驗。兩張表都按完整行的 UTF-16 順序排列。查詢時用欄位分隔符確定完整詞和記錄類別的邊界，二分定位後只拆開命中的行。無須為每個詞再常駐一個對映項。普通詞最多 200 個 UTF-16 碼元，各語言按證據範圍限制候選長度。`analysis.original` 儲存修剪首尾後的輸入，檢索鍵可以規範化。普通詞的根形式還須與原文經 NFC 規範化後相同。中綴和複製、模板與詞根透過 `links` 記錄位置或作用範圍。顯式零詞素只在相應正規化有證據時增加。只能確認拼寫時允許返回不確定的單節點樹。JSON 保留構詞特徵和關係，括號文字用於交換類別和末端標記。

中文區分詞典的轉寫維護標記和音譯來源。音義兼顧的詞先保留整詞。若它還有更長的派生詞項、兩個成分各有名詞證據且右側可作能產的中心語，再提供標記為不確定的複合候選。純音譯詞沿用整詞保護。

新語言的長特徵列表僅在[畫布和列印檢視](../../../src/shared/morphology-view.ts)裡按詞項換行。印地語、泰米爾語的獨立母音附標可用虛線圓圈顯示位置，原始形態資料保留附標本身。PDF 和 XeLaTeX 將波斯語半空格、阿拉伯語和希伯來語詞根的分隔點放在同一個從右至左的片段中。列印 TeX 檔案需要相應的 TeX Live 字型，包括 Amiri、Shobhika、FreeSerif 和東亞文字所需字型。網站不需要安裝 TeX。

### 離線編譯與迴歸 {#离线编译与回归}

按[檔案清單](../../../scripts/morphology-dictionaries-sources.json)準備原件。Kaikki 詞條保留 gzip 原件，JMdict 先校驗壓縮包，再解出 `jmdict-eng.json`。另需 CAMeL Morph 的現代標準阿拉伯語資料庫。版本、署名、許可及改編說明見[詞典說明](../../../public/licenses/multilingual-morphology/README.md)。[編譯指令碼](../../../scripts/morphology-dictionaries.mjs)逐份核對 SHA-256。應用構建、查詢和通常的測試不需這些原件。

```sh
node scripts/morphology-dictionaries.mjs /path/to/sources --check
node scripts/morphology-dictionaries-benchmark.mjs --check --session --context --index
node scripts/morphology-dictionaries-benchmark.mjs ja ko --check --projections
```

去掉 `--check` 可從已校驗的原件重新生成詞包。編譯和驗收都能在引數末尾指定語言程式碼。每語 [300 項固定測試](../../../tests/fixtures/morphology-hashes.json)含 200 個複雜詞和 100 個對照詞。[驗收指令碼](../../../scripts/morphology-dictionaries-benchmark.mjs)檢查形態層級、詞基、指定特徵、關係目標、拼寫及候選順序。手選首選至少 170 題正確，前六至少 190 題正確，對照詞首選誤拆不超過 3 題。`--session` 核對手選、地區標籤、自動與同步入口。`--context` 使用固定語言提示句，不能代表真實語境識別率。`--index` 遍歷索引並抽檢六種形態理論，`--projections` 對每棵候選都檢查轉換和迴轉。普通單元迴歸另見[詞典測試](../../../tests/morphology-dictionaries.test.ts)。

外部對照是可選的本機檢查。按[對照檔案清單](../../../scripts/morphology-dictionaries-reference.json)提供 UD、WIST 和 UniMorph 原件，遵守各原件的使用限制。斯瓦希里語 OPUSGV 採用開發分支中的測試檔案。以下指令碼只輸出彙總數值，詞包編譯和應用不讀取這些原件。

```sh
node scripts/morphology-dictionaries-reference.mjs /path/to/ud-and-wist /path/to/unimorph
```

[對照指令碼](../../../scripts/morphology-dictionaries-reference.mjs)剔除驗收題同形詞和列明的開發示例。詞典形相同的輸入不計入變形詞元匹配。庫間對詞界、附標和詞元的定義不同，韓語的多詞素欄位僅在詞幹和結尾可分離時換算。WIST 只檢查首層切分兩側與詞內依存的相容性。阿拉伯語在獨立審查例項中數出被候選上限截去的讀法，同時要求前六項和正式實現一致。上述指標不等同於整樹準確率。
