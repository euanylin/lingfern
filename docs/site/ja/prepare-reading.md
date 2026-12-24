---
title: "Colab CLI を使った読解教材とウィキクォートの処理"
description: "文章と引用文を別々に処理し、公開データの抽出範囲を限定して、取得した結果の出典記録を確認します。"
---

プライバシー、ハードウェア、サンプリング、および承認に関しては、[コーパスの制約](../../../content/corpus/README.md#review-scope)を遵守してください。[コミュニティコンテンツ](../../../community-content.md)はローカルパッケージの所有権を有します。Wikiquoteの取得マニフェスト、ソースハッシュ、および除外決定は`private/wikiquote/`に保管してください。

## 公開データの処理範囲を決める {#prepare-a-scoped-public-workload}

1. 権限および保持状況を確認した上で、[ソースレコード](../../../content/corpus/README.md#recovery-and-provenance)から作業を選択。PG4710を保持する。公開入力のみ、明示的に承認されたものについてアップロード。
2. ドライバーの入力と出力の確認を行います。Wikiquoteは、以下のようなバンドルと実行スクリプト、編集および作業の承認リスト、正確なテキストマッチャーを使用します。その他の非Wikiquoteの読み取りでは、その承認リストが適用される場合に`reading-expansion-colab.py`、`reading-expansion-additional-colab.py`、`reading-expansion-scope-colab.py`を使用します。
3. Wikiquoteのパブリックバンドルを構築し、そのローカルパーサー/パス/マニフェストを自検実行する

```sh
python3 scripts/wikiquote-colab-bundle.py
python3 scripts/wikiquote-colab-run.py --self-test
```

生成されたバンドルとマニフェストのハッシュをドライバーのピンと比較する。ローカルの自己チェックはクラウドでの実行証拠と分離して実施する。

## このタスク専用の環境で実行する {#execute-on-a-task-owned-runtime}

設定された Colab CLI およびプライベートステートファイル `private/colab-cli/sessions.json` を使用します。CLI のヘルプを確認し、所有権およびステートを検証した後、`LINGFERN_COLAB_SESSION` をタスクのセッション識別子に設定してください。認証情報はプライベートに保ち、Driveはマウントしないでください。

```sh
colab --auth oauth2 --config "$PWD/private/colab-cli/sessions.json" upload -s "$LINGFERN_COLAB_SESSION" private/wikiquote/colab/public-corpus-bundle.zip /content/public-corpus-bundle.zip
colab --auth oauth2 --config "$PWD/private/colab-cli/sessions.json" exec -s "$LINGFERN_COLAB_SESSION" -f scripts/wikiquote-colab-run.py --timeout 1800
```

実際のクラウドワークスペースで、完全なソースの整合性・除外・準備および関連する宗教的・素材的スクリーニングを実行します。元の境界、引用・ワークルート、正確なライセンス・エディションの証明、および各候補者の承認・保持・除外結果をすべて保持します。意味的/ソース出力は別々に検討する。構造的候補は引用文として認められない。

転送失敗の場合は、確認済みの部分と失敗した試行の記録を保持する。大きな公開入力および出力に対しては、bounded transfer ヘルパーを使用する。整合性およびパスチェックは維持し、クラウドで生成された出力を保持し、ハードウェアを変更する前に処理を実行させること。

## 結果の取得・統合と実行環境の解放 {#retrieve-integrate-and-release}

CLIを用いてアーカイブ、ファイルごとのマニフェスト、コードハッシュ、除外およびプロヴァンスログ、実行・デバイス・タイミングの証拠を取得する。各要素を検証し、再構築されたアーカイブ、各メンバー、および公式入力チェックサムを確認する。入力・出力の保存を確認し、失敗または保留されたオリジナルファイルを保持する。

検証された出力を使って既存のトピックおよびリソースパイプラインに適用し、クラウド実行を確認した後、対応するソース、パッケージ、ジェネレータ、スコアリング、インストール/オフライン、および回復チェックを実行する。通常の生成において、セッションレベルのWikiquote制限を保持する。

必要な出力が安全に取得・検証され、所有するランタイムが空いているときのみ、そのランタイムを解放する：

```sh
colab --auth oauth2 --config "$PWD/private/colab-cli/sessions.json" stop -s "$LINGFERN_COLAB_SESSION"
```

実行、取得、実行時のリリースを日付付きの個人用日記に記録する。公表前に別途権利の設定および製品利用契約の承認を行う。
