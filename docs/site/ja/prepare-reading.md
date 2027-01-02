---
title: "Colab CLI を使った読解教材とウィキクォートの処理"
description: "文章と引用文を別々に処理し、公開データの抽出範囲を限定して、取得した結果の出典記録を確認します。"
---

プライバシー、ハードウェア、サンプリング、受け入れ判定については[コーパスの制約](../../../content/corpus/README.md#review-scope)に従います。ローカルでのパッケージ作成方法は[コミュニティコンテンツ](../../../community-content.md)を参照してください。Wikiquote の取得記録、元ファイルのハッシュ値、除外の判断は `private/wikiquote/` に保管します。

## 公開データの処理範囲を決める {#prepare-a-scoped-public-workload}

1. 利用権と利用保留中の資料を確認し、[出典の記録](../../../content/corpus/README.md#recovery-and-provenance)から処理対象を選びます。PG4710 は引き続き利用を保留し、アップロードしないでください。アップロードできるのは許可リストに明記された公開資料だけです。
2. 処理スクリプトの入力と出力を確認します。Wikiquote には以下のパッケージ作成・実行スクリプト、対象の版と作品の許可リスト、本文の完全一致を調べるツールを使います。
3. 最初のコマンドは既存の Wikiquote ZIP を検証します。ZIP がない場合はコマンドの末尾に `--inputs private/wikiquote/colab/inputs` を追加します。指定した別のディレクトリに、検証済みのコピーから 35 冊分の固定ファイル `content/corpus/gutenberg.json`、`content/corpus/raw/`、`private/wikiquote/`（`inventory.py`、`disambiguation-pageids.json`、`expansion/`）の入力データを復元してください。作業中のコーパスは変更しません。ローカルの `--self-test` はテスト用の ZIP を使い、パス、マニフェスト、ファイルの整合性、結果の上書き防止を確認します。引用文のパーサーのテストはクラウドで実行します。

```sh
python3 -E scripts/wikiquote-colab-bundle.py
python3 -E scripts/wikiquote-colab-run.py --self-test
```

作成したパッケージとマニフェストのハッシュ値を、実行スクリプトに指定された値とそれぞれ照合します。ローカルの自己テスト結果とクラウドで実行した証拠は区別して記録してください。

Wikiquote 以外の読解教材を扱う 3 本のスクリプトには、保管済みの原本、ライセンス文書、出典台帳が必要です。`reading-expansion-additional-colab.py` または `reading-expansion-scope-colab.py` を実行する前に、`reading-expansion-colab.py` を変更せずに `/content/reading-expansion-colab-scope-reviewed.py` にコピーしてください。対象範囲の確認に使えるのは、指定された 2,424 段落と対応する台帳のメタデータに限られます。新しい教材は出典と利用権を別途確認してください。

## このタスク専用の環境で実行する {#execute-on-a-task-owned-runtime}

設定済みの Colab CLI と非公開の状態ファイル `private/colab-cli/sessions.json` を使います。インストールした CLI のヘルプを読み、実行環境が今回のタスク専用であることとその稼働状態を確認してから、`LINGFERN_COLAB_SESSION` にタスクのセッション ID を設定します。認証情報は公開せず、Drive はマウントしないでください。

```sh
colab --auth oauth2 --config "$PWD/private/colab-cli/sessions.json" upload -s "$LINGFERN_COLAB_SESSION" private/wikiquote/colab/public-corpus-bundle.zip /content/public-corpus-bundle.zip
colab --auth oauth2 --config "$PWD/private/colab-cli/sessions.json" exec -s "$LINGFERN_COLAB_SESSION" -f scripts/wikiquote-colab-run.py --timeout 1800
```

実際のクラウド環境で、元データの整合性確認、除外処理、資料の準備をすべて実行し、必要に応じて宗教関連の内容も審査します。原文の区切り、引用文と作品の出典、正確なライセンスと使用した版の根拠を保存し、候補ごとに採用・保留・除外の判定を記録します。意味と出典はそれぞれ確認してください。構造の検査に通っただけでは、引用文として採用できません。

転送に失敗したら、検証済みの分割ファイルと失敗の記録を残します。大きな公開データの入出力には、1 回の転送量を制限するツールを使います。整合性とパスの検査を省略せず、クラウド上の出力を保管し、処理が終わってからハードウェアを変更してください。

## 結果の取得・統合と実行環境の解放 {#retrieve-integrate-and-release}

CLI でアーカイブ、ファイル別のマニフェスト、コードのハッシュ値、除外と出典の記録、実行内容・機器・所要時間の記録を取得します。分割ファイル、再構築したアーカイブ、その中の各ファイルを検証し、入力の公式チェックサムがあれば照合します。入出力を突き合わせて、すべての入力について処理結果を確認し、失敗または保留になった資料の原本を残します。

検査を終え、利用権の根拠を確認できた出力だけを、既存のトピックとリソースの処理工程に組み込みます。クラウドでの実行を確認してから、該当する出典、パッケージ、生成処理、採点、インストール後の動作、オフライン利用、復旧の検査を行います。通常の練習生成では、1 セッションあたりの Wikiquote の使用上限を守ります。

必要な出力をすべて取得・検証し、今回のタスク専用の実行環境が待機状態になってから、その環境だけを解放します。

```sh
colab --auth oauth2 --config "$PWD/private/colab-cli/sessions.json" stop -s "$LINGFERN_COLAB_SESSION"
```

実際の処理、結果の取得、実行環境の解放を、日付入りの非公開ログに記録します。公開には事前に利用権の確認と製品の受け入れ検査を別々に済ませ、公開の許可を得る必要があります。
