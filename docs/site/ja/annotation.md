---
title: "ローカルコーパスの文分割とアノテーション"
description: "各工程で使うモデルを特定し、文境界、品詞、依存関係を文脈に沿って確認してから採用した文章を統合します。"
---

文の境界、品詞（POS）および依存関係を文脈において検証する。単一のタグだけでは、誤解を生じる誘導または学習者のレベルを確立することはできない。

[モデル使用許可書](https://github.com/explosion/spacy-models/releases/tag/en_core_web_sm-3.8.0)では、[互換性メタデータ](https://raw.githubusercontent.com/explosion/spacy-models/master/meta/en_core_web_sm-3.8.0.json)に、必要とされるspacyのバージョンが指定されています。このファイルと共に、個別のライブラリ、モデル、トレーニングソースに関する情報も保持しておきましょう。

ピンされた spaCy バージョンおよび公式モデル Wheel を使用して、分離された環境で再現してください。インストールされたパッケージ一覧は private/corpus/spoken/nlp-environment.txt です。プロジェクトのルートから実行してください。

```sh
private/nlp-env/bin/python scripts/annotate-corpus.py private/corpus/spoken/processed.json private/corpus/spoken/nlp-annotations.jsonl --self-check
```

新しい出力パスを使用します。モデルおよびサイドカーファイルはプライベートに保持します。オフセットを計算する際の正確な正常化された表示テキストを保持します。

## 最終的な本文の統合 {#final-passage-integration}

テキストの変更後、各最終段落を再注釈してください。オフセット、元データの権利、編集用途を確認の上、メタデータを承認してください。録音の識別情報、署名、品質保持を維持してください。[範囲テスト](../../../tests/reading-annotations.test.ts)
