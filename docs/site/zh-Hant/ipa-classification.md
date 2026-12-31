---
title: "IPA 音位表、音素表與地區發音"
description: "說明 13 種語言的音系表如何選定代表性發音、區分音位和實際讀音，以及跨語言比較和例詞錄音的適用範圍。"
---

在**資料庫 → 查詢資料**中開啟[IPA 發音表](https://lingfern.com/library/ipa)。這裡有 13 種語言的音系表，對應 14 種介面語言。簡體中文和繁體中文共用一份普通話音系表。

## 比較不同語言 {#comparing-languages}

兩個語言選單都按英文名稱的字母順序排列，與設定頁一致。普通話在 Chinese 的位置只列一次，簡繁體共用。先選的是主要語言，後選的是對照語言，詳情中的欄位也按此順序排列。

簡易版按條目的作用分組，展示一種語言變體。詳細版在發音表中標出同一批條目。再選一種語言，就可以對照兩者的分析。清除主要語言後，對照語言會成為主要語言。兩項都清除即可檢視 IPA 參考表。參考表用 [t͡s] 和 [k͡p] 演示連音線。此時點符號只播放示範錄音，詳情面板保持關閉。即使在詳細版中清空了選擇，簡易版仍記得原來的主要語言。在簡易版中更換主要語言會退出參考模式。如果原來的對照語言與新主要語言不同，系統會保留它。

實線圈表示主要語言，虛線圈表示對照語言。雙圈表示兩種語言的列表都含有**同一個符號**。該符號在兩種語言中的實際發音和音系地位仍可能不同。選擇**僅音位**，每種語言只圈出當前分析中的母音和子音音位，包括借詞音位。選擇**全部符號**可圈出所選語言的所有條目，選擇**不圈選**可隱藏標記圈。三種模式下都能檢視圖表和示例，播放錄音。

選擇器會根據已選內容調整寬度。勾選或取消語言時，選單會留在原處。如果再選第三種語言，介面會短暫提示數量上限，保留前兩項。[圖表設定](../../../src/app/useIpaPreferences.ts)依使用者檔案儲存在本機的 IndexedDB 中。預設選擇英語並顯示標記圈。切換介面語言會保留當前選擇。詳細版圖表中的標題、座標軸、類別名稱和說明始終用英語顯示。語言選擇、主要語言和對照語言的標記、詳情中的語音分類及錄音是否可用的提示都跟隨介面語言。

## 怎樣看各語言的音系表 {#reading-the-inventories}

[音系表的資料轉換模組](../../../src/app/ipaInventories.ts)將經過校驗的[英語條目](../../../public/ipa/entries.json)與其他語言的資料合併。兩種檢視都用**音位 / /** 和**音素 [ ]** 作為圖例。簡易版將音位變體列在音素一欄。在詳細版中，*tap*（閃音）和 *nasal*（鼻音）等類別描述的是音素的發音方式。兩個音是否構成音位對立，取決於具體的語言變體。參見 [Essentials of Linguistics 第 4.1 節](https://ecampusontario.pressbooks.pub/essentialsoflinguistics2/chapter/4-1-phonemes-and-allophones/)。

| 符號說明 | 含義 | 示例 |
| --- | --- | --- |
| / / | 音系形式。在音位欄中，即使一個條目由多個字元寫成，它也只代表一個有區別作用的單位。 | 普通話「鸡」和「七」的聲母 /t͡ɕ/ 和 /t͡ɕʰ/ |
| [ ] | 音素、音段序列或音高曲線的語音轉寫。 | 普通話「诗」中的 [ɻ̩] 和「小」中的 [iau] |
| / / → [ ] | 示例中的一種可能讀法。箭頭左側也可以是音段序列或抽象單位。 | 英語 · *butter* /t/ → [ɾ], 德語 · *besser* /əʁ/ → [ɐ] |
| T3 → [˧˩˧] | 調類及其單字調的調形。即使母音和子音相同，聲調也可以區別詞義。 | 普通話「马」 *mǎ* |

選擇英語 /t/，在 *butter* 和 *button* 中聽它的兩種音位變體。再比較西班牙語 *pero* 的 /ɾ/ 和 *perro* 的 /r/。對照英語和西班牙語時，ɾ 預設有兩個圈。切換到**僅音位**後，只保留西班牙語的圈。[英國開放大學對西班牙語 r 音的說明](https://www.open.edu/openlearn/mod/oucontent/view.php?id=106240&section=_unit5.6.1)

詳情面板把部分錄音例詞放在一起對照。每組只相差一個音段，如 *tea* 與 *key*、鸡與七、[불、뿔 與 풀](https://www.korean-linguistics.com/wp-content/uploads/2020/08/0631_AATK_perception-of-three-way-contrast_NaYoung.pdf)、*avó* 與 *avô*、лук 與 люк、[डाल 與 ढाल](https://api.pageplace.de/preview/DT0400.9781317306580_A25638504/preview-9781317306580_A25638504.pdf)。英語清濁對照表按語音特徵配對。清濁對照表中的例詞不一定構成最小對立對。查詢歷史只儲存和顯示原始符號，不推斷語言，也不加轉寫括號。

表中統計的是**教學條目**，包括部分特定語境下的音素、借詞中的音和音段組合。條目總數不能用作音位總數。每個示例展示一種語言變體中的具體發音。表中只選取了部分受語境制約的讀法、長子音、滑音序列和較少見的借詞音。比較範圍限於音段和普通話單字調，不涉及變調、連續語流中的音變、音高重音和語調。

| 語言與模型 | 簡易版 / 詳細版 | 分析與來源 |
| --- | ---: | --- |
| 英語 · 通用美式 | 43 / 43 | 採用區分 LOT 和 THOUGHT、保留母音後 r 音的美式讀法。[重讀的 [ɝ] 和非重讀的 [ɚ]](https://nascl.rc.nau.edu/gramle-transcription/) 均按[耶魯大學的記音約定](https://documents.law.yale.edu/sites/default/files/pronunciation_notes_charis_sil_0.pdf) 寫作 /əɹ/。兩種檢視均在 41 個條目之外列出 /t/ 在特定語境中的讀音 [ɾ] 和 [ʔ]。 [美式英語的閃音化](https://sites.class.unt.edu/~leubank/chapter.two.pdf) · [*button* 中的聲門塞音](https://apling.engl.iastate.edu/wp-content/uploads/sites/221/2019/07/10th-Annual-PSLLT-Proceedings-FINAL.pdf#page=429) |
| 普通話 · 北京 | 53 / 53 | 採用[五母音分析](https://researchers.westernsydney.edu.au/files/94853159/uws_71052.pdf#page=119)，即 /i y u a ə/。中母音在「鹅」中讀作 [ɤ]。「儿」的 [ɚ] 僅作語音示例，不指定底層形式。成音節近音、滑音和複韻母也列出實際讀音。四個單字調的調形參照 [Lee & Zee](https://doi.org/10.1017/S0025100303001208)，包括先降後升的第三聲 [˧˩˧]。輕聲的調值隨語境變化。[中母音的分析方法](https://www.sciencedirect.com/science/article/pii/S0024384117302450) · [普通話母音與聲調](https://www.phonetik.uni-muenchen.de/studium/skripten/languagedemos/Demos/mandarin.html) |
| 日語 · 東京 | 37 / 37 | 五種母音音質都有長短對立。/N/ 和 /Q/ 分別表示撥音和促音，後者是長子音的第一拍。[ɴ] 是 /N/ 的一種讀法，[即使在話語末尾也有變體](https://www.cambridge.org/core/journals/journal-of-the-international-phonetic-association/article/production-of-the-utterancefinal-moraic-nasal-in-japanese-a-realtime-mri-study/560B70DE7334F30F54E18D0486785E66)。塞擦音分析參照 [Okada](https://doi.org/10.1017/S002510030000445X)。 [Ito、Kubozono 與 Mester 對長子音的討論](https://people.ucsc.edu/~ito/papers/2017_ito_kubozono_mester_geminate.pdf) |
| 韓語 · 首爾 | 48 / 48 | 七個單母音，ㅐ 和 ㅔ 合流，寬式記作 /e/。十組滑音序列單列。塞音和塞擦音分為松音、送氣音和緊音三組。在韻尾位置，部分對立會發生[中和](https://linguistics.berkeley.edu/PhonLab/documents/2015/Kang_dissertation_2015.pdf#page=47)。為 옷 中的 [t̚] 標出的底層形式僅適用於這個詞。 [Lee、Kim 與 Chung 第 2 節](https://www.isca-archive.org/interspeech_2022/lee22k_interspeech.pdf) · [首爾韓語子音](https://openscholar.uga.edu/record/26936/files/Lee_uga_0077E_16065.pdf) |
| 法語 · 巴黎 | 35 / 35 | 三個互相對立的鼻化母音。這一分析不單列 /œ̃/ 和 /ɑ/。詞末的 /ŋ/ 出現在借詞中。[Fougeron & Smith](https://doi.org/10.1017/S0025100300004874) |
| 西班牙語 · 西班牙中部 | 46 / 46 | 採用 distinción 和城市 yeísmo 的分析。/θ/ 與 /s/ 對立，合流後的硬顎音用 /ʝ/ 表示。母音之間的 [β̞ ð̞ ɣ̞] 是塞音讀成近音的例子。閃音與顫音對立。[Martínez-Celdrán、Fernández-Planas 與 Carrera-Sabaté](https://doi.org/10.1017/S0025100303001373) |
| 德語 · 德國北部標準音 | 46 / 46 | 保留長母音 /ɛː/ 的對立，並明確標出音長。在這一分析中，[ç] 和 [χ] 是 /x/ 在不同語境中的讀法。詞尾 -er 可母音化為 [ɐ]。塞擦音按音段組合展示。[Kohler](https://doi.org/10.1017/S0025100300004084) |
| 葡萄牙語 · 聖保羅 | 49 / 49 | 七個重讀口母音。鼻母音按母音加鼻韻尾 /N/ 分析，央母音用 [ɐ̃] 表示。強 r 音在本模型中有軟顎音讀法。高前母音前可出現 [tʃ dʒ]。[Barbosa & Albano](https://doi.org/10.1017/S0025100304001756) |
| 義大利語 · 中部標準音 | 37 / 37 | 七個重讀母音，/j w/ 單列。子音時長可以區別詞義。母音之間的 [ɾ] 是 /r/ 的一種讀法。[Rogers & d’Arcangeli](https://doi.org/10.1017/S0025100304001628) |
| 標準俄語 | 46 / 46 | 聖彼得堡的例子採用六母音分析。噝音系列記作 /ʂ ʐ t͡ɕ ɕː/，區分成對的顎化與非顎化子音，另列出部分母音弱化後的實際讀音。[Yanushevskaya & Bunčić](https://doi.org/10.1017/S0025100314000395) |
| 現代標準阿拉伯語 | 38 / 38 | ج 按塞擦音處理，ظ 為齒間音，خ 和 غ 為小舌音。四個強調音保留 ˤ 標記。母音有長短對立。長子音和兩個雙母音均作為完整條目列出。[Aljasser 與 Vitevitch，表 1–2](https://sll.ku.edu/sites/sll/files/images/PDFs/AljasserVitevitch.pdf) · [Thelwall & Sa’adeddin](https://doi.org/10.1017/S0025100300004266) |
| 標準印地語 · 印度北部 | 58 / 58 | 包括齒音和捲舌音兩個系列、送氣塞音和氣聲濁塞音、閃音、音長與鼻化。/æ/ 在英語借詞中處於音系邊緣。[Ohala](https://sail.usc.edu/~lgoldste/General_Phonetics/Final_Project/Hindi.pdf) · [Pandey，表 6](https://cse.iitk.ac.in/users/cs671/2015/resources/pandey-14_akshara-to-sound-rules-for-hindi.pdf) · [印地語例詞拼寫](https://docs.aws.amazon.com/polly/latest/dg/ph-table-hindi.html) |
| 標準印尼語 | 36 / 36 | 六個母音、三個詞根末尾的雙母音和部分閉音節變體。齒音 /t̪/ 與齒齦音 /d/ 在這一分析中構成對立。[ʔ] 是韻尾 /k/ 的一種讀法。借詞中的擦音另有標記。[Soderberg & Olson](https://doi.org/10.1017/S0025100308003320) |

## 音表與錄音的適用範圍 {#chart-and-recording-boundaries}

Fern Phonetic 採用 [Andika](https://software.sil.org/downloads/r/andika/Andika-7.000.zip) 的兩個本機 WOFF2 字型子集，遵循 [SIL Open Font License](../../../public/licenses/fern-phonetic/OFL.txt)。[字型處理指令碼](../../../scripts/subset-ipa-font.py)將基本字母和組合附加符號保留在同一字型中，讓瀏覽器能正確定位附加符號。

每個符號在對照表中只有一個位置。現有的 /tʃ dʒ/ 寫法省略了可選的連音線。沒有完全對應的基礎單元格時，按類別將發音列入母音、肺部氣流子音或聲調。所有語言的雙母音和捲舌母音都放在相同的分類行內。每一行都列出所選音系表中相關條目的並集。/pʰ/、/ɕː/、/t̪ʰ/ 和 /ɑ̃/ 等符號保留修飾符。ẽ 等附加符號的用例即使也出現在音系表中，仍作為示例保留。子音表中的空格表示未指定。陰影格子標記了被認為不可能的發音。

詳情面板頂部的符號只是標題。點圖表中的符號可播放錄音，點選語言列中的轉寫可聽該語言的示範。再點一次正在播放的音即可停止。例如，普通話和英語都用符號 ɚ。主要語言優先播放。選擇普通話列的 [ɚ]，再選擇英語列 /əɹ/ → 後的 [ɚ]。點選例詞，比較「儿」和 *father* 中的非重讀母音。

[音標錄音目錄](../../../public/ipa/full-sounds.json)將 126 個符號對應到 125 個檔案，英語的 ɝ 和 ɚ 共用一段示範。5 個雙母音和 2 個捲舌母音使用英語專用錄音，有明確標記，僅在選取英語時播放。其餘 119 項為通用 IPA 示範。部分子音帶有輔助母音，[ʜ] 和 [ʢ] 的錄音採用會厭顫音。英語教學條目共用到 39 段不同的例詞錄音。[其他錄音](../../../public/ipa/LANGUAGE_SOURCES.json)按語言、錄音類型和具體例詞或音值配對。每種語言各佔一列，錄音不同時分別提供播放按鈕。無障礙標籤會區分通用示範與特定語言的錄音。沒有錄音的條目會標明缺失，不會借用其他錄音。圖表讀取本機路徑。離線署名中保留了錄音名稱、貢獻者、授權連結、來源修訂識別碼、原檔的 SHA-1、本機檔案的 SHA-256 和剪輯說明。檔案校驗和播放測試無法逐一判斷發音或口音是否準確。

## 音訊與離線使用 {#audio-and-offline-use}

兩份小型圖表目錄會隨應用一起預快取。Service Worker 接管頁面後，即使離線且未安裝 IPA 音訊包，也能開啟圖表。安裝 IPA 資源包後可以離線播放全部隨包提供的錄音。如果目錄請求失敗，瀏覽器恢復聯網後會重試。手動重試會繞過過期的 HTTP 快取。切換語言會停止播放，並釋放之前的音訊源。滾動時，詳情面板仍固定在底部。

例詞按錄製時的速度播放。有些錄音是整個單詞，有些從短語中擷取了詞幹、音節或一組音段。例如，阿拉伯語動詞 عَلَّمَ 擷取自 فعلّمه，去掉了連詞和受詞代名詞。خُبْز 的讀音擷取自[阿拉伯語 FLEURS 測試集](https://huggingface.co/datasets/google/fleurs/blob/70bb2e84b976b7e960aa89f1c648e09c59f894dd/data/ar_eg/test.tsv)中的 الخبز。韓語 세 · 새 依次播放兩段錄音，分別標明來源。

部分發音示範帶有輔助母音、相鄰母音的一部分或長子音的閉塞段。目錄中有 114 段延長處理過的示範。其中一部分採用 [Praat 的重疊相加法](https://www.fon.hum.uva.nl/praat/manual/Sound__Lengthen__overlap-add____.html)，配合兩端漸變的[時長層](https://www.fon.hum.uva.nl/praat/manual/DurationTier.html)。另一部分沿用原始音高曲線，在濁音區間的相鄰週期之間插值。各段錄音的署名記錄列有處理方法和選區內的最大延長倍數。要判斷自然語速下的時長，請聽例詞錄音。

普通話 [uə] 和 [iu] 分別擷取「婚」和「胸」中鼻韻尾之前的介音和母音。每個示範與對應例詞採用同一段源錄音。延長片段時使用音高同步插值，並在 175 Hz 和 4.8 kHz 處濾波，以減弱低頻轟鳴和高頻嘶聲。這組參數只適用於這兩段濁音。對送氣和摩擦噪聲採用相同的濾波方式會掩蓋有用的語音線索。

六個示範音採用單獨降速的錄音副本，包括普通話「蛙」的 [ua]、日語「いい」的 /iː/、韓語 왜、예、와 的 [we]、[je]、[wa] 和西班牙語 hoy 的 [oi̯]。只有韓語 위 透過 `demonstrates` 與 [wi] 共用完整例詞錄音。

處理步驟可能包括高通和低通濾波、自適應頻譜降噪、靜音間隙衰減，以及在兩端做短暫的淡入淡出。處理說明中記錄了擷取的原始區間、淡入淡出、增益和播放餘量。[瀏覽器迴歸測試](../../../tests/browser/ipa-languages.spec.ts)將各段錄音按 10 毫秒分幀，統計與最響一幀的響度相差不超過 19 dB 的幀數，據此估算可聽時長，排除補入的靜音。測試還會檢查重複子音示範之間的靜音間隔，並測量 [uə] 和 [iu] 解碼後的低頻與高頻殘留。這些檢查用於補充聽辨測試。

普通話聲調示例分別擷取自 [Wolfdog 錄製的 *ma* 四聲](https://commons.wikimedia.org/wiki/File:FourMandarinTones.ogg)。在兩種檢視中，點選同一聲調的調形和例詞，播放的都是同一個片段。雖然資源包還包含「马」的獨立錄音，但第三聲示範與另外三個聲調採用同一位說話人的錄音。所有剪接點都位於靜音處。署名所列的原錄音按 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) 共享，節選沿用這份許可。

這裡列出的語言變體描述的是教學模型。各錄音提供的說話人所在地和方言資訊詳略不一。僅憑來源和聲學檢查，無法逐詞確認地區口音或語境中的具體讀法。來源衝突、指向不明或未經授權的錄音不收入目錄。

### 哪些音有錄音 {#recording-coverage}

可播放的發音示例覆蓋 **572 個教學條目**，共 **542 組不同的語言與示例組合**。這些條目涉及 223 個不同的 IPA 符號。每種語言分別統計，同一示例用於多個條目時只計一次。參考表中所有 113 個可互動符號也有發音示範。記音示例只供對照寫法。

各語言的錄音目錄包含 500 個例詞錄音和 172 個發音示範，其中包括四個聲調片段。加上 125 個基礎錄音和 39 個英語圖表示例，共有 836 個 MP3 檔案。為了讓已儲存的聽力練習仍能播放，離線包還保留了全部 39 個英語原始檔案，合計 875 個 MP3 檔案。[英語錄音署名](../../../public/ipa/SOURCES.json)中的 `playback` 欄位指向圖表使用的處理後副本。

| 語言 | 有錄音的示例數 / 不重複的示例總數 | 有發音示範的條目數 / 條目總數 |
| --- | ---: | ---: |
| 英語 | 41 / 41 | 43 / 43 |
| 普通話 | 53 / 53 | 53 / 53 |
| 日語 | 37 / 37 | 37 / 37 |
| 韓語 | 44 / 44 | 48 / 48 |
| 法語 | 34 / 34 | 35 / 35 |
| 西班牙語 | 41 / 41 | 46 / 46 |
| 德語 | 44 / 44 | 46 / 46 |
| 葡萄牙語 | 46 / 46 | 49 / 49 |
| 義大利語 | 35 / 35 | 37 / 37 |
| 俄語 | 43 / 43 | 46 / 46 |
| 阿拉伯語 | 36 / 36 | 38 / 38 |
| 印地語 | 53 / 53 | 58 / 58 |
| 印尼語 | 35 / 35 | 36 / 36 |

下表列出錄音署名中發音與例詞的部分對應關係。

| 語言 | 發音 | 錄音例詞 |
| --- | --- | --- |
| 義大利語 | /ɲ/ | [gnomi](https://en.wiktionary.org/wiki/gnomi)，*gnomo* 的複數 |
| 印地語 | /ʈ/ | [टोप](https://en.wiktionary.org/wiki/टोप) |
| 印地語 | /ɖʱ/ | [ढाल](https://en.wiktionary.org/wiki/ढाल)，與同一人朗讀的 डाल 對照 |
| 印地語 | [kː] | [मक्का](https://en.wiktionary.org/wiki/मक्का) |
| 印尼語 | /oj/ | [aboi](https://en.wiktionary.org/wiki/aboi) |

## 資料與署名 {#data-and-attribution}

要追溯一段錄音，請開啟[關於](https://lingfern.com/settings/about)。展開 **IPA chart demonstrations** 檢視參考表的錄音，展開 **English IPA word list** 檢視英語例詞，或展開 **Additional IPA recordings** 檢視其他語言的錄音。各條目都連結到來源，並列明貢獻者、許可條款和編輯內容。

- [分類](../../../src/app/fullIpa.ts) · [音系表與錄音](../../../tests/reference.test.ts) · [語言對比](../../../tests/browser/ipa-languages.spec.ts) · [播放與排版](../../../tests/browser/ipa-tables.spec.ts)
- 本頁分類改編自國際語音學會 2026 年的圖表，沿用 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) 許可。錄音和應用程式碼各自適用原有條款。可到[國際語音學會](https://www.internationalphoneticassociation.org/content/ipa-chart)檢視官方圖表和再利用條款。
- [音位錄音署名](../../../public/ipa/PHONEME_SOURCES.json)和[示例錄音署名](../../../public/ipa/SOURCES.json)逐個列出檔案的貢獻者、來源修訂記錄、雜湊值和許可證。錄音來自維基共享資源（Wikimedia Commons），包括署名為 Dvortygirl 的錄音。IPA 互動圖表是外部參考，其音訊另有使用條款。
- [各語言錄音署名](../../../public/ipa/LANGUAGE_SOURCES.json)逐段列出來源、說話人或專案、許可、原始和本地檔案的雜湊值及處理方式。如涉及壓縮包、節選或第二個來源，還會註明包內檔案、擷取範圍及第二個來源的署名。原始檔雜湊值對應壓縮包中的原始音訊檔案。應用程式只提供本機音訊。
- 例詞與示範的來源包括 [Wikimedia Commons 與 Lingua Libre](https://commons.wikimedia.org/wiki/Help:Lingua_Libre/Download_datasets)、[Shtooka 和其他 SWAC 錄音集](https://fsi-languages.yojik.eu/audiocollections/audiocollections.html)，以及 [Tofugu 與 WaniKani](https://github.com/tofugu/japanese-vocabulary-pronunciation-audio)。
- 其他錄音來自 [MLCommons 多語言口語詞庫](https://mlcommons.org/datasets/multilingual-spoken-words/)、[Google FLEURS](https://huggingface.co/datasets/google/fleurs)、[Multilingual LibriSpeech](https://www.openslr.org/94/) 和 [Digital Green](https://huggingface.co/datasets/DigiGreen/Agri_STT_Benchmarking_Dataset)。Mashael Muhanna 為 Storybooks Canada 朗讀了 [لِنَعُدَّ الحَيَوَانَاتِ](https://storybookscanada.ca/stories/ar/0327/) 和 [صغير الحمار](https://storybookscanada.ca/stories/ar/0201/)。
- 表格佈局參考了 [ipachart.com](https://www.ipachart.com/)。英語發音和轉寫的選擇參考了[劍橋詞典](https://dictionary.cambridge.org/us/help/phonetics)和[牛津詞典](https://www.oxfordlearnersdictionaries.com/about/english/pronunciation_english)。
