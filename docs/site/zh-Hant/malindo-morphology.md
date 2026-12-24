---
title: "馬來語與印尼語的形態詞典"
description: "介紹 MALINDO Morph 和 Wordnet Bahasa 的整合方式，說明分析兩種語言的詞綴、重疊詞與歧義時的限制。"
---

Lingfern 貢獻者根據以下資料編製了共用詞典 `content/morphology-malindo.json`。改編後的資料採用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 授權，並附[完整條款](../../../public/licenses/lingfern/CC-BY-4.0.txt)及 Wordnet Bahasa 的著作權與授權聲明。再次散布時請保留姓名標示、註明修改內容，並附上適用的聲明。

## 來源與改動 {#sources-and-changes}

- [MALINDO Morph（2024 年版）](https://github.com/matbahasa/MALINDO_Morph/tree/e3ab07c435343d39d6ab3cb87cd9ba57c27f49d3)由 Hiroki Nomoto、Hannah Choi、David Moeljadi 和 Francis Bond 編製，詳見[專案文件與 CC BY 4.0 授權聲明](https://github.com/matbahasa/MALINDO_Morph/blob/e3ab07c435343d39d6ab3cb87cd9ba57c27f49d3/readme.md)。另可參閱四人於 2018 年發表的 *MALINDO Morph* 論文及 Nomoto 於 2020 年發表的 [Towards genuine stemming and lemmatization in Malay/Indonesian](https://www.anlp.jp/proceedings/annual_meeting/2020/pdf_dir/F4-3.pdf)。
- [Wordnet Bahasa](https://github.com/omwn/omw-data/tree/406bf83b3c507a3d1f26e88252d5d66893fd36bf/wns/msa) 來自 Open Multilingual Wordnet，版權歸 Francis Bond 及貢獻者所有（2011–2015）。[MIT 原始宣告](../../../public/licenses/malindo-morphology/Wordnet-Bahasa-MIT.txt)列出了全部版權人。印尼語和標準馬來語的詞元欄位分別為語言歸屬和詞類提供依據，未收錄釋義。
- Lingfern 從 Kamus、Leipzig、Frogstory-David 和 Melayu-Standard-Lisan 中選取已經核對的 MALINDO 詞條（`cc` 和 `ec`）。先剔除拼寫不合要求的詞形和不支援的分析，再將詞形、詞族與兩部詞典比對。套用拼寫和詞類規則後，逐一還原詞形，驗證每條分析路徑，最後合併相同的路徑並壓縮結果。來源編號可用來追溯分析依據，可能指向主動形式，也可能指向衍生形式所附著的基礎詞。
- 同一個及物動詞詞幹可能對應無詞綴形式和被動形式。兩種語言中部分能產性較高的詞尾也會保留，但分析結果的可信度較低。查詢時，系統會核對已知名詞的規則重疊形式，以及代名詞或助詞能否附著在相應的詞上。Lingfern 據此產生形態樹，排列候選結果，並說明拼寫變化、語言偏好和分析依據。遇到同形詞、詞彙化形式、口語表達、詞典缺漏或附著關係不明的情況，可能需要手動選擇。

## 離線重新構建 {#offline-rebuild}

使用專案指定的 Node.js 版本。依照 `scripts/morphology-malindo-sources.json` 中固定的網址下載 `malindo_dic_2024.tsv`、`wn-data-ind.tab`、`wn-data-zsm.tab`，將三個檔案原樣儲存在同一目錄，保留原始檔名。在儲存庫根目錄執行 `node scripts/morphology-malindo.mjs /path/to/files --check`，將指令中的目錄換成實際路徑，即可驗證雜湊值並核對重建結果與儲存庫版本是否逐位元組一致。省略 `--check` 可重新產生套件。編譯和分析均可離線完成。

選用的外部評測還會讀取由 Clara Vania、Totok Suhardijanto 和 Zahroh Nuriah 標註的 [UniMorph Indonesian](https://github.com/unimorph/ind)。這份資料不參與建置，也不包含在發布的詞典中。
