---
title: "追加の読解素材の出典"
description: "補足の読解資料と、読解パックに収録するための条件を確認します。"
---

[読み取りインデックス](../../../content/corpus/additional.json) · [トピックマップ](../../../content/corpus/additional-topics.json) · [水の循環](../../../content/corpus/usgs-water-cycle.json) · [ジャーナルレビュー](../../../content/corpus/reading-expansion-source-review.json)

## 提供機関 {#agency-sources}

ローカルチェック用に `node scripts/additional-corpus.mjs --test` を実行します。保存されたアーカイブが利用可能であれば、`node scripts/additional-corpus.mjs` はプロジェクトのルートから NASA、NOAA および USGS の記録を再構築します。NASA および NOAA の入力が欠落している場合は、承認された公式サイトから取得されます。USGS 用だけは `node scripts/additional-corpus.mjs --usgs` を使用します。

銀行に引用や不完全な図解に依存した文章は含めない。生成されたタスクや抜粋を公式機関の公表物として提示しない。

`raw/` におけるアーカイブコピーを [provenance](../../../content/corpus/additional/provenance.json) および `policies/` の条件と照合し、ライブURLは変更される可能性があるため、ナビゲーション、第三者メディア、およびマーキングを抽出から除外する。

NASAは事実または編集的な再利用を許可していますが、明示的な承認を含めず、正確なNASAポリシーおよび第三者メディア、識別子、AI出力の帰属に関する別途の制限を維持してください。 NOAAは、別途記載がない限り、その公的情報を複製または配布することを許可していますが、その際は、適切な引用を求めるもので、誤解を招くような政府の認定または支持を含めることはできません。これらのソースはLingfernのコンテンツとしてリライセンスされず、CC0または総合的な世界中での政府公有領域主張として扱われません。ここでは第三者の写真、録音、図解、動画または記号が配布されていません。

保留されたソースのレビューを使用して、含まれる段落、除外項目、クレジット、ハッシュを確認します。コーパススキーマおよびジェネレータチェックを用いて実践インスタンスを検証します。ソースの承認は学習者のレベル、インストールされたプレーバック、デプロイメント確認とは別に解釈します。
