---
title: "読解・リスニング用コーパスの選定と検証"
description: "文章と録音の出典をたどり、教材に採用する条件や端末で練習問題を生成する際の根拠を確認します。"
---

[準備決定](../../../content/corpus/runtime-audit.json) · [指導目的](../../../docs/teaching-coverage-matrix.md) · [インストール可能なパッケージ](../../../public/resources/catalogue.json)

記事、抜粋、録音、目標、ZIPをそれぞれ別々にカウントする。カタログでは`sources.packs`が読書および聴取用のトピックパッケージを表示する。`offline.groups`は各オフラインリソース内のファイルを説明し、`downloads.packs`はその中でZIPが含まれているリソースをリストアップする。インストールパスやバッチの再開方法については、[ZIPのインストール](../../../community-content.md#installing-a-zip)を参照してください。

## 確認の範囲 {#review-scope}

収集時の権利決定は変更のない素材に対して適用されます。新しいまたは変更されたソース、編集版、用語、または矛盾する証拠については確認が必要です。解決されていない権利や文脈は保留されます。レビュー担当者、対象範囲、ハッシュ値、および除外項目を記録します。AIを補助したレビューは受け入れられます。オーディションは必須ではありません。ASRの合意だけでは、ソースアライメントや教育的適性を確立できません。初心者向けの発話に対しては、合成録音には別途出力権、ラベル付け、および元の情報の追跡が必要です。

ブロックス取得は、明示的に承認された公開データおよびコードを使用する独自のColab CLIランタイムを用いる。ドライブのマウント、認証情報やプライベート入力は不要。ハードウェアの選定は、測定されたスループットとコストに基づく。結果を取得して検証した上で、そのランタイムを公開する。新規に選定された非Wikiquote抜粋は、選定されたWikiquote抜粋を上回る必要があります。英語のWikiquoteが唯一の日々の引用ソースです。聖書および強い宗教的コンテンツについては除外を維持してください。

## 復旧と出典の追跡 {#recovery-and-provenance}

ワークスペースを移動する際には、`private/corpus/spoken/` を別途バックアップしてください。再試行インデックス、録音、原始HTML、およびクレジットは一緒に保持してください。[取得報告](../../../content/corpus/spoken-report.json)

1つずつ[プロセッサ](../../../scripts/spoken-process.mjs)を実行します。中断された作業はチェックポイントから復元します。[復元テスト](../../../tests/spoken-process-batch.test.mjs)

## 参照元 {#source-references}

- <https://commons.wikimedia.org/wiki/Category:Spoken_English_Wikipedia>
- <https://www.mediawiki.org/wiki/API:Categorymembers>
- <https://www.mediawiki.org/wiki/API:Imageinfo>
- <https://api.wikimedia.org/core/v1/wikipedia/en/revision/82457296/html>（確認済み完全版回答）
- <https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use>

個別録音ライセンスは変更しない。テキストのライセンスおよび署名は、音声ライセンスとは別である。CC BY-SAコンテンツはその「共有あり」条件を維持する。総合的なプロジェクトライセンスは、それらの条件を代用してはならない。

## 診断と更新（任意） {#optional-diagnostics-and-refresh}

スコープ付きの診断を行うには、`HF_HUB_OFFLINE=1 "$HOME/.local/share/uv/tools/mlx-whisper/bin/python" scripts/spoken-audit.py 1000` を mlx-audio-notes transcriber およびキャッシュされたモデルとともに実行してください。利用可能なペアを、[審査レポート](../../../content/corpus/spoken-audit-report.json) に記載された実際の審査数と比較してください。Python やモデル重みは準備環境に属します。

アクティブなコレクターを確認した上で、要求されたスコープのみでメタデータを更新します。元のバイトデータ、リビジョン、除外項目は保持されます。古い CC BY/CC BY-SA レコードは、それぞれの署名・共有条件を維持します。再検証されたディレクトリのメタデータには、拒絶されたレコードを含めることはできません。

クラウド準備用に[読み取りとWikiquoteワークフロー](../../../scripts/wikiquote-colab-cli.md)および[聴取ワークフロー](../../../scripts/listening-colab.md)を使用します。ローカルパッケージについては[トピックパッケージ化](../../../community-content.md)を、公開チェックについては[リリースランブック](../../../docs/release-runbook.md)を参照してください。
