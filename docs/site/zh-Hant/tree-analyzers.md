---
title: "本機句法與形態分析器的整合"
description: "開發人員可依語言和樹型註冊分析器，檢查資源載入與輸出結構，並驗證離線或結果無效時的替代行為。"
---

[英語分析器](../../../src/data/treeAnalyzers/english.ts)支援句法和形態分析。[法語](../../../src/data/treeAnalyzers/french.ts)、[義大利語、西班牙語和葡萄牙語](../../../src/data/treeAnalyzers/romance.ts)、[德語、俄語、波蘭語、匈牙利語和芬蘭語](../../../src/data/treeAnalyzers/paradigms.ts)、[印尼語和馬來語](../../../src/data/treeAnalyzers/malindo.ts)、[土耳其語](../../../src/data/treeAnalyzers/turkish.ts)及[其餘十三種語言](../../../src/data/treeAnalyzers/dictionaries.ts)的分析器只處理詞形。在同一目錄實作 [`TreeAnalyzers`](../../../src/data/treeAnalyzers.ts)，再將語言加入[登錄表](../../../src/data/treeSession.ts)的 `analyzers`，編輯器就會在手動選取語言的選單中列出該語言。[自動辨識](../../../src/shared/tree-language.ts)獨立於介面語言和本機演算法。登錄地區變體不會讓辨識器自動推斷地區。

## 註冊和選擇 {#注册和选择}

[分析語言選單](../../../src/app/structure/TheoryPanel.tsx)中的 26 種語言都支援本機形態分析。英語分析器還支援[七種句法樹型](../../../src/shared/tree-diagram.ts)。分析語言選單、自動辨識結果、介面語言和 IPA 發音表各有不同的用途，無法從介面語言數量推斷詞典涵蓋的範圍。新增分析器時，請一併核對[使用者指南](../../../docs/structure-tree.md#分析单词)、各語言的 README、頁面摘要和[關於頁面的範圍檢查](../../../tests/aboutCredits.test.ts)。

系統分別比對句法樹型和形態分析的支援範圍。假設註冊了 `zh-Hant-TW`，依序查詢 `zh-Hant-TW`、`zh-Hant`、`zh`，不區分標籤的大小寫。如果地區專用的分析器只支援形態分析，句法分析仍可用上一層的分析器。若上一層只支援依存樹，其他樹型會繼續往上查詢。傳入演算法並儲存在樹中的語言標籤，始終是這次選定或辨識出的完整標籤。

以下範例中的分析模組路徑與函式名稱僅供示意，請替換為實際的路徑和匯出名稱。若只支援一種模式，可省略另一種模式及其限制。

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
| `syntax` | 按需建立引擎。其 `analyze` 接收 `SyntaxInput`，包含 `source`、`language`、`form` 和 `signal`，傳回 `ProjectedTree`。 |
| `forms` | 限制支援的句法樹型。省略時允許所有樹型。 |
| `morphology` | 按需建立引擎。其 `analyze` 接收 `WordInput`，包含原詞、語言、`convention`、選填的 `pos` 和 `context` 以及 `signal`，傳回非空的 `TreeDiagram[]`，首項為優先讀法。 |
| `conventions` | 限制支援的形態分析約定。省略時允許所有約定。 |
| `written` | 可選的本機詞素切分與構詞步驟處理。只接受符合輸入邊界的完整分析。找不到相符的分析時保留使用者標出的邊界。 |
| `recognizesWord` | 可選用的本機詞典查詢。手動指定語言時會略過其他詞典。自動模式會參考已辨識的語境和本機詞條來區分同形詞。 |
| `defaultForWords` | 布林值，用來標記單詞分析的預設詞典，目前為英語。明確命中時優先採用英語。若只根據假設的前綴推斷出讀法，`recognizesWord` 會傳回 `inferred`，此時法語詞典中明確相符的詞條優先。 |

## 公共形態引擎 {#公共形态引擎}

新增詞典時可參照[法語詞典的串接方式](../../../src/data/treeAnalyzers/french.ts)，把字元範圍和動態匯入函式交給 [`localWords`](../../../src/data/treeAnalyzers/words.ts)。它為同一語言提供三個入口，分別處理一般單詞、使用者標出的詞素邊界或構詞步驟，以及本機詞條查詢。載入失敗時，編輯器會保留原本的樹和輸入內容，並提示使用者重新連線載入。括號樹一律由共用輸入模組直接讀取。

[形態引擎](../../../src/shared/morphology-engine.ts)定義 `WordRules`、詞類、構詞關係和候選樹。每種語言提供上一層詞形的查詢、可接受的拼寫變化、顯式切分的還原方式和候選排序。反查時會檢查每條路徑以避免循環，保留能抵達同一詞基的不同附加次序。從詞基正向重建時，`form` 是分析形式，`surface` 是這一層的表層形式，`links` 指向本層詞基。每次最多傳回六個互相獨立的候選。

[通用輸入處理](../../../src/shared/morphology-input.ts)保留括號、詞素邊界和使用者提供的構詞步驟。瀏覽器按需載入[英語規則](../../../src/shared/morphology-en.ts)、[法語規則](../../../src/shared/morphology-fr.ts)、[意、西、葡語規則](../../../src/shared/morphology-romance.ts)、[德、俄、波、匈、芬語規則](../../../src/shared/morphology-paradigm-analyzer.ts)、[印尼語、馬來語規則](../../../src/shared/morphology-malindo.ts)、[土耳其語規則](../../../src/shared/morphology-tr.ts)或[其他語言的獨立詞典](../../../src/data/treeAnalyzers/dictionaries.ts)。命令列驗證可用[同步呼叫介面](../../../src/shared/morphology.ts)。法語索引按共享詞形變化模式編譯，僅在詞基所屬的模式中套用逆向規則。應用程式會預先快取分塊和授權檔案，分析時無須連線下載原始資料。

義大利語、西班牙語和葡萄牙語各有獨立索引，共用[詞形還原](../../../src/shared/morphology-romance-lexicon.ts)和候選生成邏輯。編譯器為每個詞基記錄可逆的拼寫變化和特徵，反查時只套用該詞基允許的規則。手動選取語言只會載入對應模組。自動模式先用詞典核實語境線索。孤立單詞先查英語，再查法語。若英語只有推測的讀法，法語詞典的結果可取代它。兩者都沒有結果時，依[字元三元組](../../../src/shared/morphology-profiles.ts)排列這三種語言的查詞順序。候選仍須有詞條或構詞依據。多種語言都成立時可手動指定。載入失敗會保留輸入和原樹。

- [英語](../../../public/licenses/english-morphology/README.md)、[法語](../../../public/licenses/french-morphology/README.md)、[義大利語、西班牙語和葡萄牙語](../../../public/licenses/romance-morphology/README.md)及[德語、俄語、波蘭語、匈牙利語和芬蘭語](../../../public/licenses/paradigm-morphology/README.md)的詞典說明列出授權條款、固定的資料來源和驗證方法。
- 執行 `node scripts/morphology-romance.mjs /path/to/files --check`，依[來源清單](../../../scripts/morphology-romance-sources.json)重建三個獨立索引和語言辨識用的字元三元組表，與現有檔案逐位元組比對。編譯時不讀取迴歸測試樣本或公開的開發集和測試集。
- `node scripts/morphology-romance-benchmark.mjs --check` 對每種語言執行第一組 300 詞的迴歸測試。加上 `--evaluation` 執行第二組，同時檢查兩組標註的詞基、中間形式和目標詞是否重疊。每組手動指定語言後，200 個複雜詞中至少 170 個的首選分析須正確，100 個對照詞中最多允許誤拆 3 個。在這 200 個複雜詞中，`auto` 統計自動選對語言的詞數，`autoMiss` 統計手動指定語言時首選分析正確、自動辨識卻選錯語言的詞數。兩組測試僅供開發驗證，結果不能代表任意文字的準確率。加上 `--index` 則改為逐詞檢查表層形式的還原、附著關係和候選名稱。另見[動詞變位、手動輸入、歧義與六種理論的測試](../../../tests/morphology-romance.test.ts)。
- `node scripts/morphology-french-benchmark.mjs --check` 執行第一組 300 詞的迴歸測試，加上 `--evaluation` 則執行第二組。指令碼會核對兩組標註的詞基和目標詞沒有重疊。加上 `--verbose` 可檢視不符的項目。每組手動指定法語後，檢查詞基、派生順序、詞綴、詞類、指定的屈折特徵和歧義候選。200 個複雜詞中至少 170 個的首選分析須正確，100 個對照詞中最多允許誤拆 3 個。自動辨識為法語的詞數另行列出。這兩組測試僅供開發驗證，不能用來預測任意法語詞的分析準確率。
- 分別執行 `node scripts/morphology-benchmark.mjs --index` 和 `node scripts/morphology-french-benchmark.mjs --index`，逐一檢查已編譯索引中的節點與附著關係。外部斷詞評測另行執行，其結果無法判定派生層級。
- 新增語言時，請在[分析器註冊測試](../../../tests/tree-analyzers.test.ts)和[形態分析迴歸測試](../../../tests/morphology-french.test.ts)中涵蓋手動與自動選擇語言、地區標籤、歧義、缺少資源包、切換和取消。分析失敗時保留原始輸入，不得轉交遠端服務重試。

### 德語、俄語、波蘭語、匈牙利語和芬蘭語 {#德语俄语波兰语匈牙利语和芬兰语}

手動選取語言時，[分析器](../../../src/data/treeAnalyzers/paradigms.ts)只載入指定詞包。孤立單詞在英語、法語、義大利語、西班牙語和葡萄牙語中均未匹配時，依文字系統和[字元三元組](../../../src/shared/morphology-paradigm-profiles.ts)篩選本組詞典。俄語可嘗試將 `е` 還原為 `ё`。鄰近主詞等語境線索須經詞典核實才能改變選語結果。辨識表只負責篩選和排序，無法單獨產生讀法。這五種語言僅支援形態分析。

[詞形索引](../../../src/shared/morphology-paradigms.ts)先檢查詞包語言、解壓縮範圍、校驗碼、規則和詞條參照。檢索時先按拼寫變化反查可能的原形，再確認原形所屬的屈折範式。共用的拼寫轉換只用於查詞，不能直接當作詞素邊界。[構詞規則](../../../src/shared/morphology-word-formation.ts)分別處理詞綴、複合詞的中心語和連接成分。[德語與斯拉夫語的屈折規則](../../../src/shared/morphology-inflection.ts)及[匈牙利語與芬蘭語的屈折規則](../../../src/shared/morphology-uralic.ts)保留詞幹變化、零形式和各層特徵。推測的複合詞、類推形式和有多種可能的解讀會標為不確定。[專項測試](../../../tests/morphology-paradigms.test.ts)涵蓋形態層級、地區標籤、手動輸入、語境、取消、資料損壞和六種理論的來回轉換。

- `node --max-old-space-size=4500 scripts/morphology-paradigms.mjs /path/to/files --check` 按[來源清單](../../../scripts/morphology-paradigms-sources.json)驗證原檔案並重建詞包並逐位元組比對。需要本機 `xz`。一般建置會直接使用已產生的檔案。
- `node scripts/morphology-paradigms-benchmark.mjs --check` 和加 `--review` 的命令分別執行迴歸集和複核集。每種語言各含 200 個複雜詞和 100 個對照詞，首選至少匹配 170 個，誤拆最多 3 個。自動選語、未分析和不確定項單列。加 `--verbose` 可定位未命中項。
- `--evaluation` 單獨執行未經人工消歧的上游抽樣。這項評測只接受標註中的詞基深度和指定的格，可能把其他合理的讀法判為不符。執行評測集時，指令碼會檢查它與迴歸集是否重疊。執行複核集時，再檢查它與另外兩組是否重疊。比對範圍是同一語言內標註的詞基、中間詞和目標詞。三組資料與編譯詞表有共同來源，無法據此推算開放詞彙的準確率。
- 單獨指定 `--index` 會逐詞檢查所有索引，驗證每棵候選樹的結構、附加關係和拼寫。指定 `--projections` 則改為抽查六種理論的投射和 JSON 來回轉換，兩個選項並用時也只會抽查。如何與詞典或外部切分資料比對及其限制，請見[重建說明](../../../public/licenses/paradigm-morphology/README.md)。

## 載入和結果驗證 {#加载和结果校验}

編輯器的輸入提示與提交共用 `createTreeSession`。`createTreeAnalyzerSession` 封裝這個入口，可在選擇句法分析器前同步判定語言。預覽時只選擇演算法，可能查詢本機詞典。執行 `run` 才會呼叫引擎載入函式。載入函式可使用編輯器提供的分析 Worker 和本次載入的取消訊號。每次呼叫 `analyze` 都會收到新的訊號，耗時操作應及時回應取消要求。不要以第一次請求的訊號決定引擎的生命週期。

引擎可實作 `dispose(keep?)`。傳入樹型時，釋放不再需要的資源，保留可重複使用的分析。未傳入參數時，終止任務並清空快取。跨語言、跨模式執行和離開編輯器時，不共享上一次分析的模型狀態。

所有候選都要通過[樹結構檢查](../../../src/shared/tree-diagram.ts)和[原文比對](../../../src/shared/tree-validation.ts)。句法分析保留原文次序，允許無空格語言分詞和多詞表達。依存樹中的詞依序從 1 連續編號，非根節點標註依存關係。投射前的成分樹放在 `basis`，多種讀法在 `readings` 中使用互不重複的名稱。形態樹的根節點用 `morph.form` 或標籤保留完整詞形，候選可附帶 `analysis.reading` 和 `analysis.uncertain`。編輯器統一寫入語言、自動選擇狀態和輸入設定。

括號、縮排、依存記法、明列的構詞步驟和匯入的檔案都在本機處理。只有使用者按 Enter 送出一般原文且本機缺少對應分析器時，編輯器才會請助理解析。載入失敗、結果為空、驗證失敗或取消都不會觸發助理解析。自動審查是獨立選項。

執行 `npx vitest run tests/tree-analyzers.test.ts tests/tree-language.test.ts`，參照[模擬分析器的串接測試](../../../tests/tree-analyzers.test.ts)涵蓋語言標籤、模式、樹型、詞形、取消和異常，再用[瀏覽器測試](../../../tests/browser/structure-tree.spec.ts)驗證支援的輸入不請求 AI，未支援的輸入只提交一次。新模型還需核對授權條款、離線資源清單和離線載入。整合測試只驗證呼叫和結果格式，語言學準確性需用相應語言的獨立標註樣本檢驗。

## 英語疑問句與移位 {#英语疑问句与移位}

規則解析器和本機成分模型都在 [tree-parse.ts](../../../src/shared/tree-parse.ts) 中先恢復獨立問句的從句邊界，再根據主語、謂語和介詞的實際位置分配空位。手動輸入的樹和匯入樹跳過這一步。對有明確證據的短問句，[結果檢查](../../../src/shared/tree-question-review.ts)還會核對疑問詞與空位是否屬於同一條鏈。無法可靠恢復的模型輸出交給下一套本機解析器，片段保留複核提示。

以 `Who are you` 為例，`you` 作主語，前置的 `Who` 對應名詞性表語。預設 X′ 樹顯示表語鏈和系詞的 V → T → C 兩步移位。選擇 GB 時保留 IP 和謂語內的主語位置，最簡方案依設定顯示低位副本。依存樹和 CCG 分別用依存關係和範疇表達分析。遇到 `Who is John?` 這樣的歧義句，候選各自保留可重新投射的底稿。

執行 `npx vitest run tests/tree-wh-questions.test.ts tests/tree-parser.test.ts` 可重現 [Stanza 和 Charniak 對 30 個句子的原始輸出](../../../tests/fixtures/tree-wh-questions.ts)，並檢查原文、空位類型、各步移位的起點和終點、理論轉換和本機備援機制。測試只將模型輸出當作分析器轉換模組的輸入。新增測試案例時應明確寫出預期語法關係，不能僅按下標數量判斷。

## 助理產生的樹 {#助手生成的树}

[解析目標](../../../src/app/structure/context.ts)區分畫布上的樹與下一次提交的樹型。原文框直接提交只傳送目前的輸入、有效設定和任務指引。對話中要求新建整樹時也使用待解析的設定，審查和局部編輯仍以畫布上的樹為準。成分樹、X′ 和裸短語結構依目前的樹型選擇對應的理論。簡化樹、特徵樹、依存樹和 CCG 使用[各自的記法](../../../src/shared/tree-instructions.ts)，不繼承其他樹型的短語結構預設。

缺少本機分析器時，若原文和語言未變，且產生的樹沒有經過節點編輯，切換成分樹、X′ 或裸短語結構會先嘗試在本機轉換。通過目標理論、詞序和圖結構的驗證後才更新畫布，可復原。單獨切換理論後仍可繼續轉換。遇到節點的局部理論設定或缺少可恢復的成分資訊時，保留原樹，等待使用者明確提交。切換本身不傳送請求。

從原文輸入框或助理對話建立句法樹時，助理可以重複使用中心語標籤，但每個節點都要有獨立編號。編輯器會統一轉換整棵新樹的編號和參照。若有編號重複、找不到參照目標、節點有多個父節點或節點孤立等情形，編輯器會要求助理傳回修正後的完整結果。編輯現有的樹時仍須使用原節點編號。

[投射前處理](../../../src/shared/syntax-source.ts)只在能確定唯一中心語時補齊簡寫。從主語位於動詞短語內的理論切換至其他理論時，只移除可確認的同分句單一主語語跡或副本，保留獨立的賓語移位、提升和多步移位。

[結構驗證](../../../src/shared/tree-conformance.ts)由建樹、審查建議、修正和編輯共用。特徵樹和 CCG 按詞項核對原文，保留類別標記。簡化樹允許省略獨立標點。依存樹要求連續的詞序和單根關係。形態樹按所選框架核對詞形、結構和構詞資訊。

[新建整樹](../../../src/shared/tree-generation.ts)時可依據已有成分和詞類補齊投射。[修改現有樹](../../../src/shared/tree-agent.ts)時，以編輯前的樹型和理論為準，在副本上執行完整操作組，核對每個節點繼承的局部理論及整樹的詞序、支配關係和移位鏈。審查只為可獨立應用的建議提供操作，批次接受和對話接受都要再次核對最終結果。明確要求理論轉換時，轉換及附帶修改須共同滿足目標理論。普通修正不能借機切換分析。

無法確認修改是否有效時，可要求助理修正一次。手動輸入和匯入仍允許保留待完善的結構。請結合[多語種生成測試](../../../tests/tree-generation.test.ts)和[助理編輯測試](../../../tests/tree-assistant-theory.test.ts)檢查可轉換的中間結構、獨立建議、組合衝突、子樹邊界和各服務商的請求約定。合成回覆只能檢驗請求與處理流程，不能衡量具體模型的語言分析準確率。

## 英語成分樹的本機引擎 {#英语成分树的本地引擎}

[解析順序和資源規劃](../../../src/data/treeEngines.ts)按樹型區分手動偏好和自動選擇。未儲存偏好時，英語成分樹依次檢查 AJ-BERT、Stanza、Charniak，使用首個已安裝且依賴完整的模型，否則使用內建規則。AJ-BERT 可在支援 WebAssembly SIMD 的手機、平板與電腦上安裝，僅適用於英語成分樹，需要 UDPipe 標註詞性。提交原句後由 [AJ Worker](../../../public/tree-parser/aj-bert-v1.js)分詞，傳回括號樹。[原文投影](../../../src/shared/tree.ts)接著會核對詞序、還原原文標點，並產生讀法和語跡。

手動選取的演算法（含標準模式）會依使用者檔案和樹型儲存在本機。啟用自動選取會清除對應偏好。沒有儲存偏好的檔案預設使用自動選取。安裝或移除資源包不會改動手動偏好和目前的樹。

每次請求都會核對兩個資源群組的版本和安裝完成標記。Worker 從已安裝的快取逐塊讀取資料，驗證後直接解壓縮至 WASM 記憶體，並在啟動時自我測試 SIMD 內積和注意力運算。執行時不會下載缺少的分塊。單次模型推論限時 12 秒，AJ 閒置 60 秒後會釋放資源。首選 AJ-BERT 後，若它暫停執行或結果未通過檢查，這次解析會略過成分分析用的 Stanza，改試可用的 Charniak，必要時使用本機規則。若只有特定句子的結果遭拒，下一句仍可使用 AJ。啟動或記憶體錯誤會暫停重試。資源驗證失敗時，須手動修復相應的資源。

要在目前的本機檔案停用 AJ-BERT，手動選取 **Stanza · 標準** 即可。恢復自動選擇後，編輯器仍會優先考慮可用的 AJ-BERT。[演算法偏好](../../../src/data/treeEnginePreference.ts)按檔案和樹型存放在本機，和可同步的理論預設分開。安裝、移除和切換時可用[瀏覽器測試](../../../tests/browser/tree-engine-choice.spec.ts)核對未提交文字、節點編輯、復原和跨分頁的偏好變化。

若資源包版本不相容，停止分發該版本並一同還原相符的指令碼和清單。保留可用的舊快取及共用的相依資源。詳見[重建說明](../../../scripts/tree-neural/aj-bert/README.md)、[排程測試](../../../tests/tree-aj-bert.test.ts)及[離線安裝和復原測試](../../../tests/browser/tree-aj-bert.spec.ts)。

## 英語依存分析 {#英语依存分析}

[排程器](../../../src/data/treeParser.ts)按樹型檢查本機資源。增強依存包 `tree-dependency` 和成分包 `tree-stanza` 分別安裝，都依賴 `tree-parser`。增強依存 [Worker](../../../public/tree-parser/dependency-v1.js) 先回傳 UDPipe 結果，再用同一詞序和原形執行 Stanza。增強結果、備援結果都須通過原文、單根、連通和無環檢查。取消時終止正在執行的任務，避免啟動下一個模型。

同一句話在樹型間切換時，編輯器可重複使用已通過驗證的模型輸出，每次重新產生節點。載入另一個模型前釋放目前的模型。離開分析器時清空這份臨時結果。請用[排程測試](../../../tests/tree-enhanced-dependency.test.ts)和[離線瀏覽器測試](../../../tests/browser/tree-enhanced-dependency.spec.ts)驗證安裝、缺少資源包、切換和取消。模型輸入、權重驗證和打包方式見[建置說明](../../../scripts/tree-neural/README.md)。

## 印尼語和馬來語 {#印尼语和马来语}

印尼語和馬來語按需載入[共用詞包](../../../content/morphology-malindo.json)，分別保留詞類、拼寫和來源。手動選取優先。沒有語境時，在德語、俄語、波蘭語、匈牙利語和芬蘭語這一組之後查詢。辨識結果指向馬來語時先查馬來語，否則先查印尼語。單純詞須與辨識結果相符。只有語境包含目標詞且已提示其中一種語言時才使用[兩語線索](../../../src/shared/morphology-malindo-context.ts)。[拼寫規則](../../../src/shared/morphology-malindo-forms.ts)核對詞界和詞形，句法辨識不使用這套規則。

- [編譯器與授權說明](../../../public/licenses/malindo-morphology/README.md)列出原始資料表的範圍和重建指令。`node scripts/morphology-malindo.mjs /path/to/files --check` 會驗證[來源檔案](../../../scripts/morphology-malindo-sources.json)並逐位元組比對詞包。一般建置只讀取編譯好的詞包。
- 執行 `node scripts/morphology-malindo-benchmark.mjs --check --verbose`，檢查[固定樣本](../../../tests/fixtures/morphology-malindo.txt)。每種語言的 200 個複雜詞中，至少 170 個的首選須正確，至少 190 個的前六個候選須包含正解。100 個對照詞中，首選最多可誤拆 3 個。兩種語言有部分共用題目。手動指定語言時的正確數、自動辨識的語言正確數和自動分析的結構正確數會分別統計。
- 同一指令碼加 `--index` 檢查兩種約定的所有詞形、候選、連結和表層還原，抽查六種投射及 JSON 回讀。加 `--projections` 會對全部詞形在兩種約定下分別檢查六種投射。指定本機原始資料表的目錄可對照 UniMorph 印尼語及 MALINDO 已檢查的紀錄。詞表部分同源，這些對照只反映涵蓋範圍和指定欄位的一致性。

## 土耳其文 {#土耳其语}

- [詞包](../../../content/morphology-tr.json)使用兩部標有詞類的詞典。副詞表中只有明確標為整詞的讀法才會進入索引。同形的名詞、形容詞和有依據的派生形式分別保留為候選。[來源清單](../../../scripts/morphology-tr-sources.json)固定了提交、檔名和 SHA-256 雜湊值。[授權與編譯說明](../../../public/licenses/turkish-morphology/README.md)列出上游來源及隨附聲明。在專案指定的 Node.js 環境中執行 `node scripts/morphology-tr.mjs /path/to/files --check` 可離線逐位元組核對詞包。
- [索引](../../../src/shared/morphology-tr-index.ts)按詞幹和可能的變體檢索。[拼寫規則](../../../src/shared/morphology-tr-forms.ts)在土耳其語內部處理大小寫、母音和諧、子音軟化、母音脫落和子音重疊。每條路徑都需正向還原輸入。[派生](../../../src/shared/morphology-tr-derive.ts)最多四層，其他規則各有次數限制，總路徑最多十二步。候選會保留所有中間詞基、本層詞綴、表層和附加方向。
- [名詞](../../../src/shared/morphology-tr-nominal.ts)按複數、領屬、格展開，支援一次關係後綴 `-ki` 後重開名詞屈折。[動詞](../../../src/shared/morphology-tr-finite.ts)區分語態、否定、能願、時體和人稱。`gelemeyebilirsiniz` 的 `gel + eme + yebil + ir + siniz` 分別標示「無法」和「可能」。標準形式把未顯現的第三人稱單數記在詞形上，顯式零詞素另加 `∅` 節點。組合形式和同形詞可能有多個解釋，按詞類與句中局部線索排序。
- 手動選取和地區標籤優先。自動模式在印尼語和馬來語之後檢查土耳其語，依語言提示或拼寫篩選，再查詞典。若一個詞只含 ASCII 字母，且印尼語或馬來語也能辨識，則保留初步辨識結果。句法分析不載入土耳其語詞典。
- `node scripts/morphology-tr-benchmark.mjs --check --all --verbose` 先核對[固定的 300 個詞](../../../tests/fixtures/morphology-tr.txt)及兩種約定下的六種投射。複雜詞比對詞基、各步詞類和詞綴順序，指定特徵在根節點核對。首選至少命中 170/200，前六個候選至少命中 190/200，100 個對照詞至多誤拆 3 個。指令中的 `--all` 還會檢查完整詞表和合成的屈折形式，並抽查投射。加上 `--projections` 則會對每棵候選樹都做六種投射和 JSON 來回轉換。合成測試檢查結構、拼寫與連結，語言品質另行評估。

### 可選外部對照 {#可选外部对照}

將 [UniMorph tur](https://github.com/unimorph/tur/tree/6c179ace7d2f3d7f3484020e5304c1544d07bb6b) 的 `tur` 和 [UD Turkish BOUN](https://github.com/UniversalDependencies/UD_Turkish-BOUN/tree/09521f40c90904df85524b8e0b43afba6e4c7823) 的開發、測試兩個 `.conllu` 檔案放在獨立目錄。[對照指令碼](../../../scripts/morphology-tr-reference.mjs)核對原始檔的雜湊值，保留完整分母和剔除項，按詞類統計。詞元可命中樹中的同詞類中間詞基。UniMorph 另核對能對映的格、數、領屬、人稱、時體、語氣及極性。UD 只比較詞類可對應的單詞詞次。連字元、專名撇號及非法標點均保留在比較分母裡。

本機已安裝 [Zemberek](https://github.com/ahmetaa/zemberek-nlp) 及其相依套件時，可附加[切分邊界對照](../../../scripts/CheckTurkish.java)。以下命令在專案根目錄執行，`refs` 指向上述三個原件的目錄，`jars` 指向本機 Java 相依套件的目錄。暫存目錄存放編譯後的類別檔和評測資料。一般建置和瀏覽器都不需要 Java、語料或外部服務。

```sh
work=$(mktemp -d)
node scripts/morphology-tr-reference.mjs "$refs" --words > "$work/words.txt"
javac -proc:none -encoding UTF-8 -cp "$jars/*" -d "$work" scripts/CheckTurkish.java
java -Xmx1100m -cp "$jars/*:$work" CheckTurkish < "$work/words.txt" > "$work/reference.tsv"
node scripts/morphology-tr-reference.mjs "$refs" "$work/reference.tsv"
```

詞素邊界對照按實際表層的累計位置統計，忽略專名撇號和空標記。任一參照讀法的全部位置吻合即算邊界一致。該指標不衡量派生方向、所有特徵或特定語境下的釋義。

## 其餘十三種形態詞典 {#其余十三种形态词典}

選單中的 26 種語言都能在本機分析單詞，英語還支援本機句法分析。手動選取和地區標籤優先。[形態選語](../../../src/shared/morphology-routes.ts)依文字系統和鄰近語境篩選詞典。孤立的拉丁字母詞在土耳其語之後還可嘗試他加祿語、斯瓦希里語和越南語。需要語境消歧時，語境須包含目標詞，且讀法須有詞條或構詞依據。例如，包含目標詞的假名語境有助於區分純漢字同形詞。仍有歧義時可手動指定語言。

| 語言與入口 | 支援範圍和邊界 |
| --- | --- |
| [他加祿語](../../../src/shared/morphology-tl.ts) | 中綴、前綴、後綴、環綴、部分重疊和體。構成 `lumiliban` 時，先重疊 `li`，再在 `l\|iliban` 標出的位置插入 `um`。 |
| [史瓦希里文](../../../src/shared/morphology-sw.ts) | 名詞類別、數和處所後綴。動詞區分主語、時態、體、受詞、否定和詞幹擴展。`amefua` 的兩個前綴分兩步附加。 |
| [中文](../../../src/shared/morphology-zh.ts) | 字的位置、完整詞和有詞典依據的構詞成分共同限制複合、派生和重疊。`对接点` 先組成「对接」。並列、動賓、偏正結構分別標註，證據不足時保留整詞。簡繁體字依輸入的字形檢索。 |
| [日語](../../../src/shared/morphology-ja.ts) | 五段動詞、一段動詞、部分不規則動詞和形容詞。可分析使役、被動、可能、否定、敬體及多個助動詞連用的形式。分析 `読んでいました` 時，保留詞典形 `読む` 和連用形的音變。 |
| [韓語](../../../src/shared/morphology-ko.ts) | 謂詞變體、縮合、敬語、過去時、句末詞尾和名詞助詞。末尾子音在原位置復原，標註保留可讀的詞典形。 |
| [印地語](../../../src/shared/morphology-hi.ts)、[烏都文](../../../src/shared/morphology-ur.ts) | 共用[性數、格和一致規則](../../../src/shared/morphology-hindustani.ts)，各自檢索詞形。斜格單數和直接格複數可同形，後置詞只參與排序。烏都文不自動轉寫印地語詞形。 |
| [坦米爾文](../../../src/shared/morphology-ta.ts) | 數、格、有限動詞的時態和人稱。`மரங்களில்` 的詞幹、複數和處所格分別保留底層形式及表面母音符號。詞典僅有原形的部分 `-am` 名詞可按[規則變格](https://ccat.sas.upenn.edu/plc/tamilweb/book/chapter2/node3.html)，推導結果標為不確定。已有變格表優先，不給僅收錄單數表的名詞補複數。 |
| [波斯文](../../../src/shared/morphology-fa.ts) | 半空格、複數、領屬、比較級、否定、現在與過去詞幹、連寫完成式。只接受有依據的半空格位置。|
| [阿拉伯語](../../../src/shared/morphology-ar.ts) | 現代標準阿拉伯語的前附著詞和後附著詞、詞根與詞型、性、數、人稱和部分格標記。三張相容表限制詞幹與附著詞的組合。輸入帶附標時按附標篩選，否則優先保留詞元或語態不同的候選。 |
| [希伯來文](../../../src/shared/morphology-he.ts) | 冠詞、介詞、並列連詞、性數、動詞變位和有依據的詞型。與阿拉伯語共用[附標比對](../../../src/shared/morphology-pointed.ts)，母音點保留在原文中。 |
| [越南文](../../../src/shared/morphology-vi.ts)、[泰文](../../../src/shared/morphology-th.ts) | 共用[有詞項依據的複合和重疊](../../../src/shared/morphology-compounds.ts)。保留越南語聲調及詞內空格、泰語 `ๆ` 的複製範圍。不把任意短語或整句切分成樹。 |

[詞典索引](../../../src/shared/morphology-dictionary.ts)將詞元和詞類與其他構詞證據分開儲存，首次使用時解壓縮並驗證。兩張表依完整列的 UTF-16 順序排列。欄位分隔符可標示完整詞和記錄類別的邊界。二分搜尋後只解析符合的列，無須為每個詞常駐一筆對照資料。普通詞最多 200 個 UTF-16 碼元，各語言依證據限制候選長度。`analysis.original` 保留去掉首尾空白的輸入。查詢鍵可以正規化，普通詞的根形式須與輸入經 NFC 正規化後相同。中綴、重疊、模板和詞根用 `links` 記錄位置或作用範圍。明示的零詞素須有範式依據。只能確認拼寫時可傳回標為不確定的單節點樹。JSON 保留特徵與關係，括號文字傳遞類別和葉節點標籤。

中文區分詞典的轉寫維護標記和音譯來源。音義兼顧的詞先保留整詞。只有當雙字名詞還出現在更長的名詞詞條開頭、兩個字各有名詞證據、右邊的字能充當多個複合詞的中心語，且兩個字在相應位置的搭配數量達標時，才會另給一個標為不確定的複合詞分析。純音譯詞沿用整詞保護。

這十三種語言的長特徵清單僅在[畫布和列印檢視](../../../src/shared/morphology-view.ts)中按項目換行。單獨顯示印地語和坦米爾語的母音附標時，可用虛線圓圈標明位置，資料只保留附標。PDF 和 XeLaTeX 將波斯語半空格、阿拉伯語和希伯來語詞根的分隔點保留在各自從右至左的片段中。編譯 TeX 檔案需要相應的 TeX Live 字型，包括 Amiri、Shobhika、FreeSerif 和所用東亞文字的字型。網站運作無須安裝 TeX。

### 離線編譯與迴歸 {#离线编译与回归}

按[檔案清單](../../../scripts/morphology-dictionaries-sources.json)準備原件。Kaikki 詞條保留 gzip 原件，JMdict 先驗證壓縮檔，再解出 `jmdict-eng.json`。另需 CAMeL Morph 的現代標準阿拉伯語資料庫。版本、署名、授權條款及改編說明見[詞典說明](../../../public/licenses/multilingual-morphology/README.md)。[編譯指令碼](../../../scripts/morphology-dictionaries.mjs)逐份核對 SHA-256。應用程式建置、查詢和通常的測試不需這些原件。

```sh
node scripts/morphology-dictionaries.mjs /path/to/sources --check
node scripts/morphology-dictionaries-benchmark.mjs --check --session --context --index
node scripts/morphology-dictionaries-benchmark.mjs ja ko --check --projections
```

移除建置指令中的 `--check` 可從已驗證的原始檔重新產生詞包。編譯和驗收都能在指令末尾指定語言代碼。每語 [300 項固定測試](../../../tests/fixtures/morphology-hashes.json)含 200 個複雜詞和 100 個對照詞。[驗收指令碼](../../../scripts/morphology-dictionaries-benchmark.mjs)檢查形態層級、詞基、指定特徵、關係目標、拼寫及候選順序。手動指定語言時，至少 170 個複雜詞的首選須正確，至少 190 個的前六個候選須包含正解，對照詞首選誤拆不超過 3 題。`--session` 核對手動選取、地區標籤、自動辨識與同步呼叫介面。`--context` 使用固定語言提示句，不能代表真實語境辨識率。`--index` 遍歷索引並抽檢六種形態理論，`--projections` 對每棵候選都檢查來回轉換。一般單元測試另見[詞典測試](../../../tests/morphology-dictionaries.test.ts)。

外部對照是可選的本機檢查。按[對照檔案清單](../../../scripts/morphology-dictionaries-reference.json)提供 UD、WIST 和 UniMorph 原件，遵守各原件的使用限制。斯瓦希里語 OPUSGV 採用開發分支中的測試檔案。以下指令碼只輸出彙總數值，詞包編譯和應用不讀取這些原件。

```sh
node scripts/morphology-dictionaries-reference.mjs /path/to/ud-and-wist /path/to/unimorph
```

[對照指令碼](../../../scripts/morphology-dictionaries-reference.mjs)排除與驗收題或指定開發範例同形的詞。若輸入與詞典形相同，就不列入屈折形式的詞元比對。各語料庫對詞界、附標和詞元的定義不同，韓語的多詞素欄位僅在詞幹和結尾可分離時換算。WIST 只檢查首層切分兩側與詞內依存的相容性。阿拉伯語在獨立的驗證環境中統計被候選上限截去的讀法，同時要求前六項和正式實作一致。上述指標不等同於整樹準確率。
