---
title: "寫作中的應用語言學研究技能包"
description: "查閱應用語言學寫作技能的用途、改編內容和署名資訊。"
---

此瀏覽器適配使用了Euan的[上游提交 03d44e3](https://github.com/euanylin/applied-linguistics-research-skill-pack/tree/03d44e3b5fc80066862146d348650270cdda707a)。上游材料保留其原始條款。Lingfern許可證並未重新授權該材料。

要重現原始碼，請在該提交的乾淨檢出版本中執行 `python3 scripts/build_skill_pack.py`，然後執行 `python3 tests/verify_package.py --archive outputs/distribution/applied-linguistics-skills.pyz`。安裝程式的 SHA-256 為 `680357273c093c854a245f291467c61a79dc4aec4e379a2b75385bc25f2b0076`。

- 13 條目使用安裝程式中的技能名稱和描述。其瀏覽器說明將本地 shell 命令替換為任務指導，並採用 `scripts/decisions.py`（`TASKS`）中的評審維度。保持現有的 Lingfern 註冊順序，以保留已儲存的技能 ID。
- 引用材料結合了專案指導、`AXES`、`CONTRASTS` 以及來自 `scripts/writing_rules.py` 的章節和配對摘要檢查。該模型將這些內容應用於提供的文字。瀏覽器不執行 Python 檢查。
- 期刊檔案代表了`payload/journals/*.json`中的五個部分規則集。在更新時，需保留每個規則的類別、來源、日期、適用性及驗證狀態。快照無法確立當前的合規性。
