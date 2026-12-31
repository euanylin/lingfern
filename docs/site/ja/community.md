---
title: "オフライン用のコミュニティ教材 ZIP の作成"
description: "提供者向けに、出典、利用条件、著作者の確認から教材のパッケージ化、話題別の読解・音声データの検証までを説明します。"
---

## ZIP ファイルのインストール {#installing-a-zip}

[資料室](https://lingfern.com/library)で**教材をインポート → ZIPをインポート**を選びます。一度に選べるのは 100 ファイルまでで、上限は 1 ファイルあたり 100 MiB です。Lingfern は最初にファイル数とサイズを確認し、その後 1 件ずつ検証してインストールします。途中でキャンセルしたりエラーが起きたりしても、インストール済みの教材は残ります。完了件数を確認し、残りのファイルだけを再度選んでください。

| ファイルの種類 | 使い方 |
| --- | --- |
| トピック別教材やコミュニティレッスンの ZIP | レッスンを使うプロフィールに元のファイルを読み込みます。復元用に ZIP を保管してください。 |
| 現在の公開ダウンロードカタログから入手した ZIP | 圧縮し直さずに読み込みます。ブラウザーは ZIP をカタログと照合し、中のファイルも個別に検証します。インストールした公開リソースは同じブラウザーの各プロフィールで利用できます。 |
| **直接ダウンロードのみ（ZIP なし）**と表示される教材 | **オフライン教材**で選択し、**ダウンロード**を押します。AJ-BERT、Stanza の両パッケージ、Hol-CCG が該当します。 |
| プロフィール、執筆、相棒のバックアップ | それぞれ[バックアップ](../../../README.md#readme-backup)、[執筆](../../../docs/writing.md#storage-and-exchange)、[相棒の編集画面](../../../docs/growth.md)から復元します。 |

## コミュニティ教材の ZIP を作る {#building-a-community-lesson-zip}

[テスト用のパッケージ例](../../../tests/communityPack.test.ts)と[レッスンのスキーマ](../../../src/shared/content.ts)を参照してください。UTF-8 の JSON ファイルを ZIP の直下に置き、Store または Deflate を使います。メディアは下表のパスで格納し、全体をフォルダーで囲んだり、ディレクトリ自体をエントリに追加したりしないでください。[検証ツール](../../../src/data/communityPack.ts)の上限は 2,000 エントリ、展開後の合計サイズは 300 MiB です。

| ファイル | 必要な内容 |
| --- | --- |
| `manifest.json`（≤ 64 KiB） | `format` は `lingfern-community-content`、`version` は `1`、`language` は `en` です。`id` には英小文字、数字、ハイフンを 1～64 文字使い、先頭は英小文字か数字にします。`levels` に各レッスンの目標レベル、`materialCount` に教材の総数を指定します。`files` にはほかの各ファイルのパスごとに、展開後のバイト数 `bytes` と小文字の 16 進数で表した `sha256` を記録します。 |
| `sources.json`（≤ 1 MiB） | 重複しない ID を付けた出典を 1～100 件記載します。各出典には `id`、`title`、`author`、`license`、`attribution` が必要です。任意の `sourceUrl` には HTTPS を使います。 |
| `lessons.json` | 最大 5 MiB。重複しない ID を持つレッスンを 50 件まで、教材を合計 100 件まで登録できます。各レッスンには有効な `sourceId`、`teaching`、`workedExample` と、`rootId` を持つ教材が 2 件以上必要です。最初の教材では各設問の `hints` にヒントを 3 件ずつ指定します。多言語の項目には `en`、`zh-Hans`、`zh-Hant` のすべてを指定します。検証済みの読解用またはリスニング用コーパスを含む場合に限り、レッスン一覧を空にできます。 |
| オプション項目 | `dictionary.json`（≤ 1 MiB） には、用語、定義、例、およびソースIDを含む最大1,000件の項目が含まれます。コンテンツ内のすべてのメディアファイルに対して参照を行い、ハッシュ値を一致させます。パス形式として`media/clip-1.mp3`（≤ 20 MiB）または`media/map.png`（≤ 2 MiB）を使用します。 |

同じレッスン内で、教材 ID、`rootId`、設問 ID はそれぞれ重複しないようにします。UTF-16 コード単位での上限は、教材 ID が 160、インポート前の `rootId` が 85、設問 ID と `variantGroup` が 80 です。

選択肢、根拠となる引用箇所、並べ替える手順、表の行見出しは、それぞれ重複しないようにします。空白の違いだけでは区別されません。穴埋め問題では、同じ語句が複数回現れる場合も、空欄にする箇所を原文中で正確に指定します。正答として認めるすべての表記は、その空欄の語数制限に収めてください。

語句補充、穴埋め、表の各問題では、画面に見えるとおりに入力した解答を正解として扱います。`accepted` の各解答には、目に見える文字を含めてください。コピーした語にソフトハイフンや幅のない改行用の文字が含まれている場合は、それらを除いた表記も `accepted` に加えてください。根拠箇所の位置がずれないよう、原文はそのまま残します。

`completion` では、数値は正負の符号も含めて引用箇所と完全に一致させます。`-US$5` と `US$-5` は同じ答えとして扱われるため、`accepted` にはどちらか一方だけを記載します。帯分数の `2½` と `2 1/2` は同じ答えとして扱います。`21/2` は 2 分の 21 を表します。

複数のレッスンで同じ `rootId` を使えます。教材の一覧にはその教材が一度だけ表示され、該当するレッスン名が並びます。保存できる教材 ID は 32 件までです。トピックと問題形式を含む設定全体の JSON は、UTF-16 で 6,000 コード単位以内に収めてください。上限を超えるレッスンもタスク一覧から開けます。

作成者が用意した教材すべてを自動選択でカバーできず、全設問が絞り込み条件に合う場合は、練習で元の設問を使えます。10,000 問を超えると教材ごとの設問数に応じて抽出し、各教材の最初と最後の設問を残します。同じ設問の小問は分割しません。インポートしたレッスンはそのまま残ります。

インポート時に参照先とメディアを検証し、読み込んだレッスンを下書きとして扱います。読み込みの成功が示すのはファイルの互換性だけです。出典の利用許諾と教材としての適切さは別に確認してください。専用のコーパス形式を使う場合は、必要な表示事項も確認します。

## 読解とリスニングの教材をテーマ別にダウンロードする {#reading-and-listening-topic-downloads}

[コーパスガイド](../../../content/corpus/README.md)で求められる根拠資料を保存してください。参照パッケージを変更して再構築する際は、サポート対象のクライアントが必要とする旧パッケージを先に[保持リスト](../../../content/retained-resource-packs.json)に追加します。確認済みの入力を使い `npm run corpus:rebuild-packs` で再構築と検証を行います。このコマンドは不要になったアーカイブを削除します。

ZIP の内容が変わったら新しい URL を使います。[リリース手順](../../../docs/release-runbook.md)に従い、対応するファイルとカタログを一緒にステージング環境に配置してください。

### パッケージの入力ファイルを再現する {#reproducing-package-inputs}

[教材コンテキストのパッケージ作成ツール](../../../scripts/teaching-source-packs.mjs)を `private/corpus/teaching-contexts/inputs.json` とともに使います。[トピックの拡張](../../../scripts/topic-expansion-packs.mjs)では原資料、復元した音声、クレジット、対応付け、[確認記録](../../../docs/history/README.md)をプロジェクトのスナップショットと分けて保管します。再構築前に `--check` で入力を確認してください。

一括処理では、次の例のパスと分割数を、検証済みの書き出し先と実際に保管した分割ファイルの数に置き換えます。生成したファイルの内容を、保存してあるパッケージの検証記録と照合してください。

```sh
CORPUS_BULK_EXPORT=private/corpus/verified-export
RETAINED_READING_SHARDS=8
node scripts/topic-expansion-packs.mjs \
  "$CORPUS_BULK_EXPORT/reading-complete" "$CORPUS_BULK_EXPORT/reading-reviewed" \
  "$CORPUS_BULK_EXPORT/listening-recovered" --append-after="$RETAINED_READING_SHARDS" --bulk-reading \
  --listening-review="$CORPUS_BULK_EXPORT/listening-adjudication.json" --check
```

## テーマ別パッケージの構成 {#topic-package-structure}

[読解コーパスのレコード](../../../src/core/corpus.ts) · [リスニングコーパスのレコード](../../../src/core/spokenCorpus.ts) · [ZIP検証](../../../src/data/zip.ts) · [パッケージ検証](../../../src/data/communityPack.ts) · [カタログ](../../../src/shared/resourceCatalogue.ts)

引用は一つずつ分け、同じ作品の録音には共通の作品識別子を使います。利用許諾、音質、資料が各設問の根拠になるかどうかは個別に確認してください。審査記録を保管し、利用保留の範囲を変えないでください。プロフィールの復元後に教材を再インストールできるよう、元の ZIP を保管します。

## 参考資料 {#reference-resources}

[公開リソースの検証ツール](../../../src/data/resourcePack.ts)は、カタログに記載されたグループとバージョンに対応する現行の `lingfern-public-resources` アーカイブを受け付けます。参考資料の ZIP ファイルの上限は 2,000 項目、圧縮時 20 MiB、展開時 40 MiB です。`manifest.json` も 1 項目として数え、そのバイト数を展開後の合計に含めてください。直接ダウンロードのみのグループには、この ZIP の制限は適用されません。[実行時カタログ](../../../public/resources/catalogue.json)の `downloads.packs` にはダウンロード可能な ZIP、`offline.groups` には各グループのファイル、`sources.packs` にはトピック別パッケージが記載されています。旧クライアント向けに残したパッケージは、現在のカタログからはインストールできない場合があります。

[ダウンロードとZIPインポート](../../../README.md#readme-offline) · [構文解析モデル](../../../README.md#readme-syntax-tree) · [モデル再構築](../../../scripts/tree-neural/README.md) · [パッケージ作成ツール](../../../scripts/resource-packs.mjs)
