---
title: "Colab を使った英語リスニング教材の作成"
description: "録音の出典に応じて処理方法を選び、専用の実行環境で音声を準備し、FLEURS などの利用範囲と採用条件を確認します。"
---

設定された Colab CLI および認可されたタスク所有のランタイムを使用してください。公開入力、プライバシー、ハードウェアおよび承認に関しては、[コーパスの制約](../../../content/corpus/README.md#review-scope) を遵守してください。[コミュニティコンテンツ](../../../community-content.md) がローカルパッケージの所有を担当します。準備記録を解釈する際には、マニフェストおよびコードハッシュを確認してください。

## 出典に応じた処理手順の選択 {#choose-a-source-specific-pipeline}

入力マニフェストおよびソースホルドを読み取り、必要なバイトとスコープに一致する acquisitions を再利用する。

| スコープ | 依存関係の順に並べた既存のステージ |
|---|---|
| LibriSpeech test-clean | `listening-expansion-colab.py` → `listening-asr-colab.py` → `listening-original-text-colab.py` → `listening-candidates-colab.mjs` |
| 公式機関プログラム/音声ペアを修正 | `listening-agency-colab.py` → `listening-agency-asr-colab.py` → `listening-candidates-colab.mjs` |
| FLEURS 英語 | `fleurs-listening-allowlist.json` → `listening-fleurs-colab.py --stage self-test` → `--stage acquire --workers 4`。取得は保持されているすべての候補を残す |
| LibriSpeech train-clean-360 | `listening-diverse-scope.json` → `listening-diverse-colab.py --stage self-test` → `--stage run`。適用可能なスケールステージは`--partition train-clean-360`を使用します |
| LibriSpeech train-clean-100 | `listening-scale-colab.py --stage acquire` → `--stage text` → `--stage asr` → `listening-scale-candidates-colab.py` → `listening-scale-export.py --stage export --source-parts` |

元のFLAC、トランスクリプト、メタデータ、編集版および権利証明を完全に保持。オリジナルを完全にデコードし、スクリプトの公式ホスト、抽出、識別およびソース要件の守りを維持する。

独立ASRは診断的である。モデルのリビジョンおよびファイルのハッシュ、依存関係、設定、デバイスを記録する。既存のスケールモデルにおいては、`word_timestamps=True`、VADの無効化およびビームサイズ1を保持する。新しい比較データが確認されていない限りは。診断結果をキャッシュを再使用する際には、モデル、オプション、およびソースのハッシュが一致している場合に限る。ハードウェアの選定は、測定されたスループットに基づく。

## 処理後の音声の採用判定 {#qualify-prepared-audio}

候補者はプライベートに保持され、ソース認証を通じて未承認の状態で管理される。元の作業と正確なテキストを記録し、地域別テキストと録音権を分離し、連続的なトランスクリプト・証拠の一致、完全なデコード、サンプルおよび時間境界、技術的マージン、およびソースコンテキストを保持する。強い宗教的コンテンツおよび未解決の文脈を保持する。アジェンシー音楽および第三者の声を別々に検証する。大文字を含む原始トランスクリプトを保持し、表示されるテキストを正確な元のスパンに紐づける。結合やパディングは避ける。

適切な指導およびスコアリング、同一操作に対する異なる元のルートを確認し、オフライン再生のインストール、検索および答えの保存／復元を試行。実際のデバイスおよびテスト環境を記録する。 ASR契約、デコード、データセットライセンスおよびプレイバックはそれぞれの範囲内で適用されます。聴取メタデータおよび元データの保持を維持します。受入は、ここに記載された元データ、権利、アライメント、メディア、および指導チェックを使用します。

## FLEURS 英語公開データの対象範囲 {#fleurs-english-public-input-scope}

[公開アライアンス](../../../scripts/fleurs-listening-allowlist.json)は取得を管理します。各基本的な記事には独立した権利および元の証拠が必要です。その根拠を特定した上で、異なる作品をカウントします。未解決の行はすべて保留しておきます。[ソースカード](https://huggingface.co/datasets/google/fleurs/blob/d7c758a6dceecd54a98cac43404d3d576e721f07/README.md)

固定公開Allowlistおよび処理スクリプトのみをタスク所有のランタイムにアップロードし、Driveまたはプライベート学習者からの入力なしに、設定されたColab CLIを通じて実行する。

```sh
python3 listening-fleurs-colab.py --stage self-test
python3 listening-fleurs-colab.py --stage acquire --workers 4
```

すべての3つのパーティションと、正確なバイトおよびハッシュの保存を要求する。元のアーカイブ、メタデータ、完全なデコード結果、ファイルおよびレコードのハッシュ、除外項目、コードのハッシュおよびジョブログを保持する。別途承認された `listening-fleurs-asr-colab.py --stage run --workers 4` は、元のファイルおよびメタデータを確認した後、固定版診断を使用する。その `--stage self-test` はローカル境界を検証する。モデル、オプション、依存関係、ソースバインディング、暖められたCPU/GPUサンプル、失敗および実行時間は、実行記録と共に保持される。

GPU診断のために、実行時で利用可能なCUDAおよびcuDNNライブラリを確認し、正確なモデルを使用してウォームアップを実行してください。[公開されたGPU要件](https://github.com/SYSTRAN/faster-whisper#gpu)

## セルフチェックとクラウドでの実行記録 {#self-check-and-cloud-evidence}

クラウド上で `listening-scale-colab.py --stage self-test` を実行し、その実際の PyAV/フルフレームのフィクスチャ依存性が利用可能になるようにする。取得、テキスト/ソース、ASR、エンコーディング/デコーディング、および意味/メディア保持フェーズをそれぞれ分離し、各フェーズに実際の処理コードパス/SHAとタイミングを記録する。エクスポート前にフリーズフェーズのコードを固定する。中断されたジョブと変更不可能なフェーズ出力は、各々の除外設定に基づいて保持されます。

必要に応じて、bounded background/transfer helper を使用するが、プライベートなCLIステートの出力は行わない。元のアーカイブまたはハッシュバインドされたソース部分を完全にエクスポートし、処理された出力、マニフェスト、除外項目、ソース/ライセンスページ、および診断証拠を併せて提供する。 `--data-only` は完全な受入ではなく、不完全な元情報の取得です。

## ローカルに取得したファイルの検証 {#local-retrieval-verification}

固定テストクリーンアーカイブでは、Python 3.12+ および対応するテストクリーンレジャーを使用します。

```sh
python3 scripts/listening-colab-check.py --self-test
python3 scripts/listening-colab-check.py <downloaded-zip> <manifest-json> <new-private-destination> <verification-json>
```

アグェンシーのエクスポートには、その独自のマニフェスト/メンバー/ソース/オーディオ/ライセンスの検証が必要であり、それらに対しては固定テスト・クリーン検証を実行したり、一般のアーカイブの整合性をソースの承認と同等に扱うべきではありません。

FLEURS で完全なオリジナルデータと証拠:

```sh
python3 scripts/listening-fleurs-export.py --stage self-test
python3 scripts/listening-fleurs-export.py --stage export
python3 scripts/listening-fleurs-export.py --stage check --parts <downloaded-parts> --destination <new-private-directory> --manifest-sha256 <independently-recorded-cloud-manifest-sha>
```

CLIの大型部分転送が失敗した場合、確認済み部分を保持する。同じ6つの公式アーカイブ/TSVバイトを固定Allowlistから取得し、正確なクラウド/公式サイズおよびSHAを検証した後、`--original-sources <verified-original-directory>`をチェックに渡す。これはバイトごとの元データの一致確認であり、ローカル置換コーパスの事前処理ではありません。検証は、すべての証拠メンバー、各完全な元ファイルおよびすべての元音声メンバーが、メタデータ／診断情報と文字通り一致することを確認します。未解決のルートおよび保持データは保持されます。プライベートなオリジナルデータおよびクラウド上の証拠は、別々に回復が必要です。プロジェクトスナップショットにはこれらは含まれません。

スケールエクスポートについては：

```sh
python3 scripts/listening-scale-export.py --stage self-test
python3 scripts/listening-scale-export.py --stage check --parts <downloaded-directory> --destination <new-private-directory> --original-archive <complete-original-tar> --manifest-sha256 <independently-recorded-cloud-manifest-sha>
```

train-clean-360, のパス `--partition train-clean-360` を候補に渡し、エクスポートおよびローカルチェックを行う。実際の取得、テキスト、ASRおよび候補コードに加え、すべてのヘルパーをエクスポート前にフリーズする。復帰フェーズを含む。新しい目的地を使用し、各部分を確認してください。再構築された ZIPファイル、各メンバー、および公式オリジナルのハッシュ値を検証します。ローカルで取得したバイト完全に一致する公式アーカイブは、元のソースを証明するものです。最終準備およびトピックグループから除外されるすべてのオリジナルおよび保持されたクリップの結果を記録する。

必要な出力の取得および検証後に、タスクが所有する空のランタイムを解放する。実際のジョブと解放状態を記録する。承認されたパッケージングおよびリリース手順を通じてのみ、承認されたソースを公開する。

## ダウンロードの再開と FLORES の出典確認 {#download-recovery-and-flores-provenance-continuation}

誤ったハッシュのパーシャルと既存のオリジナルを保持する。ドライバーおよびデコーダのハッシュを実行マニフェストと比較して検証する。

`listening-fleurs-provenance-colab.py --stage inspect` は公式 FLORES のオリジナルアーカイブおよび固定コミット権限ドキュメントを取得し、すべての tar メンバーを検証してアーカイブを保持します。`--stage map` 以前にメタデータヘッダーを確認し、`rawTranscription` を文字列で結合して、一致しないおよび曖昧な行を保持します。

## 原著と転送の検証 {#original-book-and-transfer-checks}

中断したブックの準備を再開する前に`python3 scripts/listening-original-text-colab.py --self-test`を実行してください。失敗したソースは保留しておきます。部分的回復には検証済みのチェックサム、ローカルスケールチェックには独立して記録されたマニフェストSHAを提供してください。`--data-only`は元のメンバーの検証を保留しています。
