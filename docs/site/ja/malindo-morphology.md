---
title: "マレー語とインドネシア語の形態素辞書"
description: "MALINDO Morph と Wordnet Bahasa の統合方法と、接辞、重複語、複数の解釈がある語形の分析上の注意点を示します。"
---

Lingfernの参加者たちは、以下のソースから取得した共有辞書を`content/morphology-malindo.json`に適応させました。その適応データは[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)で提供されており、[完全な利用規約](../../../public/licenses/lingfern/CC-BY-4.0.txt)および付属するWordnet Bahasaの著作権および利用許諾に関する通知と共に提供されています。これらのクレジットを保持し、変更点を特定し、再配布の際には関連する通知を含めてください。

## 出典と変更点 {#sources-and-changes}

- [MALINDO Morph · 2024](https://github.com/matbahasa/MALINDO_Morph/tree/e3ab07c435343d39d6ab3cb87cd9ba57c27f49d3), Hiroki Nomoto, Hannah Choi, David Moeljadi & Francis Bond. [プロジェクト文書とライセンス表記 · CC BY 4.0](https://github.com/matbahasa/MALINDO_Morph/blob/e3ab07c435343d39d6ab3cb87cd9ba57c27f49d3/readme.md). Nomoto et al. (2018), *MALINDO Morph*. Nomoto (2020), [Towards genuine stemming and lemmatization in Malay/Indonesian](https://www.anlp.jp/proceedings/annual_meeting/2020/pdf_dir/F4-3.pdf).
- [Wordnet Bahasa](https://github.com/omwn/omw-data/tree/406bf83b3c507a3d1f26e88252d5d66893fd36bf/wns/msa)は、Open Multilingual Wordnetから提供されています。著作権は2011–2015にあります。Francis Bondおよびその他の貢献者が著作権を有しています。[元のMITの通知](../../../public/licenses/malindo-morphology/Wordnet-Bahasa-MIT.txt)には、すべての著作権者が記載されています。インドネシア語および標準マレー語のレメータ欄は、それぞれの言語の特徴や品詞を示しています。定義については、ここでは説明しません。
- Lingfernは、Kamus、Leipzig、Frogstory-DavidおよびMelayu-Standard-LisanからチェックされたMALINDO行（`cc`および`ec`）を選択します。発音記録およびサポートされない分析をフィルタリングし、2つの語彙辞書に形式および家族をマッチングし、スペルリングおよびカテゴリルールを適用して、各パスの表面を再構成して検証し、同一のパスをマージし、結果を圧縮する。ソースIDは、パスの証拠を識別する。 IDは、生成された形式のアクティブな形またはその基本的なホストを指すことができる。
- transitiv stem は、bare form および passive を許容する場合がある。一部の productive endings は、2つの言語間で低い信頼性で保持される。既知の名詞の繰り返しや付属の代名詞・助詞は、クエリ時において許容されたホストと照合される。 Lingfernは生成された木構造、順序、スペル変更、言語の好みおよび解釈を提供します。重複するスペル、語彙化された形式、カジュアルな表現、不完全な辞書、および不明な付属関係は、手動で選択が必要になる場合があります。

## オフラインでの再ビルド {#offline-rebuild}

プロジェクト指定の Node.js を使用します。`scripts/morphology-malindo-sources.json` に記載された URL から `malindo_dic_2024.tsv`、`wn-data-ind.tab`、`wn-data-zsm.tab` を取得し、ファイル名と内容を変えずに同じディレクトリに保存します。リポジトリのルートで保存先を指定して `node scripts/morphology-malindo.mjs /path/to/files --check` を実行すると、ハッシュ値を検証し、生成結果がリポジトリのファイルとバイト単位で一致するか確認できます。パッケージを再生成するには `--check` を省略します。コンパイル時も解析時もネットワーク接続は不要です。

外部評価で任意に使う注釈付きデータ · [UniMorph Indonesian](https://github.com/unimorph/ind) · Clara Vania, Totok Suhardijanto & Zahroh Nuriah. ビルドには使わず、配布する辞書にも含めません。
