---
title: "Lingfern のコード・文書・教材のライセンス"
description: "独自のコンテンツと第三者の資料に適用される条件を区別し、モデル、文章、図版、録音の再利用に必要な表記を確認します。"
---

Lingfernのコード、ドキュメント、学習資料およびアートワークはすべて同じライセンスを共有していません。以下の条件は、関連するLingfernの貢献者によって管理されている権利にのみ適用されます。このリポジトリにファイルが存在することは所有権を確立するものではなく、より具体的な通知を上書きするものではありません。

## 各ライセンスの適用範囲 {#what-each-licence-covers}

| 素材 | 用語 |
|---|---|
| Lingfernが開発したソフトウェア、プログラム論理、ビルドおよび準備ツール、テスト、スタイルおよび機能設定 | [Apacheライセンス2.0](../../../LICENSE)。適用される著作権、ライセンスおよび帰属の通知を保持します。組み込みされた第三者コードは自らの条件を維持します。 |
| Lingfernが作成したドキュメントおよびオリジナルのコード以外の文章、包括的にオリジナルのインターフェイス、指導的および説明的なテキスト | [CC BY 4.0](../../../LICENSES/CC-BY-4.0.txt). 貢献者およびプロジェクトを認定し、ライセンス情報をリンクし、変更を示す。文字列を含むソフトウェアは、コードとして別途ライセンスされています。 |
| 第三者のコード、辞書、文章、引用、録音、転載、フォント、モデルおよび出力は、別途条件で規制されています | 各ソースまたは各コンポーネントごとの利用条件が適用されます。Lingfernのライセンスはそれらを置き換えるものでも、既存の制限を解除するものでもありません。公的ドメイン上の素材に対しては、新たに制限が加えられません。 |
| Lingfern の名称、記号および派生ブランドアイコン | 別途 [ブランドポリシー](../../../BRAND.md) が定められています。これらのアート作品には一般の Apache または CC BY の許諾は与えられません。 |

第三者による作品や引用されたテキストの翻訳は、自動的にLingfernが所有するコンテンツとはみなされません。元のソース、貢献者、版、地域に関する制限は、依然として有効です。また、備考欄に記載されている情報だけでは、そのソースが授業での使用や配布に適しているとは限りません。

## クレジット表記 {#attribution}

プロジェクト: **Lingfern**  
貢献者：**Lingfern 貢献者**  
プロジェクトリンク: **https://lingfern.com**  
ソースリポジトリ: **https://github.com/euanylin/lingfern**

認定情報にプロジェクトリンクを使用してください。サービスの境界については、[データとプライバシーガイド](../../../README.md#readme-privacy)をご参照ください。

Apache ライセンスに基づくソフトウェアについては、ライセンスによって求められる通知および提供された [NOTICE](../../../NOTICE) における通知を保持する。NOTICE には、Lingfern の名前およびプロジェクトのリンクが情報的帰属として含まれる。バッジの必要性、広告、事前承認も必要とせず、商業利用制限やその他のライセンス条件も付与しない。

CC BYでカバーされているドキュメントおよびオリジナルの非コードコンテンツについては、実用的な認知は以下の通りです：

> Lingfern による — <https://lingfern.com> — CC BY 4.0: <https://creativecommons.org/licenses/by/4.0/>。変更点: あなたの変更を記述してください。

使用するメディアに応じて実際のライセンスに従って説明を付与する。この例は必須の表現や推奨とは限らず、第三者の著作者への帰属を代替してはならない。

著作権表示「2026 Lingfern 貢献者」は、プロジェクトが管理する貢献を示します。第三者の作成物に対する所有権の主張または別々の法的実体の特定はしていません。

## 第三者の著作物 {#third-party-material}

再配布する際には、元のクレジット、ライセンスファイルおよび製品固有の通知をすべて保持してください。配布の開始として、[コンテンツおよび実行時の依存関係の通知](../../../public/THIRD_PARTY_NOTICES.md) および [開発時の依存関係の通知](../../../Dependency_Notices.md) を確認し、特定のテキスト、辞書、または録音ファイルに付随する通知もチェックしてください。

[クレジットカタログ](../../../content/about-credits.json) は直接の依存関係、バンドルされたコンポーネント、その役割、上流リポジトリ、およびライセンス識別子を記録しています。これは「About」ページおよび生成されたコンポーネントの通知に使用されます。[パーサーパッケージノート](../../../public/THIRD_PARTY_NOTICES.md#vendored-and-adapted-components) はエンジン、モデル、ランタイムのソースおよび保持された通知を関連付けます。

[indirect package index](../../../content/about-packages.json) は、アプリケーションおよびワーカーのビルドに含まれるパッケージをリストしています。異なるバンドルコピーが別々の通知を含む場合、パッケージの名前に複数の項目が存在することがあります。 [インストールされた依存関係の通知](../../../public/THIRD_PARTY_NOTICES.md)は、実行コードに含まれていないパッケージについても記録しています。

| コンポーネント | ソースおよびアダプテーション記録 |
| --- | --- |
| Wordのレイアウトおよびエディタ制御 | [HarfBuzz](../../../public/licenses/@docx-editor.dev__core@2.43.0/licenses/HarfBuzz-COPYING.txt), [harfbuzzjs](../../../public/licenses/@docx-editor.dev__core@2.43.0/THIRD_PARTY_NOTICES.md), [Material Symbols](../../../public/licenses/@docx-editor.dev__react@2.43.0/licenses/MaterialSymbols-NOTICE.md) および [shadcn/ui](../../../public/licenses/@docx-editor.dev__react@2.43.0/licenses/shadcn-ui-MIT.md) |
| DOTのレンダリング | [HPCC WebAssembly](../../../public/licenses/@hpcc-js__wasm-graphviz@1.32.1/THIRD-PARTY-NOTICES.txt) には Graphviz、Expat、zlib および Emscripten のコンポーネントが含まれます。 |
| オプションの英語解析器 | [Stanza の構文解析](../../../public/resources/tree-stanza-v1/README.md)、[Stanza の依存解析](../../../public/resources/tree-dependency-v1/README.md) および [Hol-CCG](../../../public/resources/tree-hol-ccg-v1/README.md)。両方の Stanza パッケージは、単語ベクトルに対して別々の用語を使用しています。 |
| 組み立てられた語彙形成辞書 | [英語](../../../public/licenses/english-morphology/README.md), [フランス語](../../../public/licenses/french-morphology/README.md), [イタリア語、スペイン語、ポルトガル語](../../../public/licenses/romance-morphology/README.md), [ドイツ語、ロシア語、ポーランド語、ハンガリー語、フィンランド語](../../../public/licenses/paradigm-morphology/README.md), [マレー語およびインドネシア語](../../../public/licenses/malindo-morphology/README.md), [トルコ語](../../../public/licenses/turkish-morphology/README.md) および [その他の13言語](../../../public/licenses/multilingual-morphology/README.md) |
| ブラウザ内でJSON Schemaの検証 | [@cfworker/json-schema](../../../public/licenses/@cfworker__json-schema@4.1.1/LICENSE.md)、MCP SDKとともにバンドルされています。 |

オプションの [AJ-BERT パック](../../../public/resources/tree-aj-bert-v1/README.md) には [BSD-2-Clause ノート](../../../public/resources/tree-aj-bert-v1/LICENSE-aj.txt)、[BERT 用 Apache-2.0 条件](../../../public/resources/tree-aj-bert-v1/LICENSE-bert.txt) および [変換の説明](../../../public/resources/tree-aj-bert-v1/NOTICE.txt) が含まれます。別途インストールされた [UDPipe ファイルおよびモデル](../../../public/resources/tree-parser-v1/README.md) を使用し、必要に応じて [Charniak](../../../public/resources/tree-constituency-v1/README.md) にフォールバックします。各コンポーネントの利用規約を保持します。商業的配布前に、実際の配布およびトレーニングデータの由来を別途確認してください。これらの通知は、ペン・ツリーバインクデータへのアクセスを付与しません。

この構造ツリーエディターでは、[Efficient Language Detector](https://github.com/nitotm/efficient-language-detector-js)から提供されている超小さなモデルを使用して、端末上での言語の検出を行います。このアプリケーションには、[Apache-2.0ライセンス](../../../public/licenses/eld@2.1.1/LICENSE)が付属しています。PDF形式の出力では、[DejaVu Sans Bold 2.37](https://dejavu-fonts.github.io/)の一部として利用されるFern Tree Boldが埋め込まれます。 [フォントの著作権およびライセンス](../../../public/licenses/fern-tree/LICENSE)を参照してください。

樹形図の LaTeX 出力では、Noto Sans、Noto Sans CJK SC、Plangothic のサブセットを改名して使用しています。[フォントの著作権と SIL Open Font License](../../../public/licenses/fern-tree-latex/OFL.txt)。

[オリジナルのJava tidy-treeアルゴリズム](https://github.com/cwi-swat/non-layered-tidy-trees/blob/e84be1bb8cc825fbe16ff000443cb8cf25ce8dd8/treelayout/algorithm/Paper.java#L3-L8)はソースヘッダーで自らのコードをパブリックドメインとして宣言しています。Lingfernが使用している[JavaScript版](https://github.com/stetrevor/non-layered-tidy-tree-layout)はMITライセンスを宣言しており、[オリジナルのMITライセンス通知](../../../public/licenses/non-layered-tidy-tree-layout@2.0.2/LICENSE)が保持されています。

<a id="pending-provenance-checks"></a>

### 句の主要部を決める規則の出典 {#phrase-head-rule-provenance}

Lingfernは、文法的カテゴリおよび構成位置に基づく独自の表現頭ヒューリスティクスを使用しています。ペン・ツリーバインクIIのブレットイングガイドラインがラベル語彙を定義しています。[表現頭実装](../../../src/shared/tree-forms.ts) · [ペン・ツリーバインクIIガイドライン](https://languagelog.ldc.upenn.edu/myl/PennTreebank1995.pdf)

プライベートな学習データ、認証情報およびプライベートな証拠は、これらの条件により公表されることが許可されていません。公的ソースには、ユーザーの学習記録または関連サービスへのアクセスに関する特許は一切ありません。

## ライセンス全文 {#licence-texts}

標準テキストは [LICENSE](../../../LICENSE) および [LICENSES/CC-BY-4.0.txt](../../../LICENSES/CC-BY-4.0.txt) にそのまま保持されます。その条件および適用される特別な通知は、公式です。その他のプロジェクト条件がそれらを上回るものではありません。
