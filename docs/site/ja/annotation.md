---
title: "ローカルコーパスの文分割とアノテーション"
description: "各工程で使うモデルを特定し、文境界、品詞、依存関係を文脈に沿って確認してから採用した文章を統合します。"
---

文の境界、品詞（POS）、依存関係を文脈に照らして確認してください。タグだけでは、誤答選択肢としての妥当性や学習者のレベルは判断できません。

[モデルのリリース情報](https://github.com/explosion/spacy-models/releases/tag/en_core_web_sm-3.8.0)では、[互換性メタデータ](https://raw.githubusercontent.com/explosion/spacy-models/master/meta/en_core_web_sm-3.8.0.json)に対応する spaCy のバージョン範囲が示されています。ライブラリ、モデル、訓練データの出典に関する各注意書きも、このファイルと一緒に保管してください。

指定されたバージョンの spaCyおよび公式モデル Wheel を使用して、分離された環境で再現してください。インストールされたパッケージ一覧は private/corpus/spoken/nlp-environment.txt です。プロジェクトのルートから実行してください。

```sh
private/nlp-env/bin/python scripts/annotate-corpus.py private/corpus/spoken/processed.json private/corpus/spoken/nlp-annotations.jsonl --self-check
```

新しい出力パスを使用します。モデルと付随する注釈ファイルは非公開のまま保管します。オフセットの計算に使った正規化済みの表示テキストをそのまま保持します。

## 最終的な本文の統合 {#final-passage-integration}

テキストを変更したら、各文章の最終稿に改めて注釈を付けてください。メタデータを取り込む前に、オフセット、原資料の権利、編集上の用途を確認します。録音の識別情報、出典表記、品質上の理由による保留状態を維持してください。[範囲テスト](../../../tests/reading-annotations.test.ts)
