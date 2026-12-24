---
title: "応用言語学の研究スキルとブラウザー向けの改変"
description: "執筆機能に組み込まれた研究スキルについて、元の版、再現方法、改変点、著作者と利用条件をたどれます。"
---

このブラウザ用のアダプテーションは、Euanの[アップストリームコミット 03d44e3](https://github.com/euanylin/applied-linguistics-research-skill-pack/tree/03d44e3b5fc80066862146d348650270cdda707a)を使用しています。アップストリームの素材は元の利用規約を保持しています。Lingfernライセンスはこれを再ライセンスしていません。

ソースを再現するには、そのコミットのクリーンなチェックアウトで `python3 scripts/build_skill_pack.py` を実行し、その後 `python3 tests/verify_package.py --archive outputs/distribution/applied-linguistics-skills.pyz` を実行します。インストーラーの SHA-256 は `680357273c093c854a245f291467c61a79dc4aec4e379a2b75385bc25f2b0076` です。

- 13 の項目はインストーラーのスキル名と説明を使用します。ブラウザの指示では、ローカルシェルコマンドをタスクガイドに置き換えて、`scripts/decisions.py`（`TASKS`）からのレビュー次元を適用します。保存されたスキルIDを維持するために、Lingfernの登録順序を保持します。
- 参照はプロジェクトガイドと`AXES`、`CONTRASTS`、および`scripts/writing_rules.py`のセクションと対応する抽象のチェックを組み合わせています。このモデルは、提供されたテキストにそれらを適用します。ブラウザではPythonのチェックが実行されません。
- ジャーナルファイルは`payload/journals/*.json`における5つの部分的なルールセットを表している。各ルールのカテゴリ、ソース、日付、適用範囲、および検証ステータスは更新時に保持される。スナップショットは現在の準拠を確立することはできない。
