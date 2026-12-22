---
title: "馬來語和印尼語的形態分析"
description: "檢視馬來語和印度尼西亞語共用的詞彙資料，以及各自的分析限制。"
---

Lingfern 專案貢獻者從以下來源改編了共享詞典 `content/morphology-malindo.json`。改編後的資料提供於 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)，附帶 [完整條款](../../../public/licenses/lingfern/CC-BY-4.0.txt) 以及 Wordnet Bahasa 的版權和許可通知。保留這些署名，識別修改部分，並在重新分發時包含相應的通知。

## 來源與改動 {#sources-and-changes}

- [MALINDO Morph · 2024](https://github.com/matbahasa/MALINDO_Morph/tree/e3ab07c435343d39d6ab3cb87cd9ba57c27f49d3), Hiroki Nomoto, Hannah Choi, David Moeljadi & Francis Bond. [專案文件與許可宣告 · CC BY 4.0](https://github.com/matbahasa/MALINDO_Morph/blob/e3ab07c435343d39d6ab3cb87cd9ba57c27f49d3/readme.md). Nomoto et al. (2018), *MALINDO Morph*. Nomoto (2020), [Towards genuine stemming and lemmatization in Malay/Indonesian](https://www.anlp.jp/proceedings/annual_meeting/2020/pdf_dir/F4-3.pdf).
- [Wordnet Bahasa](https://github.com/omwn/omw-data/tree/406bf83b3c507a3d1f26e88252d5d66893fd36bf/wns/msa) 來自 Open Multilingual Wordnet，版權歸 Francis Bond 及貢獻者所有（2011–2015）。[MIT 原始宣告](../../../public/licenses/malindo-morphology/Wordnet-Bahasa-MIT.txt)列出了全部版權人。印尼語和標準馬來語的詞元欄位分別為語言歸屬和詞類提供依據，未收錄釋義。
- Lingfern 從 Kamus、Leipzig、Frogstory-David 和 Melayu-Standard-Lisan 中選擇已驗證的 MALINDO 行（`cc` 和 `ec`）。它過濾拼寫和不支援的分析，將形式和語系與兩個詞典進行匹配，應用拼寫和類別規則，透過重建其表面形式來檢查每條路徑，合併相同的路徑，並壓縮最終結果。源ID標識了路徑的證據。一個ID可以指代生成形式的主動形式或底層宿主形式。
- 一個及物動詞詞幹可以許可一個裸形和一個被動形式。一些有產的詞尾在兩種語言之間保留時置信度較低。已知名詞的定期重複以及附帶的代詞或助詞會 在查詢時與許可的宿主進行比對。 Lingfern 提供生成的句法樹、排序、拼寫變更、語言偏好及解釋。重疊拼寫、詞形化形式、口語表達、字典不完整以及依附關係不確定的情況可能需要人工判斷。

## 離線重新構建 {#offline-rebuild}

使用專案指定的 Node.js 版本。從固定 URL 中儲存 `malindo_dic_2024.tsv`、`wn-data-ind.tab` 和 `wn-data-zsm.tab` 的精確位元組內容，並將其儲存到 `scripts/morphology-malindo-sources.json` 中，檔名分別為這些檔案。在倉庫根目錄執行 `node scripts/morphology-malindo.mjs /path/to/files --check` 以驗證雜湊值並重現檢出的位元組內容。省略 `--check` 以重新生成包。在編譯或分析過程中不會使用網路。

可選外部評估所用的標註資料 · [UniMorph Indonesian](https://github.com/unimorph/ind) · Clara Vania, Totok Suhardijanto & Zahroh Nuriah. 不參與構建，也不包含在分發的詞典中。
