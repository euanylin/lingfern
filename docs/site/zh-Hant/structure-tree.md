---
title: "結構樹"
description: "從句子、括號記法和單詞建樹，比較不同理論和讀法，編輯節點並儲存或匯出分析。"
---

在資料庫開啟[結構樹](https://lingfern.com/library/trees)。點選頁面標題「句法樹」或「形態樹」即可切換模式。**分析語言**預設為**自動**。每次生成時，編輯器在本機結合文字系統、[ELD](https://github.com/nitotm/efficient-language-detector-js) 和本地詞典識別語言。括號樹按葉節點的詞項判斷。切換介面語言不會改變分析語言。

短詞、混合語言和相近語言可能難以區分。證據不足時通常沿用英語規則。在支援理論預設的樹型中，點標題旁的**理論**可手動指定語言，也可以把「自動」儲存到個人預設。

英語句法分析可在本地完成。形態樹的 26 種選單語言均有本地分析器。每種語言的詞典和規則覆蓋範圍不同。選擇語言後，陌生詞可以保留為整詞。當前語言和樹型缺少本地分析器時，在原文框按 **Enter** 會開啟 AI 助手，使用當前配置的模型解析原句或單詞。請求包含本次輸入、分析設定和啟用的解析指引，不附帶原樹內容和聊天記錄。按 **Shift+Enter** 可以換行。括號樹、縮排提綱、依存記法、構詞步驟和匯入檔案在本地處理。本地解析失敗時只顯示錯誤，原文不會自動轉發。

未配置模型、離線或解析失敗時，原樹和輸入保留。配置好模型或恢復聯網後，再按 **Enter** 提交。結果透過原文、詞序和結構校驗後才會應用，可撤銷。解析期間改寫原文會使本次請求失效。

切換樹型和設定理論都不會自動傳送原文。對於需要助手解析的語言，如果原文和語言未變，且生成後還沒有手動修改，編輯器會先嚐試在本機轉換成分樹、X′ 結構和裸短語結構。若缺少詞類資訊、含有區域性理論或轉換未透過校驗，畫布會保留原樹。可先在**理論**中選擇預設，點**用於下次解析**，再回到原文框按 **Enter**。

例如，同一句「我讀書」選 **DP TP CP** 時，檢查 CP、TP、DP 的中心語和中間投射。選 **GB NP IP CP** 時，檢查 IP 和主語在謂詞內部的語跡。助手給出足夠的成分和詞類資訊時，編輯器會在本地按所選理論補齊投射。遇到無法確定的結構，最多請求同一模型修正一次。仍有衝突時保留原樹。透過檢查的分析仍可能有詞類、附著位置或語義上的歧義。

## 建樹與編輯 {#建树与编辑}

**句法樹**支援成分樹、簡化成分樹、特徵標註樹、X′ 結構、裸短語結構、依存樹和 CCG 推導樹。輸入英語句子、短語、括號樹或縮排提綱，按回車生成，按 Shift+Enter 換行。右鍵點選或長按節點可開啟選單。啟用**移位**後，將成分拖到新的父節點，按 Esc 結束移位。依存樹會調整中心詞並保留詞序。

點標題旁的**樣式**調整外觀。面板只顯示當前樹能用的選項。例如，樹上有可見的移位關係或葉節點連線時，才會出現**移位箭頭**。本機會按檔案記住各項選擇，新建或重新生成句法樹時沿用。開啟已儲存的樹會先還原該樹的樣式，只檢視它不會改動記憶。在舊樹上調整一項，只更新這一項的記憶。點**還原預設**後，當前樹和以後生成的樹都使用預設樣式，移位箭頭開關單獨記憶。

**樣式 → 移位箭頭**預設關閉。開啟後，箭頭從語跡或低位副本指向同一條鏈上下一處可見的落點。連線按可用空間從節點側面或底部接入。看不到語跡或副本時，可到**理論 → 顯示**檢查空成分和低位副本。關閉箭頭仍會保留移位關係和下標。

移位順序由樹的層級和共指標決定，與文字方向和節點在畫布上的左右位置無關。同一條鏈跨越不同理論的子樹時，每個低位位置按所在子樹的設定使用語跡或副本。切換樹型後，只連線新結構中保留的移位位置。CCG 推導樹透過範疇和組合規則表示抽取，不繪製短語移位箭頭。

**頂端對齊**從根節點向下逐層排列。**葉節點對齊**把葉節點排在同一行。**底端對齊**從葉節點向上排列各層。移位線會就近避開節點、分支和其他箭頭，在葉節點或底部對齊時也可繞到末行下方。無法繞開的交點會留出一小段空隙。依存樹用弧線表示依存關係，箭頭指向依存詞，關係名標在弧線上方。

在**樣式**中開啟**多詞片語三角形**，自動生成器會把 `the old book` 這樣的簡單短語合為一個葉節點，在上方繪製三角形。**連續詞合為片語**也可單獨使用，還能合併修飾語旁的連續詞。自動合併保留從句邊界、語跡和移位編號。關閉這兩項可恢復原來的逐詞分析。直接改寫合併後的短語或手動調整結構後，如需回到原分析，請用撤銷。

在樣式面板中，可以按節點型別著色、給同名的非末端節點自動編號、隱藏末端連線，以及調整對齊方式、字型、字號和層間距。自動編號僅用於排版，會跳過樹中已有的數字共指標。例如移位鏈已使用 ₁ 和 ₂ 時，同名節點從 ₃ 開始編號。開啟**即時繪製括號樹**後，輸入有效的括號樹即可更新畫布。手寫括號樹保留原有的分支，可用雙引號包裹多詞節點，或開啟**連續詞合為片語**後再輸入。輸入框會高亮游標所在的括號範圍。

### 選擇英語離線分析器 {#选择英语离线分析器}

點句法樹頂部的**演算法**，或在**離線內容 → 參考資料 → 句法樹**中選擇樹型。預設勾選**自動選用已安裝且準確度最高的演算法**。每種樹型按下表從左到右選擇裝置支援、已安裝且依賴齊全的第一個模型。沒有可用模型時使用內建規則。自動選擇不會發起下載。

在選單中手動選擇演算法，或取消勾選來固定當前演算法。偏好按本機檔案和樹型分別儲存。之後安裝新模型不會覆蓋手動選擇。缺少所選模型時會臨時回退，重新安裝後即可繼續使用。重新勾選可恢復自動選擇。

| 樹型 | 可選模型 | 模型不可用或結果未透過校驗時 |
| --- | --- | --- |
| 成分樹 | AJ-BERT、Stanza、Charniak | AJ-BERT 或 Stanza 不可用時，先嚐試已安裝的 Charniak，最後使用內建規則 |
| 依存樹 | Stanza、UDPipe | Stanza 可回退到 UDPipe，最後使用內建規則 |
| CCG 推導樹 | Hol-CCG | 使用內建規則，部分推導可能不完整 |
| X′ 結構、裸短語結構、簡化成分樹、特徵標註樹 | Stanza、Charniak | Stanza 可回退到 Charniak，最後使用內建規則 |

選擇**內建規則**可跳過模型，無需解除安裝已下載的資源。選擇模型時，選單會列出已安裝狀態或尚需下載的總量。兩個 Stanza 模型和 AJ-BERT 共用 UDPipe，下載時會自動勾選缺少的依賴。也可勾選**英英詞典**供離線分析參考。核對資源和大小後點**下載並安裝**。

**演算法**按鈕顯示首選項。本次會話裡生成的英語樹會在原文框上方標出實際使用的演算法。開啟面板可檢視**目前的樹**，例如“Stanza → UDPipe”表示本次採用了 UDPipe 的結果。改選演算法會保留當前樹、待提交的文字和撤銷記錄。要對未手改的自動生成樹再次分析，可點**重新剖析**。手改樹、括號樹和待提交的輸入不會顯示這個按鈕。原文框按回車仍可主動提交。

#### 在手機、平板和電腦上使用 AJ-BERT {#桌面端使用-aj-bert}

1. 在英語成分樹的**演算法**面板中勾選 AJ-BERT 資源。保持自動選擇即可在安裝完成後優先使用它。首次下載 AJ-BERT 和 UDPipe 共約 158.3 MiB，已有 UDPipe 時約 142.2 MiB。可加選約 7 MiB 的 Charniak 備用。首次安裝三包時建議預留約 331 MiB 儲存空間，瀏覽器清理臨時檔案後約佔 165.3 MiB。執行時頁面的記憶體佔用可能超過 1 GiB。
2. 確認已勾選所需資源，點**下載並安裝**。完成後點**重新剖析**或在原文框按回車。AJ-BERT 只用於英語成分樹，需要瀏覽器支援 WebAssembly SIMD。
3. 如提示檔案校驗失敗，聯網後展開**重新下載**，只修復提示的包。記憶體緊張時可選 **Charniak · 輕量**。手選 **Stanza · 標準** 會固定使用標準模式。要恢復預設順序，請重新勾選**自動選用已安裝且準確度最高的演算法**。

自動選擇看的是解析開始前的可用資源。若 AJ-BERT 已經開始處理這句話，但結果未透過檢查，編輯器會跳過 Stanza，嘗試已安裝的 Charniak，再回退到內建規則。這樣可以避免為同一句話連續載入兩個大型模型。AJ-BERT、兩個 Stanza 包和 Hol-CCG 透過資料庫直接下載。形態詞典隨應用提供，無需安裝這些句法模型。

長句尤其需要核對主句謂語、從句邊界和空位。出現多種讀法時，可以逐一比較。

### 英語長句和標點 {#英语长句和标点}

在 `Which report did she say that John filed before the train arrived?` 中，`Which report` 和 `filed` 後的語跡共用下標。`before` 引出的時間從句修飾 `filed`。如果主語還帶有關係從句，關係詞和它的語跡另用一組下標。建議或要求類動詞後的 `that` 從句可用虛擬式，原形動詞標為 `VB`，X′ 結構用 `T subj` 表示這種讀法。

判斷語跡位置時，可以把疑問詞放回原處。`Who did she tell not to leave?` 詢問被告知的人，語跡在 `tell` 後。`Which book did she tell him not to read?` 中已經有 `him`，語跡在 `read` 後。兩句的 `not` 都修飾不定式中的謂語。

關係代詞省略時也可以這樣判斷。`The book we have is old.` 中，`we have` 修飾 `book`，賓語空位在實義動詞 `have` 後。`The book we have bought is old.` 中，`have` 是完成時助動詞，空位在 `bought` 後。兩句的主句謂語都是 `is old`。

嵌入問句也要檢查賓語位置。`She asked which book to read.` 中，`which book` 是 `read` 的賓語。`What did you use to open the door?` 中，`open` 已有賓語 `the door`，`What` 詢問使用的工具，語跡在 `use` 後。

並列結構要看兩邊的成分。`She knows who he is and where he lives.` 中，兩個嵌入問句共同作 `knows` 的補語。`I knew what it was and told him.` 中，並列的是 `knew` 和 `told` 所在的兩個動詞短語。

同一個 `-ing` 形式也能作名詞修飾語。比較 `I think that washing machines save time.` 和 `I think that washing machines saves time.`。第一句說洗衣機能省時間，`machines` 是複數主語。第二句說清洗機器能省時間，`washing machines` 是[主語從句](https://universaldependencies.org/en/dep/csubj.html)，`machines` 作 `washing` 的賓語。沒有明確的主謂一致線索時，還需要結合語境。

省略 `that` 時，先看前面的動詞能接什麼補語。`I think reading matters.` 中，`reading` 作 `matters` 的主語，整個從句作 `think` 的補語。`I remember reading books.` 中，`reading` 直接作 `remember` 的補語，`books` 是 `reading` 的賓語。

#### 標點和引語 {#标点和引语}

成分樹參照 [Penn Treebank 標點指南第 3 節](https://languagelog.ldc.upenn.edu/myl/PennTreebank1995.pdf)。`[. ?]` 中的點是句末標點的類別，問號是原文的符號。句末符號通常掛在全句最外層，引語內部的標點留在引語中。簡化成分樹省略標點。輸入缺少問號時，分析器仍可根據疑問短語和倒裝識別問句，不會自動補寫問號。

依存樹參照 [Universal Dependencies 的 punct 規則](https://universaldependencies.org/u/dep/punct.html)。並列項之間的逗號通常連到後一項，成對的引號、括號或插入語兩側的逗號儘量連到所包圍成分的同一個中心詞。手寫和匯入的依存關係按原標註保留。

在 `“Can I go?” asked my sister.` 中，`sister` 是 `asked` 的主語，引語謂語 `go` 以 [ccomp](https://universaldependencies.org/u/dep/ccomp.html) 連到 `asked`。問號連到 `go`，外層句號連到 `asked`。轉述語插入一句話中間時，如 `They will, I think, arrive early.`，插入語的謂語 `think` 以 [parataxis](https://universaldependencies.org/u/dep/parataxis.html) 連到 `arrive`。

在 `“Which book,” the teacher asked us, “did you buy?”` 中，兩段引語組成同一個問句。`Which book` 仍對應 `buy` 的賓語位置，`asked` 是插入語的中心。引號、兩處逗號和問號都保留在原位。若口語中有人停頓後重新起句，如 `I — I think it works.`，本地規則會把第一個 `I` 和破折號標在 `EDITED` 內，依存樹以 [reparandum](https://universaldependencies.org/u/dep/reparandum.html) 將第一個 `I` 連到第二個。

附加問句有自己的主語和謂語。在 `She will leave, won’t she?` 中，逗號隨附加問句，附加問句的助動詞以 [parataxis](https://universaldependencies.org/u/dep/parataxis.html#tag-questions) 連到 `leave`，句末問號標記整個問句。

逗號後也可能是完整問句、請求或語氣詞。`She is right, do you agree?` 中，`agree` 有自己的主語 `you`，`do` 是助動詞。`Close the door, please.` 中，`please` 以 `discourse` 連到 `Close`。兩邊的動作還可能共用主語，如 `She made dinner, washed the dishes.` 中的 `made` 和 `washed`，這時逗號連到後一個動詞。

在 `@Mina, I agree.` 中，`I` 是主語，`@Mina` 作為[稱呼語](https://universaldependencies.org/en/dep/vocative.html)連到 `agree`，逗號隨稱呼語。若寫成 `@Mina replied.`，賬號自身可以作主語。帶冒號的明確轉發署名如 `RT @Mina:` 則按 [Tweebank 的分析](https://aclanthology.org/N18-1088/)保留在話語層。

自動生成依存樹時，按[英語 UD 分詞原則](https://universaldependencies.org/en/index.html#tokenization-and-word-segmentation)區分拼寫單位和句法詞。成分樹中的 `well-known` 可在依存樹中展開為 `well`、連字元和 `known`，`e-mail` 等帶字首的詞保留原樣。`15%` 中的數字修飾百分號。不同語料庫對連字元、縮寫和標點的標註存在差異。

#### 時間、主語和省略 {#时间主语和省略}

時間表達要看它修飾的成分。`I am leaving at 8am.` 中，第一個 `am` 是助動詞，第二個 `am` 修飾時間 `8`。在 `The 8 pm meeting was short.` 中，整個時間表達修飾主語中心詞 `meeting`。`Next year we will start.` 中，`Next year` 是句首時間狀語，省略逗號也能識別。

遇到 `It is clear that they left.` 一類外接主語結構時，`It` 標為 [expl](https://universaldependencies.org/u/dep/expl.html)，從句謂語 `left` 以 [csubj](https://universaldependencies.org/en/dep/csubj.html) 連到 `clear`。介詞短語的修飾範圍、關係從句邊界和省略成分有時需要結合上下文判斷。CCG 樹中的 `?` 表示該處未能完成類別組合。

如果不定式的動詞已經省略，例如回答 `I want to.`，依存樹按 [UD 省略規則](https://universaldependencies.org/v2/ellipsis.html)用 `to` 表示保留下來的補語，標為 `xcomp`。樹上不會憑空補出一個動詞。

系詞問句參照 [UD 英語系詞規則](https://universaldependencies.org/en/dep/cop.html)。`What is that?` 中 `What` 是表語，依存樹以它為根，`that` 是主語。`What is wrong?` 中 `What` 作主語，`wrong` 是根。主語後面還可能有省略關係代詞的從句。比較 `What is the book he is reading?` 和 `What is the teacher you met doing?`，前一句的 `he is reading` 修飾 `book`，後一句的 `doing` 是主句謂語。

### 帶標籤的括號記法 {#带标签的括号记法}

複製句法樹時採用[帶標籤的方括號](https://lexicon.hum.uu.nl/zoek.pl?lemma=Labeled+bracketing&lemmacode=577)。每對括號先寫類別，再按詞序寫子成分。例如 `[S [NP [DT The] [NN student]] [VP [VBD left]]]`。用雙引號將多詞文字放在同一個葉節點中，例如 `[NP "the student"]`。在當前 CCG 推導樹中原樣粘回剛複製的文字，會保留 CCG 樹型。若要在其他裝置或新畫布上恢復樹型和分析設定，請使用 JSON。

短語和語跡共用下標。例如 `[CP [DP_i [D Which] [N book]] [C′ [C did] [TP [DP Jo] [VP [V read] [DP t_i]]]]]` 中，`t_i` 對應整個 `DP_i`。也可以寫成 `DP_1` 和 `t_1`。`V^0` 表示帶上標的詞頭。字母下標也可用於低位副本，如 `[DPᵢ Kim]` 和 `⟨Kim⟩ᵢ`。繼續移位時沿用原來的下標。有多個低位位置時，在想要還原的位置選擇**取消移位**。

也可輸入 [Penn Treebank](https://languagelog.ldc.upenn.edu/myl/PennTreebank1995.pdf) 風格的單棵圓括號樹，如 `((S (NP-SBJ (NNP Kim)) (VP (VBD left)) (. .)))`。複製時統一用方括號，保留功能標籤。編輯器可識別 `WHNP-1` 與 `(-NONE- *T*-1)` 的配對。整棵樹切換到副本分析時，副本和落點使用對應的數字下標，原始樹保留 Penn 記法。

**葉節點連線**是可選的繪圖語法。例如 `[S [NP Kim] [VP [V^0 saw] [NP "the book" ->1]]]` 中，三個葉節點從左到右是 `Kim`、`saw` 和 `the book`。`->1` 從 `the book` 指向 `Kim`，`<-1` 方向相反，`<>1` 在兩端都顯示箭頭。每個葉節點後最多寫一條連線指令，用空格分隔。序號從 1 開始，必須指向樹中另一個葉節點。手寫連線優先，不能據此判定句法移位成立。關閉移位箭頭後再複製，可省去連線指令。複製時只按可見葉節點重新計算序號。

### 怎樣讀移位箭頭 {#怎样读移位箭头}

以下規則用於解釋這套教學預設。自動連線只檢查樹中標出的結構，無法單獨驗證語義、島約束或推導中省略的步驟。

- **落點**。同一編號須有唯一的高位成分。它不能包含自身的低位位置，且須對該位置形成[成分統制（c-command）](https://gawron.sdsu.edu/syntax/lectures/lec3.htm)。編輯器沿高位成分向上找到第一個分叉，檢查空位是否在另一個分支中。一元標籤按同一個位置處理。普通重複下標、排版編號和 `PRO`、`pro` 的共指關係都不足以產生箭頭。[MIT 句法學第 11 講](https://ocw.mit.edu/courses/24-902-language-and-its-structure-ii-syntax-fall-2015/652fd9df69a4c84a71863b89118daaca_MIT24_902F15_Class11.pdf)討論了控制結構中的 PRO。
- **短語和中心語**。自動生成的疑問短語以[整個短語](https://ocw.mit.edu/courses/24-902-language-and-its-structure-ii-syntax-fall-2015/c8a77ae46237e0acaa426a2e1cb5e61a_MIT24_902F15_Class4.pdf#page=20)為落點。即使只有一個 `who`，有 `WHNP` 時也標在 `WHNP` 上。`What are you doing?` 在這裡的 X′ 分析中有兩條鏈。賓語位置的 `t₁` 指向含 `What` 的 `NP₁`。助動詞沿 `V` 下的 `t₂`、`T` 下的 `t₂` 到達 `C` 下的 `are₂`。GB 預設使用 `I`。明確標為中心語的空位不能充當名詞短語的中間落點。
- **被動句裡的疑問主語**。在 `Who has been invited?` 的自動分析中，`invited` 後的受事先移到主語位置（A 移位），再到句首的疑問短語位置（A′ 移位）。兩步共用一個下標。`Who was talked to?` 的原位在介詞 `to` 後。`Who has sung?` 是主動完成時，不能僅憑過去分詞推斷賓語空位。手寫樹只按已標出的位置連線。可參閱 [SDSU 關於疑問移位和被動句的講義](https://gawron.sdsu.edu/syntax/course_core/final11/wh_movement.pdf#page=7)。
- **連續移位和並列抽取**。同一條鏈按樹中保留的層級逐步連線。隱藏某一步時，連到下一處可見位置。同層空位之間不猜順序。低位副本須與高位成分的讀出內容相符。對於[並列抽取](https://users.metu.edu.tr/home102/martina/wwwhome/NELS_2017_handout_15.10.2017_final_NF.pdf#page=3)，例如 `What did John buy and Mary sell?`，`buy` 和 `sell` 後的空位分別指向同一個 `What` 所在的短語。兩個並列分句各有疑問短語時，分別建立移位鏈。
- **不同的鏈**。在 `The book I read was written by Mary` 的成分樹中，`read` 後的空位對應關係從句修飾的 `The book`，`written` 後的空位對應完整主語 `The book I read`。分別編號可以區分這兩種關係。這裡的零關係從句用簡化的先行項與空位關係表示，圖中沒有額外補入空運算元。[MIT 句法學第 8 講](https://ocw.mit.edu/courses/24-902-language-and-its-structure-ii-syntax-fall-2015/f0dfb029367851998eda3baf1ca42127_MIT24_902F15_Class8.pdf#page=10)討論了被動句中的 A 移位。

### 比較讀法 {#比较读法}

自動分析英語句子時，輸入框旁有時會提示核對主句、從句邊界或並列範圍。例如，兩個本地依存解析器對主句謂語的判斷不同，或多個從句相互巢狀時，可以先檢查提示所指的部分。提示只給出複核方向，不提供正確率。沒有提示也可能存在錯誤。

本地識別出多種結構時，標題旁的**候選**按鈕顯示當前讀法。點開後可直接比較不同的附著位置、詞類或構詞方式。自動生成的英語句法樹還可從輸入框旁點**比較候選**，開啟同一份列表。有多種合理讀法時，優先顯示讀法差異。切換候選可以檢視和單獨編輯每棵樹，識別和切換都不需要呼叫 AI。

例如，`I saw the man with a telescope.` 中的 `with a telescope` 可以修飾 `saw`，也可以修飾 `man`。在 X′ 結構中，選擇 `PP←V'` 或 `PP←N'` 就能檢視對應的樹。`I met the sister of the teacher who lives nearby.` 中的 `who lives nearby` 可以修飾 `sister` 或 `teacher`。候選取決於本地解析結果和詞典，每次改變一處分析，含首選至多顯示六種。直接輸入括號樹等已指定結構時，保留原有層級。

感知動詞後的名詞也可能有兩種讀法。用本地規則分析 `I saw the bus stop.` 時，**候選**中的 `NP` 表示“我看見了公交站”，`NP + VB` 表示“我看見公交車停了下來”。在依存樹中，前一種讀法的賓語是 `stop`，後一種的賓語是 `bus`，`stop` 是[開放式補語](https://universaldependencies.org/en/dep/xcomp.html)。

## 分析單詞 {#分析单词}

首次切到**形態樹**時，輸入框和樹會顯示 `ungrammatically`。從詞根到整詞依次是 `grammar` → `grammatical` → `ungrammatical` → `ungrammatically`。和句法樹一樣，清空後可以撤銷，留空並重新開啟頁面會恢復示例。

用**理論 → 分析語言**手動指定語言，再輸入一個詞。以下各節按語言列出可試的例子和分析範圍。

- [英語](#英语形态覆盖) · [法語](#法语形态覆盖) · [義大利語、西班牙語、葡萄牙語](#意大利语西班牙语葡萄牙语形态覆盖)
- [德語、俄語、波蘭語、匈牙利語、芬蘭語](#德语俄语波兰语匈牙利语芬兰语形态覆盖) · [印尼語和馬來語](#印尼语和马来语形态覆盖) · [土耳其語](#土耳其语形态覆盖)
- [中文、日文、韓文、他加祿語、史瓦希里文、印地文、坦米爾文、波斯文、烏都文、阿拉伯文、希伯來文、越南文、泰文](#其他十三种语言的形态覆盖)

輸入其他詞並按回車即可換詞。以 `unlockable` 為例，`un- [lock -able]` 表示無法鎖上，`[un- lock] -able` 表示可以解鎖。用**候選**切換，編輯分別保留。兩種結構採用不同附加次序，[賓夕法尼亞大學形態學講義](https://babel.ling.upenn.edu/courses/Fall_2005/ling001/morphology.html)有相應說明。

| 已知資訊 | 輸入 | 處理方式 |
| --- | --- | --- |
| 詞形 | `governmental` | 逐層顯示 `govern`（V）→ `government`（N）→ `governmental`（Adj） |
| 詞素邊界 | `govern + ment + al`、`happy + -ness` | 嘗試匹配受支援的構詞步驟。只有邊界證據時保留並列輸入，層級由使用者核對 |
| 構詞順序 | `govern → government → governmental` | 按順序建立中間層。也接受 `->`。這些是使用者提供的步驟，仍要核對 |
| 已知層級或自定模板 | `[blackboards [blackboard black board] -s]` | 原樣保留分支順序，選中節點編輯標籤 |
| 手動建立 | 在空白樹上編輯 `X` | 透過節點選單逐層新增子節點。已有草稿時可先儲存，清空可撤銷 |

拖動節點改變父子關係，用左右移動按鈕調整同級順序。選中節點可以編輯標籤。當前草稿會自動恢復。切換到其他詞之前，可用**儲存**將作品命名，之後從歷史記錄開啟。需要修改詞類、特徵或特殊關聯時，可以指示助手修改，或在匯出的 JSON 中編輯並重新匯入。

## 英語形態覆蓋 {#英语形态覆盖}

輸入 `unpredictability`，從詞根到整詞依次是 `predict`（V）→ `predictable`（Adj）→ `unpredictable`（Adj）→ `unpredictability`（N）。每一步都可以單獨編輯。輸入 `un + predict + able + ity` 也能得到這棵樹。

生成器在本機沿詞典中的構詞關係反向查詢詞基，再按詞類、拼寫變化和詞綴的附加順序建樹。搜尋採用 [Crosstem](https://github.com/droidmaximus/crosstem) 的廣度優先搜尋方法，結合 MorphyNet、Open English WordNet 和 SIGMORPHON 英語訓練資料。詳見[資料來源、許可和重建方法](../../../public/licenses/english-morphology/README.md)。

一個詞最多顯示 6 個候選。遇到多種讀法時，請結合語境核對詞類和層級。例如 `teachers'` 可以分析為複數後接所有格標記，單獨的 `'s` 則可能有其他讀法。只有詞條或詞類證據時，保留原詞並提示「證據不足」，不把整詞直接判為自由詞根。下表中的自動分析受已收錄的詞基和規則限制。

| 型別 | 本地可生成或給出候選 | 需要補充資訊或手動表示 |
| --- | --- | --- |
| 單純詞、詞根 | `cat` 等自由詞根，`cranberry` 中的[黏著成分](https://faculty.washington.edu/ogihara/L400/morphology1.pdf#page=11) | 未知詞可保留單節點。沒有證據時不推定詞源或黏著成分的詞義 |
| 派生與拼寫 | [多層派生](https://ecampusontario.pressbooks.pub/essentialsoflinguistics2/chapter/5-8-how-to-draw-morphological-trees/)與[詞類限制](https://ecampusontario.pressbooks.pub/essentialsoflinguistics2/chapter/5-5-derivational-morphology/)，如 `governmental`、`unhappiness`。`happy` 的[表層拼寫](https://pressbooks.pub/essentialsoflinguistics2cl/chapter/5-2-types-of-morphology-affixes-and-beyond/)為 `happi-`，`impossible` 記錄 `in- → im-` | 新詞、自定詞綴或多義詞可補詞類、切分、表層形式及附加關聯 |
| 複合與混合 | `blackboards` 先複合再加複數，`sunflowerseeds` 遞迴複合，`truckdrivers` 含派生、複合與屈折 | 未收錄的複合、並列關係、特殊中心語或多分支結構可用括號和關聯輸入 |
| 屈折 | `walks` 可作複數名詞或第三人稱單數現在時動詞。還支援部分時態、分詞、體、比較級和最高階。部分[人稱代詞](https://dictionary.cambridge.org/us/grammar/british-grammar/subject-and-object-pronouns)如 `him` 可同時標人稱、數、性和格 | 結合語境區分 `her`、`walked` 等。語法特徵可同時填寫多項，不推定所有英語名詞有語法性 |
| 轉類、零形式 | `bottle` 名詞或轉類動詞，`two sheep` 可選[零複數](https://cr.middlebury.edu/public/usoltan/intd0112a-s07-html/content/class9_morphology.pdf#page=3) | 核對詞類或數量，可手動標註一元操作或顯式 `∅` |
| 重疊 | [對比性重疊](https://languagelog.ldc.upenn.edu/myl/llog/SaladSalad.pdf) `salad-salad` 與[回聲式重疊](https://lingphil.mit.edu/papers/steriade/steriade1988Sanskrit.pdf#page=6) `book-shmook` 記錄複製物件、範圍和可能功能 | 大小寫、重音和語境可能影響解讀。其他範圍可用 `copies` 手動標註 |
| 插入與周綴候選 | [表達性插入](https://alic.sites.unlv.edu/chapter-12-3-word-formation-by-derivation/) `fan-damn-tastic` 標出插入點。[圍繞詞基的分析](https://linguisticapragensia.ff.cuni.cz/wp-content/uploads/sites/12/2018/07/Ales_Klegr_53-70.pdf)如 `embolden` 有理論爭議，顯示為待核對候選 | 僅有限英語形式。可用 `inside`、`around` 手填範圍和其他分析，不推定英語存在普遍、能產的周綴規則 |
| 不規則和非串接形態 | [內部音變與補充式](https://cr.middlebury.edu/public/usoltan/intd0112a-s07-html/content/class9_morphology.pdf#page=6)如 `sing → sang`、`mouse → mice`、`go → went`，用操作和形式對應表達。部分[不規則動詞](https://dictionary.cambridge.org/grammar/british-grammar/irregular-verbs)還能區分過去式與過去分詞，如 `wrote / written` | 其他內部變化、間斷成分和詞根與詞型對應可手動新增操作和關聯，未提供其他語言的生成規則 |
| 截短、拼綴 | [截短與拼綴](https://msuweb.montclair.edu/~feldmana/esslli13/HanaFeldmanESSLLI2013-Day1.pdf#page=73)如 `lab`、`smog`、`brunch` 將來源片段單獨記錄 | 未收錄的來源由使用者填寫。來源詞不自動變成當前詞的子節點 |

## 法語形態覆蓋 {#法语形态覆盖}

在**形態樹**中輸入 `inutilement` 並按 **Enter**。先給形容詞 `utile` 加 `in-`，再給 `inutile` 加 `-ment` 形成副詞。開啟詳細標註能看到詞基與實際拼寫的對應。分析在本機完成，應用離線快取準備好後也可使用。

| 輸入 | 可檢查的結果 |
| --- | --- |
| `impossibilités` | `possible → impossible → impossibilité → impossibilités`。否定字首寫作 `im-`，`impossible` 在 `-ité` 前寫作 `impossibil-` |
| `malheureusement` | 可以在 `mal- + heureux` 和 `malheur + -eux` 兩種內部結構之間切換，再比較 `-ment` 的附著位置 |
| `heureuses`、`mangées` | 檢查形容詞或過去分詞上的陰性和複數標記。動詞的多個語法特徵也可以共用一個詞尾 |
| `désengage` | 檢視直陳式、虛擬式和祈使式的五種讀法。`1SG` 表示第一人稱單數，`3SG` 表示第三人稱單數，`Ind`、`Sub`、`Imp` 分別指這三種語氣 |
| `chevaux`、`sommes` | 分別追溯到 `cheval` 和 `être`。不規則變化可由一個操作節點表達 |
| `porte-monnaie`、`portefeuille` | 保留動詞與名詞成分、連字元和詞形對應。只處理有證據的複合詞 |

英法同形詞在沒有上下文時優先保留已知英語讀法。要比較 `internationalisation`，在**理論 → 分析語言**手動切換**法語**和**英語**，分別提交同一個詞。兩種讀法中間的動詞是 `internationaliser` 和 `internationalise`。

[法語詞表](../../../public/licenses/french-morphology/README.md)來自 MorphyNet、UniMorph 和 SIGMORPHON。詞典可能遺漏常見詞形，也可能保留罕見或有爭議的構詞關係。只有詞素邊界時保留平鋪結構，沒有可靠拆分時保留整詞。可以直接寫 `mal- + heureux + -ment`、`possible → impossible → impossibilité` 或括號樹指定分析。

## 義大利語、西班牙語、葡萄牙語形態覆蓋 {#意大利语西班牙语葡萄牙语形态覆盖}

在**形態樹**中輸入一個詞，按 **Enter**。首次聯網完成應用快取後，三種詞典均可離線使用。在**理論 → 分析語言**選擇語言可以固定讀法。介面語言與分析語言分開設定。

| 語言 | 可試的輸入 | 檢查重點 |
| --- | --- | --- |
| 義大利文 | `inter- + nazione + -ale` | 先由 `nazione` 形成 `nazionale`，再加 `inter-`。詞基的表層是 `nazion`。 |
| 義大利文 | `sono`、`dimmelo` | 比較 `Io sono` 和 `Loro sono` 中同一拼寫對應的單複數候選。第二個詞可檢視 `dire` 的命令式和兩個附著代詞。 |
| 西班牙文 | `increíblemente`、`hablábamos` | 檢視 `creíble → increíble → increíblemente` 的層級，以及未完成過去時第一人稱複數的累積詞尾。 |
| 西班牙文 | `dámelo`、`lápices` | 檢視代詞附著時的重音，以及 `lápiz` 變複數時的拼寫變化。 |
| 葡萄牙文 | `corações`、`pães`、`mãos` | 比較以 `-ão` 結尾的三個名詞的複數。 |
| 葡萄牙文 | `falamos`、`falámos`、`falarmos` | 在候選中比較現在時和過去時。用 `para nós falarmos` 和 `quando nós falarmos` 區分人稱不定式和將來虛擬式。 |

自動識別先保留已有英、法詞典中的明確讀法。遇到 `fui` 這類跨語言同形詞，可手選西班牙語或葡萄牙語，再比較 `ser` 和 `ir`。例如 `Yo fui a Madrid` 和 `Eu fui ao Brasil` 都表示前往某地，對應的動詞是 `ir`。孤立單詞有時無法唯一判定語言。詞典對不規則形式、地區變體、複合詞和附著代詞的覆蓋有限，遇到不確定結果時可用明確的構詞步驟或直接編輯節點。[詞表來源與重建說明](../../../public/licenses/romance-morphology/README.md)

## 德語、俄語、波蘭語、匈牙利語、芬蘭語形態覆蓋 {#德语俄语波兰语匈牙利语芬兰语形态覆盖}

在**理論 → 分析語言**選定語言，在原文框輸入一個單詞。可展開節點檢視詞基在這一層的拼寫和語法特徵。同一詞形有多種讀法時，在**候選**中選取符合上下文的分析。

| 語言 | 可以輸入 | 觀察重點 |
| --- | --- | --- |
| 德文 | `Häusern`、`Arbeitszimmer`、`aufgestanden` | 比較 `Haus → Häuser → Häusern` 的母音變化和與格複數詞尾。複合詞的連線成分 `-s-` 單列，分詞的 `ge-…-en` 附著在同一個動詞上。 |
| 俄文 | `читательницами`、`книги`、`учусь`、`водопровод` | 檢視派生後再加工具格複數詞尾的層級。切換 `книги` 的候選，比較屬格單數和主格複數。反身字尾 `-ся` 可實現為 `-сь`。複合詞 `водопровод` 中的 `-о-` 連線兩個詞幹。 |
| 波蘭文 | `książkami`、`czytającymi`、`napisałbym`、`najpiękniejszy` | 比較名詞和分詞的工具格複數。另可檢視過去時詞幹與條件式，以及比較級之上的最高階字首。 |
| 匈牙利文 | `barátságtalanságban`、`házainkban`、`könyvekkel` | 檢視多層派生、所屬標記外側的格詞尾和 `-vel` 的子音同化。 |
| 芬蘭文 | `taloissammekin`、`kädessäni` | 從裡向外檢視複數、格、所屬標記和附著小品詞。比較 `käsi` 和 `käde-` 的拼寫。 |

孤立的 `Kinder`、`domami` 和 `on` 也能在英語或義大利語詞典中找到，自動模式會保留已有讀法。要分析這三個詞的德語、波蘭語和芬蘭語用法，請分別手選對應語言。未登入詞、罕見複合詞和同形詞可能只保留整詞或給出多種拆法。也可用 `Haus + -er + -n`、`talo + -i + -ssa + -mme + -kin` 或構詞步驟指定邊界。[詞表來源與重建說明](../../../public/licenses/paradigm-morphology/README.md)

## 印尼語和馬來語形態覆蓋 {#印尼语和马来语形态覆盖}

在**理論 → 分析語言**中選擇印度尼西亞語（印尼語）或馬來語。兩種語言共享許多詞形，自動模式會參考已填寫的語境。僅憑 `membaca` 這樣的孤立詞無法可靠區分語言。手選語言優先，詞庫缺少依據時保留整詞。

| 輸入 | 在形態樹中檢視 |
| --- | --- |
| `menulis`、`menyapu` | 詞基是 `tulis` 和 `sapu`。展開節點，比較 `meN-` 的實際拼寫與詞基首音的變化。可輸入 `meN- + sapu` 或 `meny- + sapu`。 |
| `membacakan`、`dibacakan` | 先形成 `bacakan`，再比較主動、被動字首。也可輸入 `baca → bacakan → membacakan`。 |
| `kebaikan`、`pembacaan` | 前後兩段共同附著到同一詞基。試寫 `ke- + baik + -an` 或 `peN- + baca + -an`。 |
| `buku-buku`、`lelaki`、`tetamu` | 比較全重疊和部分重疊，檢視複製成分指向的詞基。最後一個例子請選馬來語。 |
| `buku-bukunya`、`mereka` | 切換候選，比較 `-nya` 的領屬、限定讀法或代詞與動詞的不同結構。 |
| 印尼語 `bersepeda`、`kesehatan`，馬來語 `berbasikal`、`kesihatan` | 分別檢視各語詞基和拼寫。未在某一詞表中收錄不等於該語言禁用此詞。 |

本地詞表以標準拉丁拼寫為主，口語、方言、含空格的片語和部分不規則形式可能缺少讀法。[資料來源、生成方式和侷限](../../../public/licenses/malindo-morphology/README.md)

## 土耳其語形態覆蓋 {#土耳其语形态覆盖}

在**理論 → 分析語言**中選擇土耳其語。自動識別會保留已有語言的詞典命中，短詞和同形詞建議手選。輸入完整單詞後按 **Enter**，可切換候選，開啟形態註釋檢視詞基和它在下一層的拼寫。

| 試一試 | 可以觀察到的結構 |
| --- | --- |
| `işlevlerimizden` | `işlev + ler + imiz + den`。先表示複數，再表示第一人稱複數領屬，最後加離格。 |
| `kitabım`、`kitap + -ım` | 詞根保留 `kitap`，接母音時顯示詞幹 `kitab`。 |
| `evleri` | 比較複數賓格和不同的領屬讀法。可填寫語境 `Onların evleri güzel.` 幫助排序。 |
| `gidiyorduk`、`geleceğim` | 檢視進行體、過去時和人稱的層級，或檢視將來時字尾在接人稱時的拼寫變化。 |
| `gelemeyebilirsiniz` | `gel + eme + yebil + ir + siniz`。分別檢視“不能來”和“可能不能來”這兩層。 |
| `İstanbul’da`、`Türkiye'nin` | 保留大小寫和撇號。帶撇號的分析需要詞表中的專名。 |

可用詞素邊界、構詞步驟或括號樹手工補充分析。普通輸入按一個詞處理，分寫的疑問小詞、整句、未收錄詞根和部分不規則變化可能需要手工處理。沒有完整匹配時保留整詞。

## 其他十三種語言的形態覆蓋 {#其他十三种语言的形态覆盖}

在**理論 → 分析語言**中選擇語言，輸入一個詞並按 **Enter**。短詞可能屬於幾種語言。可選定語言、提供詞類和包含該詞的語境，再對照候選。每次最多顯示六個讀法。

| 語言 | 可試輸入 | 檢視重點 |
| --- | --- | --- |
| 他加祿語 | `lumiliban` | 基詞 `liban`、開頭音節的複製和中綴 `um` 的位置 |
| 史瓦希里文 | `amefua` | 主語、時體和動詞詞幹。名詞詞類和數另作標註 |
| 中文 | `对接点`、`買賣`、`学生们` | 複合層級、並列、複數和重疊。部分藉詞保留整詞 |
| 日文 | `会わない`、`食べさせられました` | 辭書形、詞幹變化、使役、被動、禮貌和時態。純漢字可手選日語 |
| 韓文 | `무너졌다`、`읽으셨다` | 詞典形、縮合、敬語、過去時與終結詞尾 |
| 印地文 | `किताबों` | 複數和斜格可以共用一個詞尾。另支援形容詞一致、習慣體和部分將來時 |
| 坦米爾文 | `மரங்களில்` | 複數先於格標記，詞幹與母音符號按書寫形式還原 |
| 波斯文 | `کتاب‌ها`、`نمی‌رفتم` | 半空格保留在原詞裡。現在詞幹、過去詞幹、否定和領屬分別處理 |
| 烏都文 | `کتابوں` | 數、格和性別。寫法相近的詞可以手選語言 |
| 阿拉伯文 | `كتب`、`كَتَبَ`、`كُتِبَ`、`كُتُب` | 現代標準語的詞根和模板。已有的短母音附標可排除不相容讀法 |
| 希伯來文 | `אבדה`、`אָבְדָה`、`אֲבֵדָה` | 比較無母音點的多解、帶點動詞與名詞 |
| 越南文 | `máy bay`、`vui vẻ` | 已收錄詞項保留音節間的單個空格。重疊利用詞典記錄和部分聲調規律 |
| 泰文 | `โรงเรียน`、`เด็กๆ` | 複合詞與重疊符號所指的完整範圍 |

本地生成限單個詞項。越南語的詞內空格、泰語重疊標記前的空格和波斯語半空格有各自的檢查。不要貼上整句來獲取分詞。模板、縮合和音變中，詞典形式與這一層的實際寫法可能不同。可在節點標註中檢視兩者和對應關係。證據不足時可保留整詞，或手動輸入詞素邊界、步驟或括號樹。[詞包來源與許可](../../../public/licenses/multilingual-morphology/README.md)

## 選擇理論與對比結構 {#选择理论与对比结构}

先選擇句法樹型別。成分樹、X′ 結構和裸短語結構各有一組預設。其餘四種樹型的標題旁只顯示**技能**。

例如，選擇 **X′ 結構**，輸入 `The girl loves sushi.`，點**理論**，選 **DP TP CP**，再展開**比較**。對比圖中，`The` 位於 D，`girl` 在 D 的 NP 補足語裡。再看小句，主語和以 T 為中心的投射組成 TP，根部有 CP。

兩幅預覽會自動適應可用空間，在窄屏上按應用前、應用後的順序上下排列。點方括號文字旁的複製圖示，即可複製對應的完整結構，無需先應用到當前樹。大於 240 個節點的樹只顯示可複製的括號文字。

點**預設**旁的**還原預設**圖示可選回當前樹型的內建理論。成分樹恢復為 PSG，X-bar 樹恢復為 NP TP (CP)，裸短語結構恢復為 BPS。形態樹恢復為 Morpheme-based。分析語言、顯示設定和已儲存的預設保持不變。

確認後點**套用至目前的樹**。這一步可以撤銷和重做。關閉面板會放棄尚未應用的樹形變化。

選擇**自定義**，調整設定後輸入名稱，按回車或點**儲存**即可加入**我的預設**。不同樹型可以使用相同的預設名。

從**我的預設**中選中一項，修改理論、分析語言或顯示設定後，在**進階設定**中點**更新原預設**即可保留原名並更新設定。要保留原預設，輸入新名稱，點**另存新檔**或按回車。若另一臺裝置已更新此預設，可以另存本次修改，或重新選擇預設以載入最新設定。

在下拉選單中，點鉛筆可以重新命名，按回車儲存或按 Esc 取消。點垃圾桶後，在同一行點紅色垃圾桶確認，點叉號取消。刪除預設會保留已應用的樹形。

啟用 GitHub 同步後，同一檔案中的句法和形態預設會隨學習記錄同步，包括名稱、分析語言、理論和顯示設定。同步也會傳遞重新命名和刪除。刪除後，其他裝置離線時對這條預設所做的重新命名不會使它重新出現。GitHub 倉庫的歷史記錄仍可能保留舊版本。技能開關和自定義指引儲存在本機。

### 句法分析 {#句法分析}

| 樹型 | 預設 | 採用的分析 |
| --- | --- | --- |
| 成分樹 | NP S | 短語結構語法（PSG），允許多分支，保留從句邊界 |
| 成分樹 | NP S (CP) | 按句式引入 CP，例如嵌入句和疑問句 |
| X′ 結構 | NP TP (CP) | X-bar 分析，區分中心語、中間投射和最大投射，名詞短語用 NP，小句用 TP |
| X′ 結構 | DP TP (CP) | 以 D 為名詞性結構的中心語，允許空 D |
| X′ 結構 | DP TP CP | 在上述分析中為適用的主句也建立 CP |
| X′ 結構 | GB NP IP CP | 管轄與約束理論（GB），採用 IP、CP、VP 內主語和語跡 |
| 裸短語結構 | BPS | 用中心語標記合併所得的節點，省略 X′ 層和一元投射 |
| 裸短語結構 | MP DP vP TP CP | 最簡方案（MP）的一種分析，用範疇標記投射，按需引入 vP 和低位副本 |

預設中的 `(CP)` 表示按句式自動選擇。BPS 使用中心語標籤，修改高階句法選項後會按自定義配置生成範疇標籤。

在**進階設定**中可以單獨調整 DP、空 D、小句形式、CP 範圍、VP 內主語、vP 和分支方式。方向可統一指定，也可按短語類別指定。方向影響補足語分析和無聲中心語的位置，保留輸入的表面詞序。完整 X′ 和裸投射採用二分，VP 內主語的高位落點需要 IP 或 TP。若設定衝突，先調整面板提示的選項。

額外投射只在識別到相應結構時加入。例如，`John did not leave.` 中的 `not` 可進入 NegP，`He is happy.` 的表語可用 PredP。VoiceP、AspP、ModP、AgrP、NumP、DegP 和 PossP 也取決於已有分析。語義、配價和控制關係需要結合上下文核對。可比較 `John persuaded Mary to leave.` 和 `John promised Mary to leave.` 中 PRO 的控制者。

**移位**可選語跡或副本。低位副本用帶下標的尖括號文字指回高位成分。**顯示**控制索引、箭頭、低位副本、空成分、一元投射、中間投射、X⁰ 和撇號樣式。隱藏後資料仍在，重新勾選即可檢視。所選預設代表一種教學分析。助手可以比較其他假設，本地規則只核對可計算的約束，不能證明某個完整推導、語義解釋或特徵系統成立。

### 形態分析 {#形态分析}

**Morpheme-based** 保留逐層構詞關係，**Distributed Morphology** 把有類別依據的詞根和賦類成分分開表示。可在**進階設定**中選擇六種分析框架。

| 框架 | 結構中可以檢查的內容 |
| --- | --- |
| Morpheme-based | 詞根、詞基、詞綴和逐層結構，包括同一詞形的不同附加順序 |
| Lexeme-based | 詞位之間的構詞關係、輸入輸出詞類和屈折形式 |
| Item and Arrangement | 有邊界證據的單位按順序排列。內部音變、重疊等保留對應結構 |
| Item and Process | 對詞基的操作及其輸出，例如 `mouse → mice` |
| Word and Paradigm | 完整詞形、詞位及當前正規化格。例如 `went` 關聯 `GO` 與過去時。`?` 表示特徵待定，其他格需要另給證據 |
| Distributed Morphology | 詞根、賦類與功能中心語及其表層實現。例如 `teachers` 可顯示 √TEACH、v、n 和 Num。詞彙插入與異形態的選擇仍需語言材料支援 |

可先指定**分析語言**，再給出已有的非英語構詞步驟。例如土耳其語 `ev → evler → evlerim`、印度尼西亞語 `buku → buku-buku`、他加祿語 `sulat → sumulat`、阿拉伯語 `k-t-b → kataba`。系統按所給形式記錄附加、複製、插入或交錯對應。這些步驟是使用者提供的分析線索。單獨輸入一個未切分的詞並按回車時，選單內的 26 種語言都由本地分析器處理。詞庫載入失敗不會把該詞轉交給 AI。

## 在樹內使用 AI 助手 {#在树内使用-ai-助手}

點畫布右上角工具欄末端的對話氣泡圖示開啟 AI 助手。開啟後圖示會隱藏，點側欄裡的 **×** 或按 Esc 收起助手，圖示就會恢復。電腦上可以拖動側欄調節寬度。進出全屏會保留當前對話和未傳送的輸入。全屏時按 Esc 先收起助手，再按一次退出全屏。

點標題欄的鉛筆圖示**新增對話**，保留原對話並從空白上下文開始。點時鐘圖示開啟**對話歷史**，選擇當前作品的一段對話繼續提問。**助手設定 → 清除對話**只移除當前對話。開啟歷史或切換對話不會呼叫模型，也不會改動樹。

結構樹、寫作和今日夥伴共用當前檔案的寫作模型和思考強度。未單獨指定寫作模型時，使用全域性預設模型。在[設定 → AI 助手](https://lingfern.com/settings/assistant)中選擇模型來源。

- **API** 新增金鑰，獲取可用模型或手動填寫模型 ID。
- **MCP 伺服器 → 外部 Agent** 點**複製連線提示詞**，5 分鐘內將[提示詞](../../../docs/lingfern-agent.en.md)私發給可傳送 HTTP 請求並持續接收任務的 Agent。保持會話執行，在原標籤頁核對連線碼後選擇模型。網頁配對無需安裝本地程式。僅支援原生 MCP 的客戶端可使用另行授權的[接入方式](../../../docs/mcp-clients.md#use-a-native-mcp-connector)。

兩種來源共用模型選擇器。支援調節思考強度時會顯示滑塊，支援**快速模式**時會顯示閃電按鈕。快速模式預設關閉，開啟可能增加用量或費用。要查閱外部資料，可在助手選單中開啟 **MCP 伺服器**，手動執行工具或勾選工具供下次請求選擇。逐次核對引數和結果。工具返回的內容只作參考，不能直接修改節點或更換分析框架。

- 直接描述任務即可。問「這裡為什麼是 NP？」可以討論依據，問「換成 DP 有什麼區別？」可以比較分析。明確要落到樹上時，可說「這次用 DP 分析」或「檢查一下，有問題直接處理」。需要獨立建樹時，把原句或詞形和要求一起發給助手。模型對含蓄表達的判斷可能有誤，請檢查結果。
- 以 `[S [NP Birds] [VP sing]]` 為例，給主語加功能標記可以把 `NP` 改成 `NP-SBJ`。如果想改用 DP 分析，需要同時調整投射結構。只把這裡的 `NP` 改名為 `DP` 會被校驗攔下，原樹保留。
- 預設可處理整樹。點選節點後，輸入區的**選取的子樹**會限制操作範圍。區域性投射可以單獨改變一個句法成分。展開回復中的**已套用**或**修改差異**可檢視節點變化。當前版本可從對應回覆直接撤銷上一步。編輯器也提供**復原**和**重做**。
- 對話裡的單次要求只改變這次得到的分析。可以明確說「這段對話都用 X-bar」或「這棵樹以後用 IP」。會話偏好在當前頁面內有效，樹的配置跟隨草稿。
- **AI 審查**只給出發現和建議。點節點可定位，逐條接受或合併相容的建議。若候選已列出，可以說「第二種」或「都不用」。採用不同讀法會保留原樹和其他有效候選。選 **AI 修正**後直接傳送可處理明確錯誤。無效步驟會使整組更改停止。
- 英語和其他語言都按畫布上的樹型和理論審查、修正和編輯。待解析的設定只用於新建樹。子樹有獨立理論時，在該範圍內沿用區域性設定。摺疊成三角形的短語也會檢查內部結構。
- 例如，GB 樹裡的 IP 不會因另一套分析常用 TP 而改名。調整 X′ 樹中的中心語類別時，需要同時處理對應的中間投射和短語。若建議改完後與當前設定衝突，審查會保留說明並停用該項修改。合併後有衝突的建議只能分別考慮。
- 句法和形態技能都包括解析、審查、編輯、解釋和歧義分析。句法另有成分測試，形態另有構詞分析。在**理論 → 技能**中啟停任務或填寫自定義指引，用 `/`、`@` 或 **＋** 指定本輪的技能或技能包。內建技能的名稱和指引用英文編寫，仍可用當前介面語言搜尋。寫作頁匯入的擴充套件與樹內指引分開。
- 有樹或原文時，選好技能即可直接傳送。例如在中文介面輸入 `/歧义分析`，選擇 **Structural Ambiguity** 或 **Morphological Ambiguity**，再按回車。助手按介面語言說明不同讀法，保留當前樹。選擇技能本身不會發出請求。單獨傳送編輯技能可修正明確錯誤，只有原文時可用解析技能建樹。需要限定問題或指定回覆語言時，再補充說明。
- **助手設定 → 產生後自動審查**預設關閉，僅對當前開啟的頁面生效。手動提交普通單詞、句子或短語並生成成功後觸發一次只讀審查。輸入、拖動、切模式和匯入不會自動呼叫。自動和手動審查都保留原樹。可讀的意見會顯示在對話裡，只有透過校驗的修改建議才有採用按鈕。
- 在助手對話方塊中提交請求時，所選 API 服務商或外部 Agent 會收到原文、當前樹、選中位置、分析配置、任務指引、待處理選項和近期對話等資訊。選區限制寫入範圍，分析仍可參考整樹。大樹優先傳送選中節點、祖先和鄰近節點，必要時補取一次區域性內容。轉換前的底稿不隨當前樹傳送。請勿在輸入、樹或自定義指引中放入憑據。
- 助手會核對樹的連線、原詞或詞序、引用、當前理論的硬性規則以及請求時的草稿狀態。資料錯誤和明確衝突會阻止寫入。需要語境、可選分析和純標註差異留給審查。停止、失敗、過期回覆和越界操作均不會覆蓋當前編輯。工具引數有誤時，助手最多自動請求一次修正。只讀審查可以改用同一模型的文字回答。若連線中斷或請求超時，確認當前內容後可點**重試**。

## 儲存、遷移和匯出 {#保存迁移和导出}

- 草稿、選中節點、對話歷史和撤銷記錄按本機檔案及作品區分。每段對話保留最近 20 條訊息。重新整理後按容量恢復最近最多 10 步撤銷和 10 步重做。未命名的草稿及會話僅儲存在本機。檔案備份不含對話。
- 用**儲存**給每種分析命名，在歷史記錄裡重新開啟。不同候選請用不同的名稱。命名快照隨查詢歷史同步，也包含在檔案 ZIP 中。已儲存的對話隨學習記錄同步。在另一臺裝置上開啟同一份命名快照，再點**對話歷史**選擇要繼續的對話。同步只保留對話文字和變更摘要，無法重放原來的修改操作。舊句法樹缺少分析欄位時按英語句法樹讀取，保留樹形和節點。
- **複製文字**只複製樹的正文。依存樹使用逐行文字，其他樹使用帶標籤的方括號。排版用的同名節點自動編號不會寫進文字。顯示移位箭頭時，短語移位所需的共指標會保留，即使畫布上隱藏了這些下標。輸入時直接貼上一棵樹，不加說明行。需要保留樹形、理論和顯示設定時，請使用 JSON。
- 匯出時，過長的預設檔名會自動縮短並附上短碼。儲存前可以改名，樹的內容會完整保留。
- 在**匯出**中點選檔名旁的副檔名，選擇 **LaTeX**。**下載**會生成可用 XeLaTeX 編譯的獨立 `.tex` 檔案。**複製 LaTeX 程式碼**只複製樹形環境。貼上到論文時，按程式碼首行選擇導言區所需的宏包。含多種文字時，請一併沿用下載檔案中的字型和文字方向設定。
- 在 LaTeXiT 直接開啟下載的 `.tex` 檔案，選擇 **Text**。若要手動貼上，先將**複製導言區**的內容附加至 **Show preamble**，再將樹形程式碼貼到正文。若字型或文字方向有誤，請將編譯器切換為 XeLaTeX。
- 26 種分析語言都可在完整的 TeX Live 中編譯。建議使用 XeLaTeX 或 LuaLaTeX。為了相容於 pdfLaTeX，瀏覽器會將部分文字的字形和可搜尋文字寫入導言區。修改標籤後請重新下載，或重新複製導言區和正文。若瀏覽器禁止讀取畫布，請使用 XeLaTeX 或 LuaLaTeX。

  | 複製的環境 | 論文導言區 |
  | --- | --- |
  | `\begin{forest}` | `\usepackage{forest}` `\useforestlibrary*{linguistics}` |
  | `\begin{dependency}` | `\usepackage{tikz-dependency}` |
  | `\begin{tikzpicture}` | `\usepackage{tikz}` |

- LaTeX 保留當前顯示設定和已展開的形態註釋。節點中的上下標按排版標記處理，其餘文字會轉義。顯示移位箭頭、多層依存弧線或多個分支關係名時，匯出會用 TikZ 座標保留連線的層次和方向。自定義顏色、字型、字號、對齊、層間距、三角形或末端連線時也會使用 TikZ。特別深或寬的樹會自動縮放。
- 需要往返編輯時匯出 **JSON**，將檔案內容貼上到原輸入框並按回車即可重新開啟。JSON 保留節點 ID、層級、詞類、註釋、關聯、分析約定、樹的理論和顯示設定。轉換後的 JSON 還可能含轉換前的底稿，分享前請一併檢查。檔案不包含對話和金鑰。括號只表示標籤與層級，不能儲存全部屬性。SVG、PNG、WebP、JPEG 和 PDF 用於展示。大樹建議使用 SVG。
- 單樹上限為 5,000 個節點、1,000 層深度，單個節點標籤最多 200 字元。很長的原文或註釋可能超過助手上下文或本機草稿容量。遇到容量提示時請先匯出 JSON。

## 理論參考 {#理论参考}

[Essentials of Linguistics 的 X′ 章節](https://ecampusontario.pressbooks.pub/essentialsoflinguistics2/chapter/x-bar-theory-introduction/)說明中心語與投射，[成分測試章節](https://ecampusontario.pressbooks.pub/essentialsoflinguistics2/chapter/identifying-phrases-constituency-tests/)說明如何交叉驗證成分邊界。DP 分析可參閱 [Abney 的名詞短語研究](https://dspace.mit.edu/bitstream/handle/1721.1/14638/18147826-MIT.pdf#page=3)。移位、選擇關係、提升與控制可對照 [MIT 句法學講義](https://ocw.mit.edu/courses/24-902-language-and-its-structure-ii-syntax-fall-2003/pages/lecture-notes/)。關於 Merge 與 Agree 的一種分析見 [Minimalist Inquiries 課程講義](https://ocw.mit.edu/courses/24-952-advanced-syntax-spring-2007/9f8a608c5dbdebc17fad85a6031e7429_minimalist_hdt.pdf)。

形態模型的區分可對照 [Hockett 的語法描寫模型](https://babel.ucsc.edu/~hank/Hockett.pdf#page=1)和 [Introducing Morphology 的理論討論](https://www.cambridge.org/highereducation/books/introducing-morphology/301B4B3CEB4045756E2112603B719426/theoretical-challenges/D15CDE4D340350614F619B5B31D588A2)。分散式形態學可參閱 [Embick 與 Noyer 的句法和形態介面論述](https://academic.oup.com/edited-volume/28175/chapter-abstract/213049359)及 [Marantz 關於詞彙插入和阻斷的講義](https://web.mit.edu/marantz/Public/StonyBrook/MarantzBlckngHO.pdf)。
