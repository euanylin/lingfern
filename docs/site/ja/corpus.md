---
title: "読解・リスニング用コーパスの選定と検証"
description: "文章と録音の出典をたどり、教材に採用する条件や端末で練習問題を生成する際の根拠を確認します。"
---

[教材の選定記録](../../../content/corpus/runtime-audit.json) · [学習目標](../../../docs/teaching-coverage-matrix.md) · [インストールできるパッケージ](../../../public/resources/catalogue.json)

記事、抜粋、録音、学習目標、ZIP ファイルは別々に集計します。カタログの `sources.packs` には読解とリスニングのテーマ別パッケージ、`offline.groups` にはオフライン教材ごとのファイル、`downloads.packs` には ZIP で配布される教材が記載されています。インストール方法と一括処理の再開手順は[ZIP のインストール](../../../community-content.md#installing-a-zip)を参照してください。

## 確認の範囲 {#review-scope}

資料に変更がなければ、収集時の利用許諾に関する判断を引き継ぎます。出典、使用する版、利用条件の追加や変更がある場合や、根拠が食い違う場合は再確認してください。権利や文脈が不明な資料は保留し、確認者、対象範囲、ハッシュ値、除外項目を記録します。確認には AI を利用でき、試聴は任意です。自動音声認識（ASR）の結果と本文が一致するだけでは、録音と原文の対応や教材としての適性は確認できません。初級向けに合成音声を使う場合は、出力音声の利用権を別途確認し、合成音声であることと出典を明記します。

一括収集には自分で管理する Colab CLI のランタイムを使い、明示的に許可した公開データとコードだけを扱います。Drive をマウントしたり、認証情報や非公開データを渡したりしないでください。実測した処理速度と費用に応じてハードウェアを選び、結果を回収して検証した後でランタイムを解放します。各回の収集で新たに基準を満たした抜粋のうち、Wikiquote 以外からの件数が Wikiquote からの件数を上回るようにします。毎日の引用は英語版 Wikiquote に限り、聖書や宗教色の強い資料は除外します。

## 復旧と出典の追跡 {#recovery-and-provenance}

ワークスペースの移行時は `private/corpus/spoken/` を別途バックアップします。再開に必要な索引、録音、元の HTML、クレジットをまとめて保存してください。[収集レポート](../../../content/corpus/spoken-report.json)

[処理スクリプト](../../../scripts/spoken-process.mjs)は同時に複数実行しないでください。中断した場合はチェックポイントから再開します。[復旧テスト](../../../tests/spoken-process-batch.test.mjs)

## 参照元 {#source-references}

- <https://commons.wikimedia.org/wiki/Category:Spoken_English_Wikipedia>
- <https://www.mediawiki.org/wiki/API:Categorymembers>
- <https://www.mediawiki.org/wiki/API:Imageinfo>
- <https://api.wikimedia.org/core/v1/wikipedia/en/revision/82457296/html>（この版に対する API 応答全体を確認済み）
- <https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use>

各録音のライセンスは変更しません。本文の権利とクレジットの条件は、音声の権利とは別に確認します。CC BY-SA の継承条件を含め、個別の条件をプロジェクト全体のライセンスで置き換えることはできません。

## 診断と更新（任意） {#optional-diagnostics-and-refresh}

対象を絞って調べるには、準備環境にインストールした mlx-audio-notes の文字起こしツールとキャッシュ済みのモデルで `HF_HUB_OFFLINE=1 "$HOME/.local/share/uv/tools/mlx-whisper/bin/python" scripts/spoken-audit.py 1000` を実行します。[検査レポート](../../../content/corpus/spoken-audit-report.json)で、比較可能な組数と実際に検査した組数を確認してください。Python とモデルの重みは準備環境でのみ使います。

実行中の収集処理を確認してから、指定範囲のメタデータだけを更新してください。元のバイト列、改訂情報、除外記録を残します。既存の CC BY と CC BY-SA の録音には、それぞれの表示条件と、該当する場合は継承条件が引き続き適用されます。目録の更新時に除外済みの録音を採用しないでください。

クラウドでの準備は[読解と Wikiquote](../../../scripts/wikiquote-colab-cli.md)と[リスニング](../../../scripts/listening-colab.md)の手順を参照してください。ローカルでの作成方法は[テーマ別パッケージ](../../../community-content.md)、公開前の確認事項は[公開手順書](../../../docs/release-runbook.md)に記載しています。
