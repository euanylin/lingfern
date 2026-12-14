# 结构树

在资料库打开[结构树](https://lingfern.com/library/trees)。点击页面标题「句法树」或「形态树」即可切换模式。分析对象固定为英语。14 种界面语言只影响操作文案和助手回复语言。切换界面语言不会重选分析规则。生成、编辑和导出都可以在不配置 AI 的情况下使用。

## 建树与编辑

**句法树**支持成分树、依存树、X′ 结构、裸短语结构、派生成分树、完整成分树、简化成分树、组合范畴语法（CCG）和特征标注树。输入英语句子、短语、括号树或缩进提纲，按回车生成，按 Shift+Enter 换行。右键点击或长按节点可打开菜单。启用**移位**后，将成分拖到新的父节点，按 Esc 结束移位。依存树会调整中心词并保留词序。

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

## 在树内使用 AI 助手

点画布右上角工具栏末端的对话气泡图标打开 AI 助手。打开后图标会隐藏，点侧栏里的 **×** 或按 Esc 收起助手，图标就会恢复。电脑上可以拖动侧栏调节宽度。进出全屏会保留当前对话和未发送的输入。全屏时按 Esc 先收起助手，再按一次退出全屏。

点标题栏的铅笔图标**新建对话**，保留原对话并从空白上下文开始。点时钟图标打开**对话历史**，选择当前作品的一段对话继续提问。**助手设置 → 清空对话**只移除当前对话。打开历史或切换对话不会调用模型，也不会改动树。

结构树、写作和今日伙伴共用当前档案的写作模型与思考强度。未单独指定写作模型时，使用全局默认模型。在[设置 → API](https://lingfern.com/settings/api)中管理密钥和模型分配，也可在树内点**添加模型**或**助手设置 → API 设置**，获取可用模型或手动输入模型 ID。切换写作模型会同时影响这三个入口。

- 内置**句法树**和**形态树**两个固定技能包，各含提问、审查和修正。随当前模式切换。在输入框键入 `/` 选技能、`@` 选当前包，也可以从输入区的菜单选择。没有自定义、安装或移除入口，写作页的技能和扩展不会载入结构树。
- 直接输入问题即可提问。新对话可点**审查**或**修正**选中相应技能，按需补充要求再发送。开始对话后从输入区的 **＋** 继续选择。默认处理整棵树，选中非根节点后可在输入区改为**选中子树**。
- 审查会列出明确错误、可疑分析、合理变体和证据不足的节点。点节点可定位，再逐条接受或一次接受相容的建议。追问后仍可回到原回复处理建议。不同读法可另开候选。
- 选择 **AI 修正**后发送，或明确输入“把 n3 的词类改为 Adj”。通过校验的明确修改会直接进入草稿。展开**修改差异**查看前后值，用**撤销**和**重做**调整。可以追问，或发“复查现在的树”查看最新结果。
- 在**助手设置**菜单中开启**生成后自动审查**。它默认关闭，仅对当前打开的页面生效。手动提交普通单词、句子或短语并生成成功后触发一次只读审查。输入、拖动、切模式和导入不会自动调用。没有自动修正。
- 请求会把当前作品标识、版本、原文和树、选区、分析约定、当前技能以及近期对话发给所选服务商。选区任务也包含整树上下文。密钥用于请求鉴权。请勿在正文或树里填写密钥。停止、失败、超时、越界修改、无效连接和过期回复都不能覆盖草稿。切换作品后重新发起请求即可。

## 保存、迁移和导出

- 草稿、选中节点、对话历史和撤销记录按本机档案及作品区分。每段对话保留最近 20 条消息。刷新后按容量恢复最近最多 10 步撤销和 10 步重做。未命名的草稿及会话仅保存在本机。档案备份不含对话。
- 用**保存**给每种分析命名，在历史记录里重新打开。不同候选请用不同的名称。命名快照随查询历史同步，也包含在档案 ZIP 中。各设备在**设置 → GitHub 身份**开启**同步 AI 对话历史**后，从历史记录打开同一份命名快照，再点**对话历史**选择要继续的对话。同步只保留对话文字和变更摘要，无法重放原来的修改操作。旧句法树缺少分析字段时按英语句法树读取，保留树形和节点。
- **复制文本**会将形态树写成带标签的方括号，例如 `[Adj [N [V govern] [Suffix -ment]] [Suffix -al]]`。粘贴到输入框后按回车即可绘制。
- 需要往返编辑时导出 **JSON**，将文件内容粘贴到原输入框并按回车即可重新打开。JSON 保留节点 ID、层级、词类、注释、关联和分析约定，不包含会话和密钥。括号只表示标签与层级，不能保存全部属性。SVG、PNG、WebP、JPEG 和 PDF 用于展示。大树建议使用 SVG。
- 单树上限为 5,000 个节点、1,000 层深度，单个节点标签最多 200 字符。很长的原文或注释可能超过助手上下文或本机草稿容量。遇到容量提示时请先导出 JSON。
