---
title: "オフライン用のコミュニティ教材 ZIP の作成"
description: "提供者向けに、出典、利用条件、著作者の確認から教材のパッケージ化、話題別の読解・音声データの検証までを説明します。"
---

## ZIP ファイルのインストール {#installing-a-zip}

[資料室](https://lingfern.com/library)で **リソースインポート → ZIPインポート** を選択します。一度に100個のアーカイブを選択できます。Lingfernはファイル数および100MiBあたりのファイルサイズ制限を確認した後、1ファイルずつ検証・インストールします。後続のファイルが失敗した場合または中止した場合でも、完了したインストールは利用可能です。インストール数を確認し、欠損しているパッケージのみを再実行してください。

| もしかすると | どこで使うか |
| --- | --- |
| トピックまたはコミュニティレッスン ZIP | 使用するレッスンを用いるプロファイルにオリジナルファイルをインポートします。復元用にZIPファイルを保存してください。 |
| 現在の公開ダウンロードカタログから取得したZIPファイル | 再パッケージ化せずにインポートします。ブラウザはアーカイブをカタログと比較し、個々のファイルを検証します。インストールされたパブリックリソースは、そのブラウザ内のプロファイル間で共有されます。 |
| **直接ダウンロードのみ、ZIPありなし** | **オフライン教材** の中から選択し、**ダウンロード** を選んでください。これには AJ-BERT、Stanza パッケージの両方および Hol-CCG が含まれます。 |
| プロフィール、執筆またはコンパニオンアーカイブ | それぞれ [バックアップ](../../../README.md#readme-backup)、[執筆](../../../docs/writing.md#storage-and-exchange) または [補助エディタ](../../../docs/growth.md) で復元します。 |

## コミュニティ教材の ZIP を作る {#building-a-community-lesson-zip}

[tested package example](../../../tests/communityPack.test.ts)および[lesson schema](../../../src/shared/content.ts)を使用してください。ファイルをアーカイブのルートに配置してください。UTF-8 JSONを使用し、通常のストレージまたは圧縮されたエントリ、ディレクトリのラッピングは行わないでください。 [validator](../../../src/data/communityPack.ts) は最大 2,000 個の項目と 300 MiB の展開サイズをサポートします。

| ファイル | 必要な内容 |
| --- | --- |
| `manifest.json` | `format` は `lingfern-community-content`、`version` は `1` で、`language` は `en` です。 `id` を 1–64 の小文字、数字、ハイフンから構成し、文字または数字で始まる文字列を提供してください。授業の目標 `levels` と、全授業での合計 `materialCount` を示してください。 `files`で、すべての他のパスをその展開された`bytes`および小文字の16進数`sha256`にマップする。 |
| `sources.json` | ユニークなIDを持つ 1–100 のソースをリストアップします。それぞれは `id`、`title`、`author`、`license` および `attribution` を必要とする。 HTTPSを使用してオプションの `sourceUrl` を指定します。 |
| `lessons.json` | ユニークなIDを持つ最多50のレッスンと、合計で最多100のマテリアルを含む。各レッスンには有効な`sourceId`が必要であり、各マテリアルには`rootId`が必要である。空のレッスンリストを提供するには、検証された読み取りまたは発話コーパスを含むパッケージが必要である。 |
| オプション項目 | `dictionary.json` には、用語、定義、例、およびソースIDを含む最大1,000件の項目が含まれます。コンテンツ内のすべてのメディアファイルに対して参照を行い、ハッシュ値を一致させます。パス形式として`media/clip-1.mp3`または`media/map.png`を使用します。 |

インポーターは参照とメディアを確認し、インポートされた授業をドラフトとしてマークする。成功したインポートはファイルの互換性のみを確立する。ソースの権限および指導の適切性は別途確認する。以下に、特別なコーパスフォーマットおよびその必要な通知について説明する。

## リーディングとリスニングの教材をテーマ別にダウンロードする {#reading-and-listening-topic-downloads}

[corpus guide](../../../content/corpus/README.md)に定められた証拠を保持してください。変更された参照パッケージを再構築する前に、サポートされているクライアントがまだ使用している以前のバージョンを[保持リスト](../../../content/retained-resource-packs.json)に追加してください。`npm run corpus:rebuild-packs`を使用して確認済みの入力から再構築および検証を行い、不要なアーカイブを削除します。

ZIPのバイトが変更された場合、新しいバージョン付きのURLを使用してください。正確なリソースとカタログをステージングするには、[リリースルービック](../../../docs/release-runbook.md)を参照してください。

### パッケージの入力ファイルを再現する {#reproducing-package-inputs}

[教材コンテキストのパッケージ作成ツール](../../../scripts/teaching-source-packs.mjs)を `private/corpus/teaching-contexts/inputs.json` とともに使います。[トピックの拡張](../../../scripts/topic-expansion-packs.mjs)では原資料、復元した音声、クレジット、対応付け、[確認記録](../../../docs/history/README.md)をプロジェクトのスナップショットと分けて保管します。再構築前に `--check` で入力を確認してください。

大量の入力セットの場合、その検証済みエクスポートディレクトリと保持されたシャード数を代入します。生成されたバイト数を、利用可能なパッケージの証拠と比較します。

```sh
CORPUS_BULK_EXPORT=/path/to/verified/export
RETAINED_READING_SHARDS=8
node scripts/topic-expansion-packs.mjs \
  "$CORPUS_BULK_EXPORT/reading-complete" "$CORPUS_BULK_EXPORT/reading-reviewed" \
  "$CORPUS_BULK_EXPORT/listening-recovered" --append-after="$RETAINED_READING_SHARDS" --bulk-reading \
  --listening-review="$CORPUS_BULK_EXPORT/listening-adjudication.json" --check
```

## テーマ別パッケージの構成 {#topic-package-structure}

[読み取り記録](../../../src/core/corpus.ts) · [聴取記録](../../../src/core/spokenCorpus.ts) · [ZIP検証](../../../src/data/zip.ts) · [パッケージ検証](../../../src/data/communityPack.ts) · [カタログ](../../../src/shared/resourceCatalogue.ts)

引用を別々に保持し、記録ごとに基本的な仕事の性質を維持する。出典権、音声品質および質問への対応は独立した判断である。レビュー報告書および保持された資料は、元の範囲で保持される。学習者プロフィールの復元後に回復のために元のZIPファイルを保持する。

## 参考資料 {#reference-resources}

[公開リソースバリデーター](../../../src/data/resourcePack.ts) は、指定されたグループおよびバージョンの現在の `lingfern-public-resources` アーカイブを受付します。制限は 20 MiB（圧縮済み）および 40 MiB（展開済み）です。 [実行時カタログ](../../../public/resources/catalogue.json) で、`downloads.packs` にダウンロード可能な ZIP ファイル、`offline.groups` に個別ファイルリスト、`sources.packs` にトピックパッケージが確認できます。過去のクライアント用の保持パッケージは、現在のカタログからインストール可能とは限りません。

[ダウンロードとZIPインポート](../../../README.md#readme-offline) · [文法モデル](../../../README.md#readme-syntax-tree) · [モデル再構築](../../../scripts/tree-neural/README.md) · [パッカー](../../../scripts/resource-packs.mjs)
