# 结构树

在资料库打开[结构树](https://lingfern.com/library/trees)。点击页面标题「句法树」或「形态树」即可切换模式。在标题旁点**理论**选择分析语言。切换界面语言会保留分析设置。英语可用本地句法分析器，其他语言可以输入括号树、给出构词步骤或请助手分析。生成、编辑和导出都可以在不配置 AI 的情况下使用。

## 建树与编辑

**句法树**支持成分树、依存树、X′ 结构、裸短语结构、派生成分树、完整成分树、简化成分树、组合范畴语法（CCG）和特征标注树。输入英语句子、短语、括号树或缩进提纲，按回车生成，按 Shift+Enter 换行。右键点击或长按节点可打开菜单。启用**移位**后，将成分拖到新的父节点，按 Esc 结束移位。依存树会调整中心词并保留词序。

两种树在本地识别出多种结构时，标题旁会出现**候选**。上行显示原句或原词，下行标出结构差异。以 `I saw the man with a telescope.` 为例，`with a telescope` 可以修饰 `saw`，也可以修饰 `man`。在 X′ 结构中，选择 `PP←V'` 或 `PP←N'` 就能查看对应的树，每个候选可单独编辑。识别不需要调用 AI，能覆盖的读法取决于本地词典和分析规则。句法候选一次改变一处结构，含首选至多显示六种。直接输入括号树等已指定结构时，保留原有层级。

首次切到**形态树**时，输入框和树会显示 `ungrammatically`。从词根到整词依次是 `grammar` → `grammatical` → `ungrammatical` → `ungrammatically`。和句法树一样，清空后可以撤销，留空并重新打开页面会恢复示例。

输入其他词并按回车即可换词。以 `unlockable` 为例，`un- [lock -able]` 表示无法锁上，`[un- lock] -able` 表示可以解锁。用**候选**切换，编辑分别保留。两种结构采用不同附加次序，[宾夕法尼亚大学形态学讲义](https://babel.ling.upenn.edu/courses/Fall_2005/ling001/morphology.html)有相应说明。

| 已知信息 | 输入 | 处理方式 |
| --- | --- | --- |
| 词形 | `governmental` | 逐层显示 `govern`（V）→ `government`（N）→ `governmental`（Adj） |
| 词素边界 | `govern + ment + al`、`happy + -ness` | 尝试匹配受支持的构词步骤。只有边界证据时保留并列输入，层级由使用者核对 |
| 构词顺序 | `govern → government → governmental` | 按顺序建立中间层。也接受 `->`。这些是用户提供的步骤，仍要核对 |
| 已知层级或自定模板 | `[blackboards [blackboard black board] -s]` | 原样保留分支顺序，选中节点编辑标签 |
| 手动创建 | 在空白树上编辑 `X` | 通过节点菜单逐层添加子节点。已有草稿时可先保存，清空可撤销 |

拖动节点改变父子关系，用左右移动按钮调整同级顺序。选中节点可以编辑标签。当前草稿会自动恢复。切换到其他词之前，可用**保存**将作品命名，之后从历史记录打开。需要修改词类、特征或特殊关联时，可以指示助手修改，或在导出的 JSON 中编辑并重新导入。

## 英语形态覆盖

输入 `unpredictability`，从词根到整词依次是 `predict`（V）→ `predictable`（Adj）→ `unpredictable`（Adj）→ `unpredictability`（N）。每一步都可以单独编辑。输入 `un + predict + able + ity` 也能得到这棵树。

生成器在本机沿词典中的构词关系反向查找词基，再按词类、拼写变化和词缀的附加顺序建树。搜索采用 [Crosstem](https://github.com/droidmaximus/crosstem) 的广度优先搜索方法，结合 MorphyNet、Open English WordNet 和 SIGMORPHON 英语训练数据。详见[数据来源、许可和重建方法](../public/licenses/english-morphology/README.md)。

一个词最多显示 6 个候选。遇到多种读法时，请结合语境核对词类和层级。例如 `teachers'` 可以分析为复数后接所有格标记，单独的 `'s` 则可能有其他读法。只有词条或词类证据时，保留原词并提示「证据不足」，不把整词直接判为自由词根。下表中的自动分析受已收录的词基和规则限制。

| 类型 | 本地可生成或给出候选 | 需要补充信息或手动表示 |
| --- | --- | --- |
| 单纯词、词根 | `cat` 等自由词根，`cranberry` 中的[黏着成分](https://faculty.washington.edu/ogihara/L400/morphology1.pdf#page=11) | 未知词可保留单节点。没有证据时不推定词源或黏着成分的词义 |
| 派生与拼写 | [多层派生](https://ecampusontario.pressbooks.pub/essentialsoflinguistics2/chapter/5-8-how-to-draw-morphological-trees/)与[词类限制](https://ecampusontario.pressbooks.pub/essentialsoflinguistics2/chapter/5-5-derivational-morphology/)，如 `governmental`、`unhappiness`。`happy` 的[表层拼写](https://pressbooks.pub/essentialsoflinguistics2cl/chapter/5-2-types-of-morphology-affixes-and-beyond/)为 `happi-`，`impossible` 记录 `in- → im-` | 新词、自定词缀或多义词可补词类、切分、表层形式及附加关联 |
| 复合与混合 | `blackboards` 先复合再加复数，`sunflowerseeds` 递归复合，`truckdrivers` 含派生、复合与屈折 | 未收录的复合、并列关系、特殊中心语或多分支结构可用括号和关联输入 |
| 屈折 | `walks` 可作复数名词或第三人称单数现在时动词。还支持部分时态、分词、体、比较级和最高级。部分[人称代词](https://dictionary.cambridge.org/us/grammar/british-grammar/subject-and-object-pronouns)如 `him` 可同时标人称、数、性和格 | 结合语境区分 `her`、`walked` 等。语法特征可同时填写多项，不推定所有英语名词有语法性 |
| 转类、零形式 | `bottle` 名词或转类动词，`two sheep` 可选[零复数](https://cr.middlebury.edu/public/usoltan/intd0112a-s07-html/content/class9_morphology.pdf#page=3) | 核对词类或数量，可手动标注一元操作或显式 `∅` |
| 重叠 | [对比性重叠](https://languagelog.ldc.upenn.edu/myl/llog/SaladSalad.pdf) `salad-salad` 与[回声式重叠](https://lingphil.mit.edu/papers/steriade/steriade1988Sanskrit.pdf#page=6) `book-shmook` 记录复制对象、范围和可能功能 | 大小写、重音和语境可能影响解读。其他范围可用 `copies` 手动标注 |
| 插入与周缀候选 | [表达性插入](https://alic.sites.unlv.edu/chapter-12-3-word-formation-by-derivation/) `fan-damn-tastic` 标出插入点。[围绕词基的分析](https://linguisticapragensia.ff.cuni.cz/wp-content/uploads/sites/12/2018/07/Ales_Klegr_53-70.pdf)如 `embolden` 有理论争议，显示为待核对候选 | 仅有限英语形式。可用 `inside`、`around` 手填范围和其他分析，不推定英语存在普遍、能产的周缀规则 |
| 不规则和非串接形态 | [内部音变与补充式](https://cr.middlebury.edu/public/usoltan/intd0112a-s07-html/content/class9_morphology.pdf#page=6)如 `sing → sang`、`mouse → mice`、`go → went`，用操作和形式对应表达。部分[不规则动词](https://dictionary.cambridge.org/grammar/british-grammar/irregular-verbs)还能区分过去式与过去分词，如 `wrote / written` | 其他内部变化、间断成分和词根与词型对应可手动添加操作和关联，未提供其他语言的生成规则 |
| 截短、拼缀 | [截短与拼缀](https://msuweb.montclair.edu/~feldmana/esslli13/HanaFeldmanESSLLI2013-Day1.pdf#page=73)如 `lab`、`smog`、`brunch` 将来源片段单独记录 | 未收录的来源由用户填写。来源词不自动变成当前词的子节点 |

## 选择理论与对比结构

点标题旁的**理论**，选预设，再展开**对比**。例如先用成分树画出 `The girl loves sushi.`，选 **X-bar + DP, TP, CP**。对比图中，`The` 位于 D，`girl` 在 D 的 NP 补足语里。再看小句，主语和以 T 为中心的投射组成 TP，根部有 CP。

两幅预览会自动适应可用空间，在窄屏上按应用前、应用后的顺序上下排列。点方括号文本旁的复制图标，即可复制对应的完整结构，无需先应用到当前树。大于 240 个节点的树只显示可复制的括号文本。

确认后点**应用到当前树**。这一步可以撤销和重做。关闭面板会放弃尚未应用的树形变化。**高级设置**中的名称和**保存**用于保存自定义预设，**设为默认**影响当前档案后续的本地生成，句法和形态分别保存。**恢复默认**清除该模式的自选默认值，保留已命名的预设。

### 句法分析

| 预设 | 采用的分析 |
| --- | --- |
| Basic Phrase Structure | 以 S、NP、VP 等为基础，允许多分支，保留显式从句边界 |
| Introductory Linguistics | 采用简化短语结构，嵌入句可有 CP。可按课程约定另选 IP 或 TP |
| Standard X-bar | 区分中心语、中间投射与最大投射。以 NP 分析名词短语，用 TP 表示小句 |
| X-bar + DP | 用 D 作为名词性结构的中心语。允许空 D，代词可直接占据 D |
| X-bar + DP, TP, CP | 在上述分析中为适用的根句也建立 CP |
| Government and Binding | 采用 IP、CP、X′、低位主语和语迹。可请助手讨论格、题元角色、管辖、约束、深层与表层位置及空语类 |
| Minimalist Syntax | 采用二分合并、简化的裸投射、DP、TP、CP、适用的 vP 与低位副本。可请助手说明内合并、外合并、Agree 和特征赋值的依据 |

在**高级设置**中可以单独调整 DP、空 D、小句形式、CP 范围、VP 内主语、轻动词 v、分支和投射。方向可统一指定，也可按短语类别指定。方向影响补足语分析和无声中心语的位置，保留输入的表面词序。完整 X′ 和裸投射采用二分，VP 内主语的高位落点需要 IP 或 TP。若设置冲突，先调整面板提示的选项。

额外投射只在识别到相应结构时加入。例如，`John did not leave.` 中的 `not` 可进入 NegP，`He is happy.` 的表语可用 PredP。VoiceP、AspP、ModP、AgrP、NumP、DegP 和 PossP 也取决于已有分析。语义、配价和控制关系需要结合上下文核对。可比较 `John persuaded Mary to leave.` 和 `John promised Mary to leave.` 中 PRO 的控制者。

**移位**可选语迹或副本。低位副本用带下标的尖括号文本指回高位成分。**显示**控制索引、箭头、低位副本、空成分、一元投射、中间投射、X⁰ 和撇号样式。隐藏后数据仍在，重新勾选即可查看。所选预设代表一种教学分析。助手可以比较其他假设，本地规则只核对可计算的约束，不能证明某个完整推导、语义解释或特征系统成立。

### 形态分析

**Traditional Morphology** 保留逐层构词关系，**Distributed Morphology** 把有类别依据的词根和赋类成分分开表示。可在**高级设置**中选择六种分析框架。

| 框架 | 结构中可以检查的内容 |
| --- | --- |
| Morpheme-based | 词根、词基、词缀和逐层结构，包括同一词形的不同附加顺序 |
| Lexeme-based | 词位之间的构词关系、输入输出词类和屈折形式 |
| Item and Arrangement | 有边界证据的单位按顺序排列。内部音变、重叠等保留对应结构 |
| Item and Process | 对词基的操作及其输出，例如 `mouse → mice` |
| Word and Paradigm | 完整词形、词位及当前范式格。例如 `went` 关联 `GO` 与过去时。`?` 表示特征待定，其他格需要另给证据 |
| Distributed Morphology | 词根、赋类与功能中心语及其表层实现。例如 `teachers` 可显示 √TEACH、v、n 和 Num。词汇插入与异形态的选择仍需语言材料支持 |

先选**分析语言**，再给出已有的非英语构词步骤。例如土耳其语 `ev → evler → evlerim`、印度尼西亚语 `buku → buku-buku`、他加禄语 `sulat → sumulat`、阿拉伯语 `k-t-b → kataba`。系统按所给形式记录附加、复制、插入或交错对应。这些步骤是使用者提供的分析线索。单独输入一个未切分的非英语词时，本地会保留原词，完整分析需要补充材料或使用助手。

## 在树内使用 AI 助手

点画布右上角工具栏末端的对话气泡图标打开 AI 助手。打开后图标会隐藏，点侧栏里的 **×** 或按 Esc 收起助手，图标就会恢复。电脑上可以拖动侧栏调节宽度。进出全屏会保留当前对话和未发送的输入。全屏时按 Esc 先收起助手，再按一次退出全屏。

点标题栏的铅笔图标**新建对话**，保留原对话并从空白上下文开始。点时钟图标打开**对话历史**，选择当前作品的一段对话继续提问。**助手设置 → 清空对话**只移除当前对话。打开历史或切换对话不会调用模型，也不会改动树。

结构树、写作和今日伙伴共用当前档案的写作模型与思考强度。未单独指定写作模型时，使用全局默认模型。在[设置 → API](https://lingfern.com/settings/api)中管理密钥和模型分配，也可在树内点**添加模型**或**助手设置 → API 设置**，获取可用模型或手动输入模型 ID。切换写作模型会同时影响这三个入口。

- 直接描述任务即可。问「这里为什么是 NP？」可以讨论依据，问「换成 DP 有什么区别？」可以比较分析。明确要落到树上时，可说「这次用 DP 分析」或「检查一下，有问题直接处理」。需要独立建树时，把原句或词形和要求一起发给助手。模型对含蓄表达的判断可能有误，请检查结果。
- 默认可处理整树。点选节点后，输入区的**选中子树**会限制操作范围。局部投射可以单独改变一个句法成分。展开回复中的**已应用**或**修改差异**可查看节点变化。当前版本可从对应回复直接撤销上一步。编辑器也提供**撤销**和**重做**。
- 对话里的单次要求只改变这次得到的分析。可以明确说「这段对话都用 X-bar」或「这棵树以后用 IP」。会话偏好在当前页面内有效，树的配置跟随草稿。全局默认值只能在理论面板设置。
- **AI 审查**只给出发现和建议。点节点可定位，逐条接受或合并相容的建议。若候选已列出，可以说「第二种」或「都不用」。采用不同读法会保留原树和其他有效候选。选 **AI 修正**后直接发送可处理明确错误。无效步骤会使整组更改停止。
- 句法和形态技能都包括解析、审查、编辑、解释和歧义分析。句法另有成分测试，形态另有构词分析。在**理论 → 技能**中启停任务或填写自定义指引，用 `/`、`@` 或 **＋** 指定本轮的技能或技能包。内建技能的名称和指引用英文编写，仍可用当前界面语言搜索。写作页导入的扩展与树内指引分开。
- 有树或原文时，选好技能即可直接发送。例如在中文界面输入 `/歧义分析`，选择 **Structural Ambiguity** 或 **Morphological Ambiguity**，再按回车。助手按界面语言说明不同读法，保留当前树。选择技能本身不会发出请求。单独发送编辑技能可修正明确错误，只有原文时可用解析技能建树。需要限定问题或指定回复语言时，再补充说明。
- **助手设置 → 生成后自动审查**默认关闭，仅对当前打开的页面生效。手动提交普通单词、句子或短语并生成成功后触发一次只读审查。输入、拖动、切模式和导入不会自动调用。自动和手动审查都保留原树。可读的意见会显示在对话里，只有通过校验的修改建议才有采用按钮。
- 请求会向选定服务商发送原文、当前树、选中位置、分析配置、任务指引、待处理选项和近期对话等信息。选区限制写入范围，分析仍可参考整树。大树优先发送选中节点、祖先和邻近节点，必要时补取一次局部内容。转换前的底稿不随当前树发送。请勿在输入、树或自定义指引中放入凭据。
- 助手会核对树的连接、原词或词序、引用、当前理论的硬性规则以及请求时的草稿状态。数据错误和明确冲突会阻止写入。需要语境、可选分析和纯标注差异留给审查。停止、失败、过期回复和越界操作均不会覆盖当前编辑。工具参数有误时，助手最多自动请求一次修正。只读审查可以改用同一模型的文字回答。若连接中断或请求超时，确认当前内容后可点**重试**。

## 保存、迁移和导出

- 草稿、选中节点、对话历史和撤销记录按本机档案及作品区分。每段对话保留最近 20 条消息。刷新后按容量恢复最近最多 10 步撤销和 10 步重做。未命名的草稿及会话仅保存在本机。档案备份不含对话。
- 用**保存**给每种分析命名，在历史记录里重新打开。不同候选请用不同的名称。命名快照随查询历史同步，也包含在档案 ZIP 中。各设备在**设置 → GitHub 身份**开启**同步 AI 对话历史**后，从历史记录打开同一份命名快照，再点**对话历史**选择要继续的对话。同步只保留对话文字和变更摘要，无法重放原来的修改操作。旧句法树缺少分析字段时按英语句法树读取，保留树形和节点。
- **复制文本**会将形态树写成带标签的方括号，例如 `[Adj [N [V govern] [Suffix -ment]] [Suffix -al]]`。粘贴到输入框后按回车即可绘制。
- 需要往返编辑时导出 **JSON**，将文件内容粘贴到原输入框并按回车即可重新打开。JSON 保留节点 ID、层级、词类、注释、关联、分析约定、树的理论和显示设置。转换后的 JSON 还可能含转换前的底稿，分享前请一并检查。文件不包含对话和密钥。括号只表示标签与层级，不能保存全部属性。SVG、PNG、WebP、JPEG 和 PDF 用于展示。大树建议使用 SVG。
- 单树上限为 5,000 个节点、1,000 层深度，单个节点标签最多 200 字符。很长的原文或注释可能超过助手上下文或本机草稿容量。遇到容量提示时请先导出 JSON。

## 理论参考

[Essentials of Linguistics 的 X′ 章节](https://ecampusontario.pressbooks.pub/essentialsoflinguistics2/chapter/x-bar-theory-introduction/)说明中心语与投射，[成分测试章节](https://ecampusontario.pressbooks.pub/essentialsoflinguistics2/chapter/identifying-phrases-constituency-tests/)说明如何交叉验证成分边界。DP 分析可参阅 [Abney 的名词短语研究](https://dspace.mit.edu/bitstream/handle/1721.1/14638/18147826-MIT.pdf#page=3)。移位、选择关系、提升与控制可对照 [MIT 句法学讲义](https://ocw.mit.edu/courses/24-902-language-and-its-structure-ii-syntax-fall-2003/pages/lecture-notes/)。关于 Merge 与 Agree 的一种分析见 [Minimalist Inquiries 课程讲义](https://ocw.mit.edu/courses/24-952-advanced-syntax-spring-2007/9f8a608c5dbdebc17fad85a6031e7429_minimalist_hdt.pdf)。

形态模型的区分可对照 [Hockett 的语法描写模型](https://babel.ucsc.edu/~hank/Hockett.pdf#page=1)和 [Introducing Morphology 的理论讨论](https://www.cambridge.org/highereducation/books/introducing-morphology/301B4B3CEB4045756E2112603B719426/theoretical-challenges/D15CDE4D340350614F619B5B31D588A2)。分布式形态学可参阅 [Embick 与 Noyer 的句法和形态接口论述](https://academic.oup.com/edited-volume/28175/chapter-abstract/213049359)及 [Marantz 关于词汇插入和阻断的讲义](https://web.mit.edu/marantz/Public/StonyBrook/MarantzBlckngHO.pdf)。
