---
title: "Colab を使った英語リスニング教材の作成"
description: "録音の出典に応じて処理方法を選び、専用の実行環境で音声を準備し、FLEURS などの利用範囲と採用条件を確認します。"
---

設定済みの Colab CLI と、この作業専用に承認されたランタイムを使います。公開データ、プライバシー、ハードウェア、採用条件については[コーパスの制約](../../../content/corpus/README.md#review-scope)に従ってください。ローカルでのパッケージ作成は[コミュニティコンテンツ](../../../community-content.md)を参照してください。処理記録を読む際はマニフェストとコードのハッシュを確認します。

## 出典に応じた処理手順の選択 {#choose-a-source-specific-pipeline}

入力マニフェストと採用保留中の出典を確認します。取得済みのファイルは、内容がバイト単位で一致し、取得範囲も一致する場合にのみ再利用できます。

| 対象 | 処理の順序 |
|---|---|
| LibriSpeech test-clean と NOAA・NASA の番組 5 本および各番組の録音 | `listening-expansion-colab.py` → `listening-asr-colab.py` → `listening-original-text-colab.py` → `listening-agency-colab.py` → `listening-agency-asr-colab.py` → `listening-candidates-colab.mjs`。同じ作業ディレクトリで順に実行します。最後の処理には両方の結果が必要です。位置合わせ用のスクリプトは `/content/spoken-align.py` に置き、`spoken-listening-clips.mjs` は `listening-candidates-colab.mjs` と同じディレクトリに置きます。 |
| FLEURS 英語 | `fleurs-listening-allowlist.json` → `python3 -E listening-fleurs-colab.py --stage self-test` → `--stage acquire --workers 4`。取得後もすべての候補を保留にします。 |
| LibriSpeech train-clean-360 | `listening-diverse-scope.json` → `python3 -E listening-diverse-colab.py --stage self-test` → `--stage run`。候補の作成、エクスポート、ローカル検証の各段階で `--partition train-clean-360` を指定します。 |
| LibriSpeech train-clean-100 | `python3 -E listening-scale-colab.py --stage acquire` → `--stage text` → `--stage asr` → `listening-scale-candidates-colab.py` → `python3 -E listening-scale-export.py --stage export --source-parts` |

`train-clean-100` と `train-clean-360` のどちらを処理する場合も、`listening-scale-colab.py`、`listening-original-text-colab.py`、`listening-asr-colab.py` を、対象のデータセットに使う他のスクリプトと同じディレクトリに置きます。どちらも自動音声認識（ASR）には CUDA 対応の GPU が必要です。`train-clean-360` の実行スクリプトには A100 GPU が必要です。

元の FLAC、書き起こし、メタデータ、版の情報、権利を裏付ける資料をすべて保存します。原音を最後までデコードし、指定された公式ホスト、展開処理、ファイルの同一性、出典の前提条件に関するスクリプトの検査を維持してください。

独立した自動音声認識（ASR）は診断用です。モデルのリビジョン、ファイルのハッシュ、依存関係、設定、機器を記録します。大規模処理では `word_timestamps=True`、VAD 無効、ビーム幅 1 を維持します。変更には新たな比較データと審査が必要です。モデル、オプション、原資料のハッシュがすべて一致する場合のみ診断結果のキャッシュを再利用します。実測した処理速度に基づいて機器を選んでください。

## 処理後の音声の採用判定 {#qualify-prepared-audio}

出典が承認されるまで候補は非公開のまま保留します。原作と正確な原文を記録し、地域ごとに文章と録音の権利を別々に確認します。書き起こしと根拠資料の連続した対応、全編のデコード結果、サンプル位置と時刻の境界、技術的な余裕、原資料の文脈を記録します。宗教色の強い作品は全体を保留し、文脈が不明な素材も保留します。機関の番組に含まれる音楽と第三者の声は別々に確認します。大文字の書き起こし原文を残し、表示文を原文の正確な範囲に対応させます。音声のつなぎ合わせや埋め合わせは避けてください。

教材や採点に適しているか、同じ練習で使う素材の原作が異なるかを確認します。インストール後にオフラインで再生、再生位置の移動、解答の保存と復元を試し、実機とテスト環境を記録します。ASR の一致、デコード、データセットのライセンス、再生が裏付けるのはそれぞれの範囲だけです。試聴メタデータと出典の保留記録を残します。採用には出典、権利、対応関係、音声、教材としての適性の確認が必要です。

## FLEURS 英語公開データの対象範囲 {#fleurs-english-public-input-scope}

取得できるのは[公開許可リスト](../../../scripts/fleurs-listening-allowlist.json)の対象だけです。原記事ごとに権利と出典を裏付ける資料が必要です。原作を特定してから重複を除いて数え、未審査の行はすべて保留します。[データセットの説明](https://huggingface.co/datasets/google/fleurs/blob/d7c758a6dceecd54a98cac43404d3d576e721f07/README.md)

新しい FLEURS ジョブでは、許可リスト、取得スクリプト、`listening-scale-colab.py` を `/content/lingfern-listening-diverse-20261011/processing-code/fleurs/` に置きます。このディレクトリで FLEURS のコマンドを実行し、ファイルは変更せずに保管します。音声認識には `listening-asr-colab.py` と A100 GPU、エクスポートには `listening-scale-export.py` も必要です。

指定された公開許可リストと処理スクリプトだけを作業専用のランタイムにアップロードします。設定済みの Colab CLI で実行し、Drive や学習者の非公開データは使用しません。

```sh
python3 -E listening-fleurs-colab.py --stage self-test
python3 -E listening-fleurs-colab.py --stage acquire --workers 4
```

3 つの分割データをすべてそろえ、バイト単位の内容とハッシュが完全に一致することを確認します。元のアーカイブ、メタデータ、全編のデコード結果、ファイルとレコードのハッシュ、除外項目、コードのハッシュ、ジョブログを保存します。`python3 -E listening-fleurs-asr-colab.py --stage run --workers 4` の実行には別途承認が必要です。元のファイルとメタデータを検証後、指定リビジョンのモデルで診断します。`--stage self-test` はローカルでの処理範囲を検査します。モデル、オプション、依存関係、原資料との対応、CPU と GPU のウォームアップ後のサンプル、失敗と所要時間を実行記録とともに残します。

GPU の診断ではランタイムから CUDA と cuDNN のライブラリが見えることを確認し、実際に使うモデルでウォームアップを行って結果を記録します。[GPU の動作要件](https://github.com/SYSTRAN/faster-whisper#gpu)

## セルフチェックとクラウドでの実行記録 {#self-check-and-cloud-evidence}

PyAV と全フレームのテストに必要な依存関係がそろったクラウド環境で `python3 -E listening-scale-colab.py --stage self-test` を実行します。取得、原文と出典の確認、ASR、エンコードとデコード、意味や音声に関する保留判定は別々に行います。各段階で実際に使ったコードのパス、SHA、所要時間を記録し、エクスポート前にコードを固定します。中断したジョブの記録、変更不可の各段階の出力、それぞれの除外項目を保存します。

LibriSpeech のエクスポート前に、ジョブのディレクトリ内に `processing-code/phase-code-manifest.json` を作成します。`train-clean-100` では `/content/lingfern-listening-scale-20261009`、`train-clean-360` では `/content/lingfern-listening-diverse-20261011/librispeech-360` を使います。各段階（`acquire`, `text`, `asr`, `candidates`）の JSON オブジェクトで、`path` に実行したスクリプトの `processing-code/` で始まる相対パス、`sha256` にそのファイルのハッシュ値を小文字で指定します。

必要に応じて実行範囲を制限したバックグラウンド処理や転送ツールを使い、CLI の非公開情報は出力しません。完全な原本アーカイブまたはハッシュ付きの分割ファイルを、処理結果、マニフェスト、除外項目、出典と権利の説明ページ、診断資料とともにエクスポートします。

FLEURS では、3 つの分割データすべての診断結果がそろったら、Colab で `python3 -E listening-fleurs-export.py --stage export` を実行します。

## ローカルに取得したファイルの検証 {#local-retrieval-verification}

例のパスは非公開のパスに置き換え、出力先には未使用の名前を指定します。`FLEURS_MANIFEST_SHA256` と `SCALE_MANIFEST_SHA256` には、各エクスポート時に Colab で別途記録したマニフェストのハッシュ値をそれぞれ設定します。

test-clean の検証には、統合アーカイブと対応する台帳を使います。除外されていない各候補の ASR 記録と、NOAA と NASA の計 5 番組の記録がそれぞれ 1 件ずつ必要です。リスニング用スクリプトは同じディレクトリに置き、`hashlib.file_digest` と `tarfile.data_filter` に対応した Python 環境を使います。

```sh
python3 -E scripts/listening-colab-check.py --self-test
python3 -E scripts/listening-colab-check.py private/test-clean.zip private/test-clean-manifest.json private/test-clean-checked private/test-clean-verification.json
```

NOAA または NASA のデータを単独でエクスポートした場合は、機関別の処理スクリプトの出力とマニフェスト、各ファイル、出典、音声、権利を照合します。単独の出力に test-clean 用の検証ツールは使いません。アーカイブの整合性だけでは出典の採用は判断できません。

次のコマンドで FLEURS の完全な原資料と証拠を検証します。

```sh
python3 -E scripts/listening-fleurs-export.py --stage self-test
python3 -E scripts/listening-fleurs-export.py --stage check --parts private/fleurs-parts --destination private/fleurs-checked --manifest-sha256 "$FLEURS_MANIFEST_SHA256"
```

CLI で大きな分割ファイルを転送できない場合は、検証済みの分を保存します。指定の許可リストから同じ公式ファイル 6 件（アーカイブと TSV）を取得し、サイズと SHA がクラウド上のものと完全に一致することを確認して、検証時に `--original-sources private/fleurs-originals` を指定します。バイト単位で同一の原本を取得し、ローカルで代替コーパスを前処理しないでください。すべての証拠資料、完全な原本ファイルと原音声の各項目を、元のメタデータおよび診断記録と照合します。原作が未確定の記録と保留状態を維持してください。非公開の原本とクラウド上の証拠はプロジェクトのスナップショットに含まれないため、別途復旧手段が必要です。

次のコマンドで一括エクスポートの結果を検証します。

```sh
python3 -E scripts/listening-scale-export.py --stage self-test
python3 -E scripts/listening-scale-export.py --stage check --parts private/scale-parts --destination private/scale-checked --original-archive private/train-clean-100.tar.gz --manifest-sha256 "$SCALE_MANIFEST_SHA256"
```

`--stage check` では、元のアーカイブを指定せず、マニフェストにも出力済みの分割ファイルが記載されていない場合に、`--data-only` を付けると検証を続けられます。`--source-parts` で出力した元のアーカイブの分割ファイルを検証するには、`--original-archive` とそのパスを省略します。アーカイブを指定すると、分割ファイルの検証は省略されます。`scale-local-verification.json` の `completeSourceArchivePending` が `true` なら、検収前に元のアーカイブとその中のファイルを検証してください。

train-clean-360 では候補の作成、エクスポート、ローカル検証の各段階で `--partition train-clean-360` を指定します。再開した段階も含め、取得、テキスト処理、ASR、候補作成に使ったコードとすべての補助スクリプトをエクスポート前に固定します。新しい保存先を使い、各分割ファイル、復元した ZIP、その中の全ファイル、公式原本のハッシュを確認します。ローカルで取得したバイト単位で同一の公式アーカイブは原資料の証拠になります。原本ごとの結果を記録し、保留中の音声は最終処理やトピックグループから除外してください。

必要な出力を取得して検証した後、この作業専用のランタイムがアイドル状態になったことを確認してから、そのランタイムだけを解放します。ジョブの実際の状態と解放の有無を記録します。承認された出典のみを、承認されたパッケージ作成と公開の手順で公開します。

## ダウンロードの再開と FLORES の出典確認 {#download-recovery-and-flores-provenance-continuation}

ハッシュが一致しないダウンロード途中のファイルや既存の原本も保存します。実行時のマニフェストと処理スクリプトおよびデコーダーのハッシュを照合します。

`python3 -E listening-fleurs-provenance-colab.py --stage inspect` は FLORES の公式原本アーカイブと指定コミットの権利資料を取得し、tar の全項目を検査してアーカイブを保存します。`--stage map` の前にメタデータのヘッダーを確認してください。`rawTranscription` の値をそのまま照合して結合し、一致しない行や候補が複数ある行も残します。

## 原著と転送の検証 {#original-book-and-transfer-checks}

中断した原書の処理を再開する前に `python3 -E scripts/listening-original-text-colab.py --self-test` を実行します。処理に失敗した出典は保留します。部分的な復旧には検証済みのチェックサムを、ローカルでの一括検証には別途記録したマニフェストの SHA を指定します。
