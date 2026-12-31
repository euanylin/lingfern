---
title: "馬來語與印尼語的形態詞典"
description: "介紹 MALINDO Morph 和 Wordnet Bahasa 的整合方式，說明分析兩種語言的詞綴、重疊詞與歧義時的限制。"
---

Lingfern 貢獻者根據以下資料編製了共用詞典 `content/morphology-malindo.json`。改編後的資料採用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 授權，並附[完整條款](../../../public/licenses/lingfern/CC-BY-4.0.txt)及 Wordnet Bahasa 的著作權與授權聲明。再次散布時請保留姓名標示、註明修改內容，並附上適用的聲明。

## 來源與改動 {#sources-and-changes}

- [MALINDO Morph（2024 年版）](https://github.com/matbahasa/MALINDO_Morph/tree/e3ab07c435343d39d6ab3cb87cd9ba57c27f49d3)由 Hiroki Nomoto、Hannah Choi、David Moeljadi 和 Francis Bond 編製，詳見[專案文件與 CC BY 4.0 授權聲明](https://github.com/matbahasa/MALINDO_Morph/blob/e3ab07c435343d39d6ab3cb87cd9ba57c27f49d3/readme.md)。另可參閱四人於 2018 年發表的 *MALINDO Morph* 論文及 Nomoto 於 2020 年發表的 [Towards genuine stemming and lemmatization in Malay/Indonesian](https://www.anlp.jp/proceedings/annual_meeting/2020/pdf_dir/F4-3.pdf)。
- [Wordnet Bahasa](https://github.com/omwn/omw-data/tree/406bf83b3c507a3d1f26e88252d5d66893fd36bf/wns/msa) 來自 Open Multilingual Wordnet，著作權歸 Francis Bond 及貢獻者所有（2011–2015）。[MIT 原始授權聲明](../../../public/licenses/malindo-morphology/Wordnet-Bahasa-MIT.txt)列出所有著作權人。Lingfern 分別依據印尼語和標準馬來語的詞元欄位判斷詞的語言歸屬和詞類，不收錄釋義。
- Lingfern 從 Kamus、Leipzig、Frogstory-David 和 Melayu-Standard-Lisan 中選取 MALINDO 已核對的記錄（`cc` 和 `ec`），篩選拼寫和支援的分析，把詞形、詞族與兩部詞典對照，再應用拼寫和詞類規則。每條路徑都要還原出實際詞形。相同路徑合併後再壓縮。來源編號指出每條路徑的依據，可能對應主動式，也可能對應生成詞形所依附的基礎形式。
- 及物詞幹可能同時支持裸詞形和被動式。兩種語言中部分能產性較強的詞尾以較低信心度保留。查詢時，分析器會核對已知名詞的規則重疊、附著代詞和小品詞是否有合適的依附形式。Lingfern 負責生成結構樹、排序、處理拼寫變化、確定語言偏好並給出解釋。同形詞、詞彙化形式、口語、詞典缺漏和附著歧義都可能需要手動選擇。

## 離線重新構建 {#offline-rebuild}

使用專案指定的 Node.js 版本。依照 `scripts/morphology-malindo-sources.json` 中固定的網址下載 `malindo_dic_2024.tsv`、`wn-data-ind.tab`、`wn-data-zsm.tab`，將三個檔案原樣儲存在同一目錄，保留原始檔名。在儲存庫根目錄執行 `node scripts/morphology-malindo.mjs /path/to/files --check`，將指令中的目錄換成實際路徑，即可驗證雜湊值並核對重建結果與儲存庫版本是否逐位元組一致。省略 `--check` 可重新產生套件。編譯和分析均可離線完成。

選用的外部評測還會讀取由 Clara Vania、Totok Suhardijanto 和 Zahroh Nuriah 標註的 [UniMorph Indonesian](https://github.com/unimorph/ind)。這份資料不參與建置，也不包含在發布的詞典中。
