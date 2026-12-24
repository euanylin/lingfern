---
title: "Lingfern 代码、文档与学习材料的许可"
description: "区分项目代码、原创内容和第三方材料适用的条款，查阅再利用模型、文本、图形和录音时的署名要求。"
---

Lingfern 的代码、文档、学习材料和图稿适用不同的许可。下文仅涉及相应 Lingfern 贡献者有权许可的部分。文件收录在仓库中，不能据此认定所有权，也不会因此取代更具体的声明。

## 各项许可的适用范围 {#what-each-licence-covers}

| 材料 | 适用条款 |
|---|---|
| Lingfern 自行编写的软件，包括程序逻辑、构建和预处理工具、测试、样式与功能配置 | [Apache License 2.0](../../../LICENSE)。保留适用的版权、许可和署名声明。所含第三方代码仍按其各自的条款使用。 |
| Lingfern 编写的文档和原创的非代码文字，包括原创界面文案、教学内容和说明文字 | [CC BY 4.0](../../../LICENSES/CC-BY-4.0.txt)。请为贡献者和项目署名，附上许可链接并注明改动。包含这些文字的软件按代码另行许可。 |
| 另有条款的第三方代码、词典、文章节选、引文、录音、转写、字体、模型和输出 | 依照各来源或各组件的具体条款。Lingfern 的许可不会取代这些条款，也不会解除现有限制。这里不为公有领域的材料增加限制。 |
| Lingfern 的名称、标志和衍生的品牌图标 | 适用单独的[品牌政策](../../../BRAND.md)。项目未将这些图稿纳入 Apache 或 CC BY 的一般授权范围。 |

第三方作品的译文和引用文字不会自动成为 Lingfern 自有的内容。来源、贡献者、版次和地域方面的现有限制仍然有效。仓库收录了预处理记录，也不等于相关来源已获准分发或用于课程。

## 署名 {#attribution}

项目名为 **Lingfern**  
贡献者署名为 **Lingfern contributors**  
项目链接为 **https://lingfern.com**  
源码仓库为 **https://github.com/euanylin/lingfern**

署名时请使用项目链接。各项服务涉及哪些数据，可参阅[数据与隐私指南](../../../README.md#readme-privacy)。

对于采用 Apache 许可的软件，请保留许可要求的各项声明和随附的 [NOTICE](../../../NOTICE)。NOTICE 中列出的 Lingfern 名称和项目链接用于标明来源。这份声明不要求展示徽章、投放广告或事先取得批准，也不增加商业使用限制或其他许可条件。

对于适用 CC BY 的文档和原创非代码内容，可以参考以下署名方式。

> 本作品基于 Lingfern contributors 创作的 Lingfern，项目地址为 <https://lingfern.com>，采用 CC BY 4.0 许可，许可全文见 <https://creativecommons.org/licenses/by/4.0/>。请在此说明所做的改动。

请按实际许可选择适合发布媒介的署名方式。示例的措辞可调整，也不表示项目提供背书。第三方作者应得的署名须另行保留。

版权声明“2026 Lingfern contributors”用于标明由项目控制的贡献部分。它不主张对第三方作品的所有权，也不指代独立的法律实体。

## 第三方材料 {#third-party-material}

再分发材料时，请随附原始署名、许可文件和特定来源的声明。可先查阅[内容与运行时依赖声明](../../../public/THIRD_PARTY_NOTICES.md)和[开发依赖声明](../../../Dependency_Notices.md)，再核对具体文本、词典或录音随附的声明。

[署名目录](../../../content/about-credits.json)列出直接依赖、打包的组件、各自用途、上游仓库和许可标识。“关于”页面和自动生成的组件声明共用这份目录。[分析器资源包说明](../../../public/THIRD_PARTY_NOTICES.md#vendored-and-adapted-components)链接到各引擎、模型和运行时的来源及保留的声明。

[间接依赖索引](../../../content/about-packages.json)列出应用和 Worker 构建产物中实际出现的软件包。同一个包的不同副本如果随附不同声明，索引会在包名下分别列出。 [已安装依赖的声明](../../../public/THIRD_PARTY_NOTICES.md)还保留了已安装但未打包进运行代码的依赖记录。

| 组件 | 源代码和改编记录 |
| --- | --- |
| Word 排版和编辑控件 | [HarfBuzz](../../../public/licenses/@docx-editor.dev__core@2.43.0/licenses/HarfBuzz-COPYING.txt), [harfbuzzjs](../../../public/licenses/@docx-editor.dev__core@2.43.0/THIRD_PARTY_NOTICES.md), [Material Symbols](../../../public/licenses/@docx-editor.dev__react@2.43.0/licenses/MaterialSymbols-NOTICE.md) 和 [shadcn/ui](../../../public/licenses/@docx-editor.dev__react@2.43.0/licenses/shadcn-ui-MIT.md) |
| DOT 渲染 | [HPCC WebAssembly](../../../public/licenses/@hpcc-js__wasm-graphviz@1.32.1/THIRD-PARTY-NOTICES.txt) 包含 Graphviz、Expat、zlib 和 Emscripten 组件。 |
| 可选的英语分析器 | [Stanza 成分分析器](../../../public/resources/tree-stanza-v1/README.md)、[Stanza 依存分析器](../../../public/resources/tree-dependency-v1/README.md)和 [Hol-CCG](../../../public/resources/tree-hol-ccg-v1/README.md)。两个 Stanza 包所用的词向量另有使用条款。 |
| 内置构词词典 | [英语](../../../public/licenses/english-morphology/README.md)、[法语](../../../public/licenses/french-morphology/README.md)、[意大利语、西班牙语和葡萄牙语](../../../public/licenses/romance-morphology/README.md)、[德语、俄语、波兰语、匈牙利语和芬兰语](../../../public/licenses/paradigm-morphology/README.md)、[马来语和印度尼西亚语](../../../public/licenses/malindo-morphology/README.md)、[土耳其语](../../../public/licenses/turkish-morphology/README.md)及[其余 13 种语言](../../../public/licenses/multilingual-morphology/README.md)。 |
| 浏览器中的 JSON Schema 验证 | [@cfworker/json-schema](../../../public/licenses/@cfworker__json-schema@4.1.1/LICENSE.md)，随 MCP SDK 打包。 |

可选的 [AJ-BERT 资源包](../../../public/resources/tree-aj-bert-v1/README.md)附有 [BSD-2-Clause 声明](../../../public/resources/tree-aj-bert-v1/LICENSE-aj.txt)、[BERT 的 Apache-2.0 许可条款](../../../public/resources/tree-aj-bert-v1/LICENSE-bert.txt)和[转换说明](../../../public/resources/tree-aj-bert-v1/NOTICE.txt)。它使用另行安装的 [UDPipe 文件和模型](../../../public/resources/tree-parser-v1/README.md)，必要时可以回退到 [Charniak](../../../public/resources/tree-constituency-v1/README.md)。请保留各组件的使用条款。商业分发前，请分别审查实际分发内容与训练数据来源。这些声明不授予访问 Penn Treebank 数据的权限。

结构树编辑器使用 [Efficient Language Detector](https://github.com/nitotm/efficient-language-detector-js) 的超小型模型在本机识别语言，应用随附其 [Apache-2.0 许可证](../../../public/licenses/eld@2.1.1/LICENSE)。导出 PDF 时可以嵌入 Fern Tree Bold，它是 [DejaVu Sans Bold 2.37](https://dejavu-fonts.github.io/) 的重命名字体子集。详见[字体版权与许可](../../../public/licenses/fern-tree/LICENSE)。

树形图的 LaTeX 导出使用 Noto Sans、Noto Sans CJK SC 和 Plangothic 的重命名字体子集。[字体版权与 SIL 开源字体许可证](../../../public/licenses/fern-tree-latex/OFL.txt)。

[原始 Java 版 tidy-tree 算法](https://github.com/cwi-swat/non-layered-tidy-trees/blob/e84be1bb8cc825fbe16ff000443cb8cf25ce8dd8/treelayout/algorithm/Paper.java#L3-L8)的源文件头声明其代码属于公有领域。Lingfern 所用的 [JavaScript 移植版](https://github.com/stetrevor/non-layered-tidy-tree-layout)声明采用 MIT 许可，并保留了[原始 MIT 声明](../../../public/licenses/non-layered-tidy-tree-layout@2.0.2/LICENSE)。

<a id="pending-provenance-checks"></a>

### 短语中心语规则的来源 {#phrase-head-rule-provenance}

Lingfern 根据语法类别和成分位置，自行编写了确定短语中心语的启发式规则。标签的含义见 Penn Treebank II 括号标注指南。[中心语判定实现](../../../src/shared/tree-forms.ts) · [Penn Treebank II 指南](https://languagelog.ldc.upenn.edu/myl/PennTreebank1995.pdf)

这些条款不授权公开个人学习数据、凭据或非公开的核验材料。公开源代码不授予访问用户学习记录或已连接服务的权限。

## 许可证全文 {#licence-texts}

[LICENSE](../../../LICENSE) 和 [LICENSES/CC-BY-4.0.txt](../../../LICENSES/CC-BY-4.0.txt) 保留了标准许可的原文。请以这些许可及适用的具体声明为准，项目附加条件不能取代它们。
