---
title: "Lingfern のコード・文書・教材のライセンス"
description: "独自のコンテンツと第三者の資料に適用される条件を区別し、モデル、文章、図版、録音の再利用に必要な表記を確認します。"
---

Lingfern のコード、文書、教材、図版にはそれぞれ異なるライセンスが適用されます。以下の条件が対象とするのは、各貢献者が管理する権利に限られます。ファイルがこのリポジトリにあることだけで所有権が確定したり、個別の表示が無効になったりすることはありません。

## 各ライセンスの適用範囲 {#what-each-licence-covers}

| 素材 | 利用条件 |
|---|---|
| Lingfern が開発したソフトウェア（プログラムのロジック、ビルドとデータ準備のツール、テスト、スタイル、機能設定を含む） | [Apache License 2.0](../../../LICENSE)。該当する著作権表示、ライセンス表示、クレジットを残してください。組み込まれた第三者のコードには元の利用条件が適用されます。 |
| Lingfern が作成した文書と、コード以外の独自の文章（画面の文言、教材の文章、解説文を含む） | [CC BY 4.0](../../../LICENSES/CC-BY-4.0.txt)。貢献者とプロジェクトを明記し、ライセンスへのリンクを添え、変更点を示してください。これらの文字列を含むソフトウェアにはコードとして別のライセンスが適用されます。 |
| 個別の利用条件がある第三者のコード、辞書、抜粋、引用、録音、文字起こし、フォント、モデル、出力 | 出典またはコンポーネントごとの利用条件に従ってください。Lingfern のライセンスがそれらに取って代わることも、既存の制限を解除することもありません。パブリックドメインの資料に新たな制限は加わりません。 |
| Lingfern の名称、ロゴ、ロゴから派生したブランドアイコン | 別途[ブランドポリシー](../../../BRAND.md)が適用されます。これらの図版は Apache や CC BY による一般的な利用許諾の対象外です。 |

第三者の作品の翻訳や引用文が自動的に Lingfern の所有物になることはありません。出典、貢献者、版、地域に関する従来の制限は引き続き有効です。データの準備記録が含まれているだけでは、その資料の配布や授業での使用が許可されたことにはなりません。

## クレジット表記 {#attribution}

プロジェクト: **Lingfern**  
貢献者：**Lingfern contributors**\
プロジェクトリンク: **https://lingfern.com**  
ソースリポジトリ: **https://github.com/euanylin/lingfern**

クレジットにはプロジェクトへのリンクを記載してください。各サービスが扱うデータの範囲は[データとプライバシーのガイド](../../../README.md#readme-privacy)を参照してください。

Apache ライセンスのソフトウェアでは、ライセンスが求める表示と同梱の [NOTICE](../../../NOTICE) を保持してください。NOTICE にある Lingfern の名称とプロジェクトへのリンクはクレジット情報です。バッジの表示、広告、事前承認は求めていません。商用利用の制限やその他のライセンス条件を追加するものでもありません。

CC BY が適用される文書やコード以外の独自の文章には、次のようにクレジットを記載できます。

> 本作品は Lingfern contributors による Lingfern（<https://lingfern.com>）をもとにしています。適用ライセンスは CC BY 4.0（<https://creativecommons.org/licenses/by/4.0/>）です。ここに変更点を記載してください。

実際に適用されるライセンスに従い、媒体に適した方法でクレジットを表示してください。例文は変更できます。この例はプロジェクトによる推薦を意味しません。第三者の著作者に必要なクレジットは別途残してください。

著作権表示「2026 Lingfern contributors」は、プロジェクトが権利を管理する部分を示します。第三者の作品の所有権を主張したり、別の法人を指したりするものではありません。

## 第三者の著作物 {#third-party-material}

資料を再配布するときは、元のクレジット、ライセンスファイル、出典ごとの表示を資料に添えてください。まず[コンテンツと実行時の依存関係に関する表示](../../../public/THIRD_PARTY_NOTICES.md)と[開発時の依存関係に関する表示](../../../Dependency_Notices.md)を確認し、個々の文章、辞書、録音に付属する表示も確認してください。

[クレジット一覧](../../../content/about-credits.json)には直接の依存関係、同梱するコンポーネント、それぞれの用途、上流のリポジトリ、ライセンス識別子を記載しています。「このアプリについて」ページと、自動生成されるコンポーネント別の表示にこの一覧を使います。[解析器パッケージの説明](../../../public/THIRD_PARTY_NOTICES.md#vendored-and-adapted-components)からは、エンジン、モデル、ランタイムの出典と保存された表示を参照できます。

[間接依存パッケージの索引](../../../content/about-packages.json)にはアプリとワーカーのビルドに含まれるパッケージを掲載しています。同じパッケージのコピーに個別の告知がある場合、1 つの名前に複数の項目が並びます。[インストール済み依存パッケージの告知](../../../public/THIRD_PARTY_NOTICES.md)には、インストールされていても実行コードには含まれないパッケージの記録も残します。

| コンポーネント | 出典と改変の記録 |
| --- | --- |
| Word のレイアウトと編集用コントロール | [HarfBuzz](../../../public/licenses/@docx-editor.dev__core@2.43.0/licenses/HarfBuzz-COPYING.txt), [harfbuzzjs](../../../public/licenses/@docx-editor.dev__core@2.43.0/THIRD_PARTY_NOTICES.md), [Material Symbols](../../../public/licenses/@docx-editor.dev__react@2.43.0/licenses/MaterialSymbols-NOTICE.md) および [shadcn/ui](../../../public/licenses/@docx-editor.dev__react@2.43.0/licenses/shadcn-ui-MIT.md) |
| DOTのレンダリング | [HPCC WebAssembly](../../../public/licenses/@hpcc-js__wasm-graphviz@1.32.1/THIRD-PARTY-NOTICES.txt) には Graphviz、Expat、zlib および Emscripten のコンポーネントが含まれます。 |
| 英語用の追加解析器 | [Stanza の構成素解析](../../../public/resources/tree-stanza-v1/README.md)、[Stanza の依存構造解析](../../../public/resources/tree-dependency-v1/README.md)、[Hol-CCG](../../../public/resources/tree-hol-ccg-v1/README.md)。二つの Stanza パックで使う単語ベクトルには別の利用条件が適用されます。 |
| 内蔵の語形成辞書 | [英語](../../../public/licenses/english-morphology/README.md)、[フランス語](../../../public/licenses/french-morphology/README.md)、[イタリア語・スペイン語・ポルトガル語](../../../public/licenses/romance-morphology/README.md)、[ドイツ語・ロシア語・ポーランド語・ハンガリー語・フィンランド語](../../../public/licenses/paradigm-morphology/README.md)、[マレー語・インドネシア語](../../../public/licenses/malindo-morphology/README.md)、[トルコ語](../../../public/licenses/turkish-morphology/README.md)、[その他の13言語](../../../public/licenses/multilingual-morphology/README.md) |
| ブラウザーでの JSON Schema の検証 | [@cfworker/json-schema](../../../public/licenses/@cfworker__json-schema@4.1.1/LICENSE.md) は MCP SDK に同梱されています。 |

追加の [AJ-BERT パック](../../../public/resources/tree-aj-bert-v1/README.md)には [BSD-2-Clause の表示](../../../public/resources/tree-aj-bert-v1/LICENSE-aj.txt)、[BERT の Apache-2.0 ライセンス条項](../../../public/resources/tree-aj-bert-v1/LICENSE-bert.txt)、[変換方法の説明](../../../public/resources/tree-aj-bert-v1/NOTICE.txt)が付属します。別途インストールする [UDPipe のファイルとモデル](../../../public/resources/tree-parser-v1/README.md)を使い、必要に応じて [Charniak](../../../public/resources/tree-constituency-v1/README.md) に切り替えられます。各コンポーネントの利用条件を残してください。商用目的で配布する前に、実際の配布内容と学習データの出所を個別に確認してください。これらの表示によって Penn Treebank のデータへのアクセスが許可されることはありません。

構造木エディターは [Efficient Language Detector](https://github.com/nitotm/efficient-language-detector-js) の超小型モデルを使って端末上で言語を判定します。アプリには同モデルの [Apache-2.0 ライセンス](../../../public/licenses/eld@2.1.1/LICENSE)が付属します。PDF への書き出しでは、[DejaVu Sans Bold 2.37](https://dejavu-fonts.github.io/) のサブセットを改名した Fern Tree Bold を埋め込むことができます。[フォントの著作権とライセンス](../../../public/licenses/fern-tree/LICENSE)を参照してください。

樹形図の LaTeX 出力では、Noto Sans、Noto Sans CJK SC、Plangothic のサブセットを改名して使用しています。[フォントの著作権と SIL Open Font License](../../../public/licenses/fern-tree-latex/OFL.txt)。

[Java の元の tidy-tree アルゴリズム](https://github.com/cwi-swat/non-layered-tidy-trees/blob/e84be1bb8cc825fbe16ff000443cb8cf25ce8dd8/treelayout/algorithm/Paper.java#L3-L8)は、ソースファイルの冒頭でコードがパブリックドメインであると明記しています。[Lingfern が使用する JavaScript 移植版](https://github.com/stetrevor/non-layered-tidy-tree-layout)のライセンスは MIT です。[元の MIT 表示](../../../public/licenses/non-layered-tidy-tree-layout@2.0.2/LICENSE)も保持しています。

<a id="pending-provenance-checks"></a>

### 句の主要部を決める規則の出典 {#phrase-head-rule-provenance}

Lingfern は文法範疇と構成素の位置に基づく独自の規則で句の主要部を判定します。ラベルの定義は Penn Treebank II の括弧付けの指針にあります。[主要部を判定するコード](../../../src/shared/tree-forms.ts) · [Penn Treebank II の指針](https://languagelog.ldc.upenn.edu/myl/PennTreebank1995.pdf)

これらの条件は、個人の学習データ、認証情報、非公開の検証資料の公開を許可するものではありません。ソースコードの公開によって、ユーザーの学習記録や連携サービスにアクセスする権限が与えられることもありません。

## ライセンス全文 {#licence-texts}

[LICENSE](../../../LICENSE) と [LICENSES/CC-BY-4.0.txt](../../../LICENSES/CC-BY-4.0.txt) には標準のライセンス原文をそのまま収録しています。これらの条項と該当する個別の表示に従ってください。プロジェクトの追加条件がそれらに優先することはありません。
