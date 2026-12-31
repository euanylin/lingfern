# 接入本地结构树分析器

[英语适配器](../src/data/treeAnalyzers/english.ts)支持句法和形态分析。[法语](../src/data/treeAnalyzers/french.ts)、[意大利语、西班牙语和葡萄牙语](../src/data/treeAnalyzers/romance.ts)、[德语、俄语、波兰语、匈牙利语和芬兰语](../src/data/treeAnalyzers/paradigms.ts)、[印尼语和马来语](../src/data/treeAnalyzers/malindo.ts)、[土耳其语](../src/data/treeAnalyzers/turkish.ts)及[其余十三种语言](../src/data/treeAnalyzers/dictionaries.ts)的适配器只分析词形。在同一目录实现 [`TreeAnalyzers`](../src/data/treeAnalyzers.ts)，再将语言加入[注册表](../src/data/treeSession.ts)的 `analyzers`，编辑器就会把它列入手选菜单。[自动识别](../src/shared/tree-language.ts)独立于界面语言和本机算法。注册地区变体不会让识别器自动推断地区。

## 注册和选择

当前的[分析语言菜单](../src/app/structure/TheoryPanel.tsx)有 26 种语言，全部支持本地形态分析。英语适配器还提供[七种句法树型](../src/shared/tree-diagram.ts)。菜单语言、自动识别结果、界面语言和 IPA 发音表的语言清单各有用途。不要用界面语言数量推断词典覆盖范围。扩展注册表时同步核对[用户指南](structure-tree.md#分析单词)、各语言 README、页面摘要和[关于页范围检查](../tests/aboutCredits.test.ts)。

句法树型和形态分析约定分别匹配。以假设的 `zh-Hant-TW` 为例，按 `zh-Hant-TW`、`zh-Hant`、`zh` 依次查找，忽略标签大小写。若地区适配器只支持形态分析，句法仍可用上级适配器。若上级只实现依存树，其他树型继续向上查找。传给算法和保存在树上的语言始终是本次选定或识别的完整标签。

下例中的分析模块路径和函数名仅作示意，请替换为实际模块路径和导出名称。只接入一种模式时，省略另一种模式及其限制。

```ts
import type { TreeAnalyzers } from '../treeAnalyzers';

export const adapter:TreeAnalyzers = {
  forms:['dependency'],
  syntax:async()=>({analyze:(await import('./dependency')).parse}),
  conventions:['standard'],
  morphology:async()=>({analyze:(await import('./words')).analyzeWord}),
};
```

| 接口 | 约定 |
| --- | --- |
| `syntax` | 按需创建引擎。其 `analyze` 接收 `SyntaxInput`，包含 `source`、`language`、`form` 和 `signal`，返回 `ProjectedTree`。 |
| `forms` | 限制支持的句法树型。省略时允许所有树型。 |
| `morphology` | 按需创建引擎。其 `analyze` 接收 `WordInput`，包含原词、语言、`convention`、可选的 `pos` 和 `context` 以及 `signal`，返回非空的 `TreeDiagram[]`，首项为优先读法。 |
| `conventions` | 限制支持的形态分析约定。省略时允许所有约定。 |
| `written` | 可选的本机词素切分与构词步骤处理。只接受符合输入边界的完整分析。找不到匹配时保留用户标出的边界。 |
| `recognizesWord` | 可选的本机词典查询。手选语言跳过词典竞争。自动模式下可用已识别的上下文和本地词条判断同形词。 |
| `defaultForWords` | 布尔标记，指定默认单词词典，当前为英语。明确命中时优先采用英语。若仅凭假设的前缀推断出读法，`recognizesWord` 返回 `inferred`，此时法语词典的明确命中优先。 |

## 公共形态引擎

新词典可参照[法语适配器](../src/data/treeAnalyzers/french.ts)，把字符范围和动态导入函数交给 [`localWords`](../src/data/treeAnalyzers/words.ts)。它为同一语言提供三个入口，分别处理普通单词、用户标出的词素边界或构词步骤，以及本机词条查询。载入失败时，编辑器保留原树与输入，提示重新联网加载。括号树始终由通用输入模块直接读取。

[形态引擎](../src/shared/morphology-engine.ts)定义 `WordRules`、词类、构词关系和候选树。每种语言提供父词查询、可接受的拼写变化、显式切分的还原方式和候选排序。反查时逐路径防环，保留能抵达同一词基的不同附加次序。从词基正向重建时，`form` 是分析形式，`surface` 是这一层的实现，`links` 指向本层词基。每次生成至多返回六个互相独立的候选。

[通用输入处理](../src/shared/morphology-input.ts)保留括号、词素边界和用户提供的构词步骤。浏览器按需加载[英语规则](../src/shared/morphology-en.ts)、[法语规则](../src/shared/morphology-fr.ts)、[意、西、葡语规则](../src/shared/morphology-romance.ts)、[德、俄、波、匈、芬语规则](../src/shared/morphology-paradigm-analyzer.ts)、[印尼语、马来语规则](../src/shared/morphology-malindo.ts)、[土耳其语规则](../src/shared/morphology-tr.ts)或[其他语言的独立词典](../src/data/treeAnalyzers/dictionaries.ts)。命令行审查可用[同步入口](../src/shared/morphology.ts)。法语索引按共享词形变化模式编译，仅在词基所属的模式中应用逆向规则。应用预缓存覆盖分块和许可文件，分析时无需联网获取原始资料。

意大利语、西班牙语和葡萄牙语各有独立索引，共用[词形还原](../src/shared/morphology-romance-lexicon.ts)和候选生成逻辑。编译器为每个词基记录可逆的拼写变化和特征，反查时只应用该词基允许的规则。手选只加载对应模块。自动模式先用词典核实语境线索。孤立单词先查英语，再查法语。若英语只有推测读法，法语命中可取代它。两者都没有结果时，按[字符三元组](../src/shared/morphology-profiles.ts)排列这三种语言的查词顺序，候选仍须有词条或构词依据。多种语言都成立时可手选。加载失败会保留输入和原树。

- [英语](../public/licenses/english-morphology/README.md)、[法语](../public/licenses/french-morphology/README.md)、[意大利语、西班牙语和葡萄牙语](../public/licenses/romance-morphology/README.md)及[德语、俄语、波兰语、匈牙利语和芬兰语](../public/licenses/paradigm-morphology/README.md)的词典说明列出许可、固定的数据来源和核验方法。
- 运行 `node scripts/morphology-romance.mjs /path/to/files --check`，按[来源清单](../scripts/morphology-romance-sources.json)重建三个独立索引和语言识别用的字符三元组表，与现有文件逐字节比较。编译时不读取回归样本或公开的开发集和测试集。
- `node scripts/morphology-romance-benchmark.mjs --check` 对每种语言运行第一组 300 词回归测试。加 `--evaluation` 运行第二组，同时检查两组标注的词基、中间形式和目标词是否重叠。每组手动指定语言后，200 个复杂词中至少 170 个的首选分析须正确，100 个对照词中最多允许误拆 3 个。在这 200 个复杂词中，`auto` 统计自动选对语言的词数，`autoMiss` 统计手动指定语言时首选分析正确、自动识别却选错语言的词数。两组测试仅供开发验证，结果不能代表任意文本的准确率。加 `--index` 则改为逐词检查表层形式的还原、附着关系和候选名称。另见[动词变位、手动输入、歧义与六种理论的测试](../tests/morphology-romance.test.ts)。
- `node scripts/morphology-french-benchmark.mjs --check` 运行第一组 300 词回归测试，加 `--evaluation` 则运行第二组。脚本会核对两组标注的词基和目标词没有重叠。加 `--verbose` 可查看不匹配项。每组手动指定法语后，检查词基、派生顺序、词缀、词类、指定的屈折特征和歧义候选。200 个复杂词中至少 170 个的首选分析须正确，100 个对照词中最多允许误拆 3 个。自动识别为法语的词数单独报告。这两组测试仅供开发验证，不能用来预测任意法语词的分析准确率。
- 分别运行 `node scripts/morphology-benchmark.mjs --index` 和 `node scripts/morphology-french-benchmark.mjs --index`，遍历已编译的索引并核对节点和附加关系。外部切分评测单独运行，无法判定派生层级。
- 接入新语言时应在[注册测试](../tests/tree-analyzers.test.ts)和[形态回归测试](../tests/morphology-french.test.ts)一并覆盖手选、自动、地区标签、歧义、缺包、切换和取消。分析失败时保留原输入，禁止转交远端重试。

### 德语、俄语、波兰语、匈牙利语和芬兰语

手选时[适配器](../src/data/treeAnalyzers/paradigms.ts)只加载指定词包。孤立单词在英语、法语、意大利语、西班牙语和葡萄牙语中均未匹配时，按文字系统和[字符三元组](../src/shared/morphology-paradigm-profiles.ts)筛选本组词典。俄语可尝试将 `е` 还原为 `ё`。邻近主语等语境线索须经词典核实才能改变选语结果。识别表只筛选和排序，不能单独产生读法。这五种语言仅支持形态分析。

[词形索引](../src/shared/morphology-paradigms.ts)先校验词包语言、解压边界、校验和、规则和词条引用。检索按拼写变化反查候选原形，再检查原形所属的范式。共享的拼写变换只用于查词，不能直接当成词素边界。[构词规则](../src/shared/morphology-word-formation.ts)分别处理词缀、复合词中心语和连接成分。[德语与斯拉夫语屈折](../src/shared/morphology-inflection.ts)及[匈牙利语与芬兰语屈折](../src/shared/morphology-uralic.ts)保留词干变化、零形式和各层特征。复合词猜测、类推和竞争读法标为不确定。[专项测试](../tests/morphology-paradigms.test.ts)覆盖形态层级、地区标签、手写输入、语境、取消、损坏数据和六种理论的往返转换。

- `node --max-old-space-size=4500 scripts/morphology-paradigms.mjs /path/to/files --check` 按[来源清单](../scripts/morphology-paradigms-sources.json)验证原文件并逐字节复建词包。需要本机 `xz`。普通应用构建直接使用已生成的文件。
- `node scripts/morphology-paradigms-benchmark.mjs --check` 和加 `--review` 的命令分别运行回归集和复核集。每种语言各含 200 个复杂词和 100 个对照词，首选至少匹配 170 个，误拆最多 3 个。自动选语、未分析和不确定项单列。加 `--verbose` 可定位未命中项。
- `--evaluation` 单独运行未经人工消歧的上游抽样。它只认可标注中的词基深度和指定格，可能把其他合法读法判为不匹配。运行评测集时，脚本检查它与回归集是否重叠。运行复核集时，脚本再检查它与另外两组是否重叠。比对范围是同一语言内标注的词基、中间词和目标词。三组与编译词表有共同来源，不能据此推算开放词汇准确率。
- `--index` 逐词遍历全部索引，验证每棵候选的结构、附加关系和拼写。另用 `--projections` 抽查六种理论和 JSON 回读。词典对照、外部切分的入口与限制见[复建说明](../public/licenses/paradigm-morphology/README.md)。

## 加载和结果校验

编辑器的输入提示与提交共用 `createTreeSession`。`createTreeAnalyzerSession` 封装这个入口，可在选择句法分析器前同步确定语言。预览时只选算法，可能查询本机词典。执行 `run` 才会调用引擎加载函数。加载函数可使用编辑器提供的分析 Worker 和本次加载的取消信号。每次 `analyze` 都会收到新的信号，耗时操作应及时响应取消。不要把第一次请求的信号当作引擎的生命周期。

引擎可实现 `dispose(keep?)`。传入树型时，释放不再需要的资源，保留可复用的分析。无参数时，终止任务并清空缓存。跨语言、跨模式运行和退出编辑器时，不共享上一次分析的模型状态。

所有候选都要通过[树结构](../src/shared/tree-diagram.ts)和[原文校验](../src/shared/tree-validation.ts)。句法分析保留原文次序，允许无空格语言分词和多词表达。依存词序从 1 连续编号，非根节点标注依存关系。投射前的成分树放在 `basis`，多种读法在 `readings` 中使用互不重复的名称。形态树的根节点用 `morph.form` 或标签保留完整词形，候选可附带 `analysis.reading` 和 `analysis.uncertain`。编辑器统一写入语言、自动选择状态和输入设置。

括号、缩进、依存记法、显式构词步骤和文件导入沿用本地路径。只有用户按回车提交普通原文且缺少对应的本地分析器时，编辑器才请求助手解析。加载失败、空结果、校验失败或取消都不会触发助手解析。自动审查是独立选项。

运行 `npx vitest run tests/tree-analyzers.test.ts tests/tree-language.test.ts`，参照[合成适配器测试](../tests/tree-analyzers.test.ts)覆盖语言标签、模式、树型、词形、取消和异常，再用[浏览器测试](../tests/browser/structure-tree.spec.ts)验证支持的输入不请求 AI，未支持的输入只提交一次。新模型还需核对许可、离线资源清单和离线加载。接入测试只验证调用和结果格式，语言学准确性需用相应语言的独立标注样本检验。

## 英语疑问句与移位

规则解析器和本地成分模型都在 [tree-parse.ts](../src/shared/tree-parse.ts) 中先恢复独立问句的从句边界，再根据主语、谓语和介词的实际位置分配空位。手写树和导入树跳过这一步。对有明确证据的短问句，[结果检查](../src/shared/tree-question-review.ts)还会核对疑问词与空位是否属于同一条链。无法可靠恢复的模型输出交给下一套本地解析器，片段保留复核提示。

以 `Who are you` 为例，`you` 作主语，前置的 `Who` 对应名词性表语。默认 X′ 树显示表语链和系词的 V → T → C 两步移位。选择 GB 时保留 IP 和谓语内的主语位置，最简方案按配置显示低位副本。依存树和 CCG 分别用依存关系和范畴表达分析。遇到 `Who is John?` 这样的歧义句，候选各自保留可重新投射的底稿。

运行 `npx vitest run tests/tree-wh-questions.test.ts tests/tree-parser.test.ts` 可重放 [Stanza 和 Charniak 对 30 个句子的原始输出](../tests/fixtures/tree-wh-questions.ts)，并检查原文、空位类型、各步移位的起点和终点、理论转换和本地回退。模型输出只用作适配器的输入。新增用例时应明确写出预期语法关系，不能仅按下标数量判断。

## 助手生成的树

[解析目标](../src/app/structure/context.ts)区分画布上的树与下一次提交的树型。原文框直接提交只发送当前输入、有效配置和任务指引。对话中要求新建整树时也使用待解析的设置，审查和局部编辑仍以画布上的树为准。成分树、X′ 和裸短语结构按当前树型选择对应的理论。简化树、特征树、依存树和 CCG 使用[各自的记法](../src/shared/tree-instructions.ts)，不继承其他树型的短语结构预设。

缺少本地分析器时，若原文和语言未变，且生成的树没有经过节点编辑，切换成分树、X′ 或裸短语结构会先尝试在本地转换。通过目标理论、词序和图结构校验后才更新画布，支持撤销。单独切换理论后仍可继续转换。遇到局部理论或缺少可恢复的成分信息时，保留原树，等待用户明确提交。切换本身不发送请求。

原文框和助手对话新建句法树时，助手可以重复使用中心语标签，但每个节点都要有独立编号。编辑器会统一转换整棵新树的编号和引用。遇到重号、缺失引用、多父节点或孤立节点时，要求助手返回修正后的完整结果。编辑已有树仍严格使用原节点编号。

[投射前处理](../src/shared/syntax-source.ts)只在能确定唯一中心语时补齐简写。切出含动词短语内部主语的理论时，只移除可确认的同分句单一主语痕迹或副本，保留独立的宾语移位、提升和多步移位。

[结构校验](../src/shared/tree-conformance.ts)由生成、审查建议、修正和编辑共用。特征树和 CCG 按词项核对原文，保留类别标记。简化树允许省略独立标点。依存树要求连续的词序和单根关系。形态树按所选框架核对词形、结构和构词信息。

[新建整树](../src/shared/tree-generation.ts)时可依据已有成分和词类补齐投射。[修改现有树](../src/shared/tree-agent.ts)时，以编辑前的树型和理论为准，在副本上执行完整操作组，核对每个节点继承的局部理论及整树的词序、支配关系和移位链。审查只为可独立应用的建议提供操作，批量接受和对话接受都要再次核对最终结果。明确要求理论转换时，转换及附带修改须共同满足目标理论。普通修正不能借机切换分析。

无法确定的修改沿用一次修正机会。手写和导入仍允许保留待完善的结构。请结合[多语种生成测试](../tests/tree-generation.test.ts)和[助手编辑测试](../tests/tree-assistant-theory.test.ts)检查可转换的中间结构、独立建议、组合冲突、子树边界和各服务商的请求约定。合成回复只能检验请求与处理流程，不能衡量具体模型的语言分析准确率。

## 英语成分树的本地引擎

[解析顺序和资源规划](../src/data/treeEngines.ts)按树型区分手动偏好和自动选择。未保存偏好时，英语成分树依次检查 AJ-BERT、Stanza、Charniak，使用首个已安装且依赖完整的模型，否则使用内置规则。AJ-BERT 可在支持 WebAssembly SIMD 的手机、平板和电脑上安装，仅用于英语成分树，需要 UDPipe 标注词性。提交原句后由 [AJ Worker](../public/tree-parser/aj-bert-v1.js)分词，返回括号树。[原文投影](../src/shared/tree.ts)继续校验词序、还原表面标点、生成读法和语迹。

手选算法（包括标准模式）会按档案和树型保存到本机。启用自动选择会清除对应偏好。没有保存偏好的档案默认使用自动选择。安装或移除资源包不会改动手选偏好和当前树。

每次请求核对两个资源组的版本和完成标记。Worker 从已安装的缓存按片读取，校验后直接展开到 WASM 内存，启动时自测 SIMD 点积和注意力。运行时不会下载缺片。单次模型推理沿用 12 秒期限，AJ 空闲 60 秒后释放。故障时优先回退至已安装的 Charniak，再走本地规则。只有特定句子被拒绝时，下一句仍可用 AJ。启动或内存错误会暂停重试，校验失败需显式修复相应资源。

要在当前档案停用 AJ-BERT，手选 **Stanza · 标准** 即可。恢复自动选择后，编辑器仍会优先考虑可用的 AJ-BERT。[算法偏好](../src/data/treeEnginePreference.ts)按档案和树型存放在本机，和可同步的理论预设分开。安装、移除和切换时可用[浏览器测试](../tests/browser/tree-engine-choice.spec.ts)核对未提交文字、节点编辑、撤销和跨标签页的偏好变化。

若包版本不兼容，停止分发该版本并一同恢复匹配的脚本和清单。保留可用的旧缓存及共享依赖。详见[复建说明](../scripts/tree-neural/aj-bert/README.md)、[调度测试](../tests/tree-aj-bert.test.ts)及[离线安装和回滚测试](../tests/browser/tree-aj-bert.spec.ts)。

## 英语依存分析

[调度器](../src/data/treeParser.ts)按树型检查本机资源。增强依存包 `tree-dependency` 和成分包 `tree-stanza` 分别安装，都依赖 `tree-parser`。增强依存 [Worker](../public/tree-parser/dependency-v1.js) 先回传 UDPipe 结果，再用同一词序和原形执行 Stanza。增强结果、回退结果各自通过原文、单根、连通和无环检查。取消时终止正在运行的任务，避免启动下一个模型。

同一句话在树型间切换时，编辑器可复用已通过校验的模型输出，每次重新生成节点。加载另一个模型前释放当前模型。离开分析器时清空这份临时结果。请用[调度测试](../tests/tree-enhanced-dependency.test.ts)和[离线浏览器测试](../tests/browser/tree-enhanced-dependency.spec.ts)验证安装、缺包、切换和取消。模型输入、权重校验和打包方式见[构建说明](../scripts/tree-neural/README.md)。

## 印尼语和马来语

印尼语和马来语按需加载[共享词包](../content/morphology-malindo.json)，分别保留词类、拼写和来源。手选优先。没有语境时，在德语、俄语、波兰语、匈牙利语和芬兰语这一组之后查询。识别结果指向马来语时先查马来语，否则先查印尼语。单纯词须与识别结果相符。只有语境包含目标词且已提示其中一种语言时才使用[两语线索](../src/shared/morphology-malindo-context.ts)。[拼写规则](../src/shared/morphology-malindo-forms.ts)核对词界和词形，句法识别不使用这套规则。

- [编译器与许可说明](../public/licenses/malindo-morphology/README.md)列明原表范围及复建命令。`node scripts/morphology-malindo.mjs /path/to/files --check` 校验[来源文件](../scripts/morphology-malindo-sources.json)并逐字节比较词包。普通构建只读取词包。
- `node scripts/morphology-malindo-benchmark.mjs --check --verbose` 运行[固定样本](../tests/fixtures/morphology-malindo.txt)。每语 200 个复杂词中首选至少 170、前六候选至少 190，100 个对照词的首选误拆至多 3 个。两语共享部分题目，手选、自动语言标签、自动结构命中分别计数。
- 同一脚本加 `--index` 检查两种约定的所有词形、候选、链接和表层还原，抽查六种投射及 JSON 回读。加 `--projections` 会对全部词形在两种约定下分别检查六种投射。传本地原表目录可对照 UniMorph 印尼语及 MALINDO 已检查记录。词表部分同源，这些对照只反映覆盖和指定字段的一致性。

## 土耳其语

- [词包](../content/morphology-tr.json)使用两部标有词类的词典。副词表中只有明确标为整词的读法才会进入索引。同形的名词、形容词和有依据的派生形式分别保留为候选。[来源清单](../scripts/morphology-tr-sources.json)固定了提交、文件名和 SHA-256 校验值。[许可与编译说明](../public/licenses/turkish-morphology/README.md)列出上游来源及随附声明。在项目指定的 Node.js 环境中运行 `node scripts/morphology-tr.mjs /path/to/files --check` 可离线逐字节核对词包。
- [索引](../src/shared/morphology-tr-index.ts)按词干和可能的变体检索。[拼写规则](../src/shared/morphology-tr-forms.ts)在土耳其语内部处理大小写、和谐、软化、元音脱落和辅音重叠。每条路径都需正向还原输入。[派生](../src/shared/morphology-tr-derive.ts)最多四层，其他规则各有次数限制，总路径最多十二步。候选会保留所有中间词基、本层词缀、表层和附加方向。
- [名词](../src/shared/morphology-tr-nominal.ts)按复数、领属、格展开，支持一次关系后缀 `-ki` 后重开名词屈折。[动词](../src/shared/morphology-tr-finite.ts)区分语态、否定、能愿、时体和人称。`gelemeyebilirsiniz` 的 `gel + eme + yebil + ir + siniz` 分开记录不能和可能。标准形式把未显现的第三人称单数记在词形上，显式零词素另加 `∅` 节点。组合形式和同形词可能有多个解释，按词类与句中局部线索排序。
- 手选和地区标签优先。自动模式在印尼语和马来语之后检查土耳其语，按语言提示或拼写筛选，再查词典。若一个词只含 ASCII 字母，且印尼语或马来语也能识别，则保留初步识别结果。句法分析不加载土耳其语词典。
- `node scripts/morphology-tr-benchmark.mjs --check --all --verbose` 先核对[固定的 300 词](../tests/fixtures/morphology-tr.txt)及两种约定下的六种投射。复杂词比对词基、各步词类和词缀顺序，指定特征在根节点核对。首选至少命中 170/200，前六候选至少命中 190/200，100 个对照词至多误拆 3 个。命令中的 `--all` 还会检查全词表和合成屈折形式，并抽查投射。加 `--projections` 则对每棵候选树都做六种投射和 JSON 往返。合成检查验证结构、拼写和链接，语言质量另行评估。

### 可选外部对照

将 [UniMorph tur](https://github.com/unimorph/tur/tree/6c179ace7d2f3d7f3484020e5304c1544d07bb6b) 的 `tur` 和 [UD Turkish BOUN](https://github.com/UniversalDependencies/UD_Turkish-BOUN/tree/09521f40c90904df85524b8e0b43afba6e4c7823) 的开发、测试两个 `.conllu` 文件放在独立目录。[对照脚本](../scripts/morphology-tr-reference.mjs)校验原件哈希，保留完整分母和剔除项，按词类统计。词元可命中树中的同词类中间词基。UniMorph 另核对能映射的格、数、领属、人称、时体、语气及极性。UD 只比较有适配词类的单词词次。连字符、专名撇号及非法标点均保留在比较分母里。

本机已备 [Zemberek](https://github.com/ahmetaa/zemberek-nlp) 及依赖时，可附加[切分边界对照](../scripts/CheckTurkish.java)。以下命令在项目根目录运行，`refs` 指向上述三个原件的目录，`jars` 指向本地 Java 依赖目录。临时目录存放编译后的类文件和评测数据。普通构建和浏览器都不需要 Java、语料或外部服务。

```sh
work=$(mktemp -d)
node scripts/morphology-tr-reference.mjs "$refs" --words > "$work/words.txt"
javac -proc:none -encoding UTF-8 -cp "$jars/*" -d "$work" scripts/CheckTurkish.java
java -Xmx1100m -cp "$jars/*:$work" CheckTurkish < "$work/words.txt" > "$work/reference.tsv"
node scripts/morphology-tr-reference.mjs "$refs" "$work/reference.tsv"
```

词素边界对照按实际表层的累计位置统计，忽略专名撇号和空标记。任一参照读法的全部位置吻合即算边界一致。该指标不衡量派生方向、所有特征或特定语境下的释义。

## 其余十三种形态词典

菜单中的 26 种语言均可在本机分析单词，英语还支持本机句法分析。手选和地区标签优先。[形态选语](../src/shared/morphology-routes.ts)按文字系统和邻近语境筛选词典。孤立的拉丁字母词在土耳其语之后还可尝试他加禄语、斯瓦希里语和越南语。需要语境消歧时，语境须包含目标词，并有词条或构词证据支持该读法。例如，包含目标词的假名语境有助于区分纯汉字同形词。仍有歧义时可手选语言。

| 语言与入口 | 支持范围和边界 |
| --- | --- |
| [他加禄语](../src/shared/morphology-tl.ts) | 中缀、前缀、后缀、环缀、部分重叠和体。构成 `lumiliban` 时，先重叠 `li`，再在 `l\|iliban` 标出的位置插入 `um`。 |
| [斯瓦希里语](../src/shared/morphology-sw.ts) | 名词类别、数和处所后缀。动词区分主语、时体、宾语、否定及词干扩展。`amefua` 的两层前缀各自附着。 |
| [中文](../src/shared/morphology-zh.ts) | 字位分布、完整词和构词成分共同限制复合、派生和重叠。`对接点` 先成“对接”。并列、动宾、偏正分别标注，证据不足时保留整词。简繁按实际字形检索。 |
| [日语](../src/shared/morphology-ja.ts) | 五段动词、一段动词、部分不规则动词和形容词。可分析使役、被动、可能、否定、敬体及多个助动词连用的形式。分析 `読んでいました` 时，保留词典形 `読む` 和连用形的音变。 |
| [韩语](../src/shared/morphology-ko.ts) | 谓词变体、缩合、敬语、过去时、句末词尾和名词助词。末尾辅音在原位置复原，标注保留可读的词典形。 |
| [印地语](../src/shared/morphology-hi.ts)、[乌尔都语](../src/shared/morphology-ur.ts) | 共用[性数、格和一致规则](../src/shared/morphology-hindustani.ts)，各自检索词形。斜格单数和直接格复数可同形，后置词只参与排序。乌尔都语不自动转写印地语词形。 |
| [泰米尔语](../src/shared/morphology-ta.ts) | 数、格、有限动词的时态和人称。`மரங்களில்` 的词干、复数和处所格分别保留底层形式及表面元音符号。词典仅有原形的部分 `-am` 名词可按[规则变格](https://ccat.sas.upenn.edu/plc/tamilweb/book/chapter2/node3.html)，推导结果标为不确定。已有变格表优先，不给仅收录单数表的名词补复数。 |
| [波斯语](../src/shared/morphology-fa.ts) | 半空格、复数、领属、比较级、否定、现在与过去词干、连写完成式。只接受有依据的半空格位置。|
| [阿拉伯语](../src/shared/morphology-ar.ts) | 现代标准阿拉伯语的前附着词和后附着词、词根与词型、性、数、人称和部分格标记。三张兼容表限制词干与附着词的组合。输入带附标时按附标筛选，否则优先保留词元或语态不同的候选。 |
| [希伯来语](../src/shared/morphology-he.ts) | 冠词、介词、并列连词、性数、动词变位和有依据的词型。与阿拉伯语共用[附标比对](../src/shared/morphology-pointed.ts)，元音点保留在原文中。 |
| [越南语](../src/shared/morphology-vi.ts)、[泰语](../src/shared/morphology-th.ts) | 共用[有词项依据的复合和重叠](../src/shared/morphology-compounds.ts)。保留越南语声调及词内空格、泰语 `ๆ` 的复制范围。不把任意短语或整句切分成树。 |

[词典索引](../src/shared/morphology-dictionary.ts)将词元和词类与其他构词证据分开保存，首次使用时解压并校验。两张表按完整行的 UTF-16 顺序排列。借助字段分隔符定位完整词和记录类别，二分查找后只解析命中行，无须为每个词常驻一个映射项。普通词最多 200 个 UTF-16 码元，各语言按证据限制候选长度。`analysis.original` 保留去掉首尾空白的输入。检索键可以规范化，普通词的根形式须与输入经 NFC 规范化后相同。中缀、重叠、模板和词根用 `links` 记录位置或作用范围。显式零词素须有范式依据。只能确认拼写时可返回标为不确定的单节点树。JSON 保留特征与关系，括号文本传递类别和叶节点标签。

中文区分词典的转写维护标记和音译来源。音义兼顾的词先保留整词。只有当双字名词还出现在更长的名词词条开头、两个字各有名词证据、右边的字能充当多个复合词的中心语，且两个字在相应位置的搭配数量达标时，才会另给一个标为不确定的复合词分析。纯音译词沿用整词保护。

这十三种语言的长特征列表仅在[画布和打印视图](../src/shared/morphology-view.ts)中按项换行。单独显示印地语和泰米尔语的元音附标时可用虚线圆圈标明位置，数据只保存附标。PDF 和 XeLaTeX 将波斯语半空格、阿拉伯语和希伯来语词根的分隔点保留在各自从右至左的片段中。编译 TeX 文件需要相应的 TeX Live 字体，包括 Amiri、Shobhika、FreeSerif 和所用东亚文字的字体。网站运行无须安装 TeX。

### 离线编译与回归

按[文件清单](../scripts/morphology-dictionaries-sources.json)准备原件。Kaikki 词条保留 gzip 原件，JMdict 先校验压缩包，再解出 `jmdict-eng.json`。另需 CAMeL Morph 的现代标准阿拉伯语数据库。版本、署名、许可及改编说明见[词典说明](../public/licenses/multilingual-morphology/README.md)。[编译脚本](../scripts/morphology-dictionaries.mjs)逐份核对 SHA-256。应用构建、查询和通常的测试不需这些原件。

```sh
node scripts/morphology-dictionaries.mjs /path/to/sources --check
node scripts/morphology-dictionaries-benchmark.mjs --check --session --context --index
node scripts/morphology-dictionaries-benchmark.mjs ja ko --check --projections
```

去掉 `--check` 可从已校验的原件重新生成词包。编译和验收都能在参数末尾指定语言代码。每语 [300 项固定测试](../tests/fixtures/morphology-hashes.json)含 200 个复杂词和 100 个对照词。[验收脚本](../scripts/morphology-dictionaries-benchmark.mjs)检查形态层级、词基、指定特征、关系目标、拼写及候选顺序。手选首选至少 170 题正确，前六至少 190 题正确，对照词首选误拆不超过 3 题。`--session` 核对手选、地区标签、自动与同步入口。`--context` 使用固定语言提示句，不能代表真实语境识别率。`--index` 遍历索引并抽检六种形态理论，`--projections` 对每棵候选都检查转换和回转。普通单元回归另见[词典测试](../tests/morphology-dictionaries.test.ts)。

外部对照是可选的本机检查。按[对照文件清单](../scripts/morphology-dictionaries-reference.json)提供 UD、WIST 和 UniMorph 原件，遵守各原件的使用限制。斯瓦希里语 OPUSGV 采用开发分支中的测试文件。以下脚本只输出汇总数值，词包编译和应用不读取这些原件。

```sh
node scripts/morphology-dictionaries-reference.mjs /path/to/ud-and-wist /path/to/unimorph
```

[对照脚本](../scripts/morphology-dictionaries-reference.mjs)剔除验收题同形词和列明的开发示例。词典形相同的输入不计入变形词元匹配。库间对词界、附标和词元的定义不同，韩语的多词素字段仅在词干和结尾可分离时换算。WIST 只检查首层切分两侧与词内依存的相容性。阿拉伯语在独立审查实例中数出被候选上限截去的读法，同时要求前六项和正式实现一致。上述指标不等同于整树准确率。
