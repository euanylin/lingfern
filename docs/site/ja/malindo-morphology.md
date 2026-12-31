---
title: "マレー語とインドネシア語の形態素辞書"
description: "MALINDO Morph と Wordnet Bahasa の統合方法と、接辞、畳語、複数の解釈がある語形の分析上の注意点を示します。"
---

Lingfern の貢献者は以下の資料を基に両言語で共用する辞書 `content/morphology-malindo.json` を作成しました。改編したデータは [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) の下で配布し、[ライセンス全文](../../../public/licenses/lingfern/CC-BY-4.0.txt)と Wordnet Bahasa の著作権および利用許諾に関する表示を添えています。再配布する際はこれらの出典表示を残し、変更点を明示して、該当するライセンス表示を添えてください。

## 出典と変更点 {#sources-and-changes}

- [MALINDO Morph · 2024](https://github.com/matbahasa/MALINDO_Morph/tree/e3ab07c435343d39d6ab3cb87cd9ba57c27f49d3), Hiroki Nomoto, Hannah Choi, David Moeljadi & Francis Bond. [プロジェクト文書とライセンス表記 · CC BY 4.0](https://github.com/matbahasa/MALINDO_Morph/blob/e3ab07c435343d39d6ab3cb87cd9ba57c27f49d3/readme.md). Nomoto et al. (2018), *MALINDO Morph*. Nomoto (2020), [Towards genuine stemming and lemmatization in Malay/Indonesian](https://www.anlp.jp/proceedings/annual_meeting/2020/pdf_dir/F4-3.pdf).
- [Wordnet Bahasa](https://github.com/omwn/omw-data/tree/406bf83b3c507a3d1f26e88252d5d66893fd36bf/wns/msa) は Open Multilingual Wordnet が提供しています。© 2011–2015 Francis Bond および貢献者。すべての著作権者は[元の MIT ライセンス表示](../../../public/licenses/malindo-morphology/Wordnet-Bahasa-MIT.txt)に記載されています。インドネシア語と標準マレー語それぞれの見出し語欄を使って、その語が属する言語と品詞を判定します。語釈は収録しません。
- Kamus、Leipzig、Frogstory-David、Melayu-Standard-Lisan から MALINDO の確認済みの行（`cc` と `ec`）を選択します。綴りと対応する分析を絞り込み、語形と同じ語根を持つ語のまとまりを二つの辞書と照合して、綴りと品詞の規則を適用します。経路ごとに表層形を復元して確認し、同じ経路をまとめて圧縮します。出典 ID は経路の根拠を示し、能動形や生成された語形の基になる形を指すことがあります。
- 他動詞の語幹が接辞のない形と受動形の両方を支える場合があります。両言語に見られる生産的な語尾の一部は確信度を下げて残します。検索時には既知の名詞の規則的な繰り返しや代名詞・小辞の付加が認められるかを、結合先に照らして確認します。木、順位、綴りの変更、言語の優先順と解釈は Lingfern が決めます。同綴語、語彙化した形、口語、辞書の不足や結合先の曖昧さから手動選択が必要な場合があります。

## オフラインでの再ビルド {#offline-rebuild}

プロジェクト指定の Node.js を使用します。`scripts/morphology-malindo-sources.json` に記載された URL から `malindo_dic_2024.tsv`、`wn-data-ind.tab`、`wn-data-zsm.tab` を取得し、ファイル名と内容を変えずに同じディレクトリに保存します。リポジトリのルートで保存先を指定して `node scripts/morphology-malindo.mjs /path/to/files --check` を実行すると、ハッシュ値を検証し、生成結果がリポジトリのファイルとバイト単位で一致するか確認できます。パッケージを再生成するには `--check` を省略します。コンパイル時も解析時もネットワーク接続は不要です。

外部評価で任意に使う注釈付きデータ · [UniMorph Indonesian](https://github.com/unimorph/ind) · Clara Vania, Totok Suhardijanto & Zahroh Nuriah. ビルドには使わず、配布する辞書にも含めません。
