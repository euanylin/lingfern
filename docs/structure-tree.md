# 结构树

[选英语解析器](#选择英语离线分析器) · [比较读法](#比较读法) · [分析单词](#分析单词) · [理论与预设](#选择理论与对比结构) · [AI 助手](#在树内使用-ai-助手) · [保存与导出](#保存迁移和导出)

在资料库打开[结构树](https://lingfern.com/library/trees)。点击页面标题「句法树」或「形态树」即可切换模式。**分析语言**默认为**自动**。每次生成时，编辑器在本机结合文字系统、[ELD](https://github.com/nitotm/efficient-language-detector-js) 和本地词典识别语言。括号树按叶节点的词项判断。切换界面语言不会改变分析语言。

短词、混合语言和相近语言可能难以区分。证据不足时通常沿用英语规则。在支持理论预设的树型中，点标题旁的**理论**可手动指定语言，也可以把「自动」保存到个人预设。

英语句法分析可在本地完成。形态树的 26 种菜单语言均有本地分析器。每种语言的词典和规则覆盖范围不同。选择语言后，陌生词可以保留为整词。当前语言和树型缺少本地分析器时，在原文框按 **Enter** 会打开 AI 助手，使用当前配置的模型解析原句或单词。请求包含本次输入、分析设置和启用的解析指引，不附带原树内容和聊天记录。按 **Shift+Enter** 可以换行。括号树、缩进提纲、依存记法、构词步骤和导入文件在本地处理。本地解析失败时只显示错误，原文不会自动转发。

未配置模型、离线或解析失败时，原树和输入保留。配置好模型或恢复联网后，再按 **Enter** 提交。结果通过原文、词序和结构校验后才会应用，可撤销。解析期间改写原文会使本次请求失效。

切换树型和设置理论都不会自动发送原文。对于需要助手解析的语言，如果原文和语言未变，且生成后还没有手动修改，编辑器会先尝试在本机转换成分树、X′ 结构和裸短语结构。若缺少词类信息、含有局部理论或转换未通过校验，画布会保留原树。可先在**理论**中选择预设，点**用于下次解析**，再回到原文框按 **Enter**。

例如，同一句「我读书」选 **DP TP CP** 时，检查 CP、TP、DP 的中心语和中间投射。选 **GB NP IP CP** 时，检查 IP 和主语在谓词内部的语迹。助手给出足够的成分和词类信息时，编辑器会在本地按所选理论补齐投射。遇到无法确定的结构，最多请求同一模型修正一次。仍有冲突时保留原树。通过检查的分析仍可能有词类、附着位置或语义上的歧义。

## 建树与编辑

**句法树**支持成分树、简化成分树、特征标注树、X′ 结构、裸短语结构、依存树和 CCG 推导树。输入英语句子、短语、括号树或缩进提纲，按 `Enter` 生成，按 `Shift+Enter` 换行。

- 焦点在节点上时，`↑` 和 `↓` 按树的顺序移到上一个或下一个可见节点，`←` 返回可见的父节点，`→` 进入第一个可见子节点。`Home` 和 `End` 跳到首尾节点。移动焦点不会改变已选节点。
- 按空格键选中节点，再按 `Enter` 编辑标签。右击、长按或按 `Shift+F10` 打开节点菜单。按 `8` 查看快捷键。
- 有**移位**选项时，开启后可把成分拖到新的父节点。用键盘时，在起点按 `5` 开启移位，用方向键找到新父节点，按 `Enter` 确认，按 `Esc` 退出。依存树会更换中心词，词序不变。

同一中心词的直接依存词按画面中的词序排列。读屏软件可获取节点层级、在兄弟节点中的位置、父节点名称和依存关系。同名节点还会标出次序。例如，`Kim` 的描述 `saw · nsubj · 1/2` 表示它是 `saw` 的主语，也是两个 `Kim` 中的第一个。

点标题旁的**样式**调整外观。面板只显示当前树能用的选项。例如，树上有可见的移位关系或叶节点连线时，才会出现**移位箭头**。本机会按档案记住各项选择，新建或重新生成句法树时沿用。打开已保存的树会先还原该树的样式，只查看它不会改动记忆。在旧树上调整一项，只更新这一项的记忆。点**恢复默认**后，当前树和以后生成的树都使用默认样式，移位箭头开关单独记忆。

**样式 → 移位箭头**默认关闭。打开后，箭头从语迹或低位副本指向同一条链上下一处可见的落点。连线按可用空间从节点侧面或底部接入。看不到语迹或副本时，可到**理论 → 显示**检查空成分和低位副本。关闭箭头仍会保留移位关系和下标。

移位顺序由树的层级和共指标决定，与文字方向和节点在画布上的左右位置无关。同一条链跨越不同理论的子树时，每个低位位置按所在子树的设置使用语迹或副本。切换树型后，只连接新结构中保留的移位位置。CCG 推导树通过范畴和组合规则表示抽取，不绘制短语移位箭头。

**顶部对齐**从根节点向下逐层排列。**叶节点对齐**把叶节点排在同一行。**底部对齐**从叶节点向上排列各层。移位线会就近避开节点、分支和其他箭头，在叶节点或底部对齐时也可绕到末行下方。无法绕开的交点会留出一小段空隙。依存树用弧线表示依存关系，箭头指向依存词，关系名标在弧线上方。

在**样式**中打开**多词短语三角形**，自动生成器会把 `the old book` 这样的简单短语合为一个叶节点，在上方绘制三角形。**连续词合为短语**也可单独使用，还能合并修饰语旁的连续词。自动合并保留从句边界、语迹和移位编号。关闭这两项可恢复原来的逐词分析。直接改写合并后的短语或手动调整结构后，如需回到原分析，请用撤销。

在样式面板中，可以按节点类型着色、给同名的非末端节点自动编号、隐藏末端连线，以及调整对齐方式、字体、字号和层间距。自动编号仅用于排版，会跳过树中已有的数字共指标。例如移位链已使用 ₁ 和 ₂ 时，同名节点从 ₃ 开始编号。打开**实时绘制括号树**后，输入有效的括号树即可更新画布。手写括号树保留原有的分支，可用双引号包裹多词节点，或打开**连续词合为短语**后再输入。输入框会高亮光标所在的括号范围。

### 选择英语离线分析器

点句法树顶部的**算法**，或在**离线内容 → 参考资料 → 句法树**中选择树型。默认勾选**自动选用已安装的最高精度算法**。每种树型按下表从左到右选择设备支持、已安装且依赖齐全的第一个模型。没有可用模型时使用内置规则。自动选择不会发起下载。

在菜单中手动选择算法，或取消勾选来固定当前算法。偏好按本机档案和树型分别保存。之后安装新模型不会覆盖手动选择。缺少所选模型时会临时回退，重新安装后即可继续使用。重新勾选可恢复自动选择。

| 树型 | 可选模型 | 所选模型不可用或结果未通过校验时 |
| --- | --- | --- |
| 成分树 | AJ-BERT、Stanza、Charniak | 选用 AJ-BERT 或 Stanza 时，先尝试已安装的 Charniak，必要时再使用内置规则 |
| 依存树 | Stanza、UDPipe | Stanza 可回退到 UDPipe，最后使用内置规则 |
| CCG 推导树 | Hol-CCG | 使用内置规则，部分推导可能不完整 |
| X′ 结构、裸短语结构、简化成分树、特征标注树 | Stanza、Charniak | Stanza 可回退到 Charniak，最后使用内置规则 |

选择**内置规则**可跳过模型，无需卸载已下载的资源。选择模型时，菜单会列出已安装状态或尚需下载的总量。两个 Stanza 模型和 AJ-BERT 共用 UDPipe，下载时会自动勾选缺少的依赖。也可勾选**英英词典**供离线分析参考。核对资源和大小后点**下载并安装**。

**算法**按钮显示首选项。本次会话里生成的英语树会在原文框上方标出实际使用的算法。打开面板可查看**当前树**，例如“Stanza → UDPipe”表示本次采用了 UDPipe 的结果。改选算法会保留当前树、待提交的文字和撤销记录。要对未手改的自动生成树再次分析，可点**重新解析**。手改树、括号树和待提交的输入不会显示这个按钮。原文框按回车仍可主动提交。

<a id="桌面端使用-aj-bert"></a>
#### 在手机、平板和电脑上使用 AJ-BERT

1. 在英语成分树的**算法**面板中勾选 AJ-BERT 资源。保持自动选择即可在安装完成后优先使用它。首次下载 AJ-BERT 和 UDPipe 共约 158.3 MiB，已有 UDPipe 时约 142.2 MiB。可加选约 7 MiB 的 Charniak 备用。首次安装三包时建议预留约 331 MiB 存储空间，浏览器清理临时文件后约占 165.3 MiB。运行时页面的内存占用可能超过 1 GiB。
2. 确认已勾选所需资源，点**下载并安装**。完成后点**重新解析**或在原文框按回车。AJ-BERT 只用于英语成分树，需要浏览器支持 WebAssembly SIMD。
3. 如提示文件校验失败，联网后展开**重新下载**，只修复提示的包。内存紧张时可选 **Charniak · 轻量**。手选 **Stanza · 标准** 会固定使用标准模式。要恢复默认顺序，请重新勾选**自动选用已安装的最高精度算法**。

自动选择看的是解析开始前的可用资源。若首选的 AJ-BERT 已暂停运行或结果未通过检查，编辑器会跳过 Stanza，尝试已安装的 Charniak，再回退到内置规则。这样可以避免为同一句话连续加载两个大型模型。AJ-BERT、两个 Stanza 包和 Hol-CCG 通过资料库直接下载。形态词典随应用提供，无需安装这些句法模型。

长句尤其需要核对主句谓语、从句边界和空位。出现多种读法时，可以逐一比较。

### 英语长句和标点

在 `Which report did she say that John filed before the train arrived?` 中，`Which report` 和 `filed` 后的语迹共用下标。`before` 引出的时间从句修饰 `filed`。如果主语还带有关系从句，关系词和它的语迹另用一组下标。建议或要求类动词后的 `that` 从句可用虚拟式，原形动词标为 `VB`，X′ 结构用 `T subj` 表示这种读法。

判断语迹位置时，可以把疑问词放回原处。`Who did she tell not to leave?` 询问被告知的人，语迹在 `tell` 后。`Which book did she tell him not to read?` 中已经有 `him`，语迹在 `read` 后。两句的 `not` 都修饰不定式中的谓语。

关系代词省略时也可以这样判断。`The book we have is old.` 中，`we have` 修饰 `book`，宾语空位在实义动词 `have` 后。`The book we have bought is old.` 中，`have` 是完成时助动词，空位在 `bought` 后。两句的主句谓语都是 `is old`。

嵌入问句也要检查宾语位置。`She asked which book to read.` 中，`which book` 是 `read` 的宾语。`What did you use to open the door?` 中，`open` 已有宾语 `the door`，`What` 询问使用的工具，语迹在 `use` 后。

并列结构要看两边的成分。`She knows who he is and where he lives.` 中，两个嵌入问句共同作 `knows` 的补语。`I knew what it was and told him.` 中，并列的是 `knew` 和 `told` 所在的两个动词短语。

同一个 `-ing` 形式也能作名词修饰语。比较 `I think that washing machines save time.` 和 `I think that washing machines saves time.`。第一句说洗衣机能省时间，`machines` 是复数主语的中心词。第二句说清洗机器能省时间，`washing machines` 是[主语从句](https://universaldependencies.org/en/dep/csubj.html)，`machines` 作 `washing` 的宾语。没有明确的主谓一致线索时，还需要结合语境。

省略 `that` 时，先看前面的动词能接什么补语。`I think reading matters.` 中，`reading` 作 `matters` 的主语，整个从句作 `think` 的补语。`I remember reading books.` 中，`reading` 直接作 `remember` 的补语，`books` 是 `reading` 的宾语。

#### 标点和引语

成分树参照 [Penn Treebank 标点指南第 3 节](https://languagelog.ldc.upenn.edu/myl/PennTreebank1995.pdf)。`[. ?]` 中的点是句末标点的类别，问号是原文的符号。句末符号通常挂在全句最外层，引语内部的标点留在引语中。简化成分树省略标点。输入缺少问号时，分析器仍可根据疑问短语和倒装识别问句，不会自动补写问号。

依存树参照 [Universal Dependencies 的 punct 规则](https://universaldependencies.org/u/dep/punct.html)。并列项之间的逗号通常连到后一项，成对的引号、括号或插入语两侧的逗号尽量连到所包围成分的同一个中心词。手写和导入的依存关系按原标注保留。

在 `“Can I go?” asked my sister.` 中，`sister` 是 `asked` 的主语，引语谓语 `go` 以 [ccomp](https://universaldependencies.org/u/dep/ccomp.html) 连到 `asked`。问号连到 `go`，外层句号连到 `asked`。转述语插入一句话中间时，如 `They will, I think, arrive early.`，插入语的谓语 `think` 以 [parataxis](https://universaldependencies.org/u/dep/parataxis.html) 连到 `arrive`。

在 `“Which book,” the teacher asked us, “did you buy?”` 中，两段引语组成同一个问句。`Which book` 仍对应 `buy` 的宾语位置，`asked` 是插入语的中心。引号、两处逗号和问号都保留在原位。若口语中有人停顿后重新起句，如 `I — I think it works.`，本地规则会把第一个 `I` 和破折号标在 `EDITED` 内，依存树以 [reparandum](https://universaldependencies.org/u/dep/reparandum.html) 将第一个 `I` 连到第二个。

附加问句有自己的主语和谓语。在 `She will leave, won’t she?` 中，逗号随附加问句，附加问句的助动词以 [parataxis](https://universaldependencies.org/u/dep/parataxis.html#tag-questions) 连到 `leave`，句末问号标记整个问句。

逗号后也可能是完整问句、请求或语气词。`She is right, do you agree?` 中，`agree` 有自己的主语 `you`，`do` 是助动词。`Close the door, please.` 中，`please` 以 `discourse` 连到 `Close`。两边的动作还可能共用主语，如 `She made dinner, washed the dishes.` 中的 `made` 和 `washed`，这时逗号连到后一个动词。

在 `@Mina, I agree.` 中，`I` 是主语，`@Mina` 作为[称呼语](https://universaldependencies.org/en/dep/vocative.html)连到 `agree`，逗号随称呼语。若写成 `@Mina replied.`，账号自身可以作主语。带冒号的明确转发署名如 `RT @Mina:` 则按 [Tweebank 的分析](https://aclanthology.org/N18-1088/)保留在话语层。

自动生成依存树时，按[英语 UD 分词原则](https://universaldependencies.org/en/index.html#tokenization-and-word-segmentation)区分拼写单位和句法词。成分树中的 `well-known` 可在依存树中展开为 `well`、连字符和 `known`，`e-mail` 等带前缀的词保留原样。`15%` 中的数字修饰百分号。不同语料库对连字符、缩写和标点的标注存在差异。

#### 时间、主语和省略

时间表达要看它修饰的成分。`I am leaving at 8am.` 中，第一个 `am` 是助动词，第二个 `am` 修饰时间 `8`。在 `The 8 pm meeting was short.` 中，整个时间表达修饰主语中心词 `meeting`。`Next year we will start.` 中，`Next year` 是句首时间状语，省略逗号也能识别。

遇到 `It is clear that they left.` 一类外置主语结构时，`It` 标为 [expl](https://universaldependencies.org/u/dep/expl.html)，从句谓语 `left` 以 [csubj](https://universaldependencies.org/en/dep/csubj.html) 连到 `clear`。介词短语的修饰范围、关系从句边界和省略成分有时需要结合上下文判断。CCG 树中的 `?` 表示该处未能完成类别组合。

如果不定式的动词已经省略，例如回答 `I want to.`，依存树按 [UD 省略规则](https://universaldependencies.org/v2/ellipsis.html)用 `to` 表示保留下来的补语，标为 `xcomp`。树上不会凭空补出一个动词。

系词问句参照 [UD 英语系词规则](https://universaldependencies.org/en/dep/cop.html)。`What is that?` 中 `What` 是表语，依存树以它为根，`that` 是主语。`What is wrong?` 中 `What` 作主语，`wrong` 是根。主语后面还可能有省略关系代词的从句。比较 `What is the book he is reading?` 和 `What is the teacher you met doing?`，前一句的 `he is reading` 修饰 `book`，后一句的 `doing` 是主句谓语。

### 带标签的括号记法

复制依存树时，每行依次列出编号、词形、中心词编号和依存关系。其他句法树采用[带标签的方括号](https://lexicon.hum.uu.nl/zoek.pl?lemma=Labeled+bracketing&lemmacode=577)。每对括号先写类别，再按词序写子成分。例如 `[S [NP [DT The] [NN student]] [VP [VBD left]]]`。用双引号将多词文本放在同一个叶节点中，例如 `[NP "the student"]`。在当前 CCG 推导树中原样粘回刚复制的文本，会保留 CCG 树型。若要在其他设备或新画布上恢复树型和分析设置，请使用 JSON。

短语和语迹共用下标。例如 `[CP [DP_i [D Which] [N book]] [C′ [C did] [TP [DP Jo] [VP [V read] [DP t_i]]]]]` 中，`t_i` 对应整个 `DP_i`。也可以写成 `DP_1` 和 `t_1`。`V^0` 表示带上标的词头。字母下标也可用于低位副本，如 `[DPᵢ Kim]` 和 `⟨Kim⟩ᵢ`。继续移位时沿用原来的下标。有多个低位位置时，在想要还原的位置选择**取消移位**。

也可输入 [Penn Treebank](https://languagelog.ldc.upenn.edu/myl/PennTreebank1995.pdf) 风格的单棵圆括号树，如 `((S (NP-SBJ (NNP Kim)) (VP (VBD left)) (. .)))`。复制时统一用方括号，保留功能标签。编辑器可识别 `WHNP-1` 与 `(-NONE- *T*-1)` 的配对。整棵树切换到副本分析时，副本和落点使用对应的数字下标，原始树保留 Penn 记法。

**叶节点连线**是可选的绘图语法。例如 `[S [NP Kim] [VP [V^0 saw] [NP "the book" ->1]]]` 中，三个叶节点从左到右是 `Kim`、`saw` 和 `the book`。`->1` 从 `the book` 指向 `Kim`，`<-1` 方向相反，`<>1` 在两端都显示箭头。每个叶节点后最多写一条连线指令，用空格分隔。序号从 1 开始，必须指向树中另一个叶节点。手写连线优先，不能据此判定句法移位成立。关闭移位箭头后再复制，可省去连线指令。复制时只按可见叶节点重新计算序号。

### 怎样读移位箭头

以下规则用于解释这套教学预设。自动连线只检查树中标出的结构，无法单独验证语义、岛约束或推导中省略的步骤。

- **落点**。同一编号须有唯一的高位成分。它不能包含自身的低位位置，且须对该位置形成[成分统制（c-command）](https://gawron.sdsu.edu/syntax/lectures/lec3.htm)。编辑器沿高位成分向上找到第一个分叉，检查空位是否在另一个分支中。一元标签按同一个位置处理。普通重复下标、排版编号和 `PRO`、`pro` 的共指关系都不足以产生箭头。[MIT 句法学第 11 讲](https://ocw.mit.edu/courses/24-902-language-and-its-structure-ii-syntax-fall-2015/652fd9df69a4c84a71863b89118daaca_MIT24_902F15_Class11.pdf)讨论了控制结构中的 PRO。
- **短语和中心语**。自动生成的疑问短语以[整个短语](https://ocw.mit.edu/courses/24-902-language-and-its-structure-ii-syntax-fall-2015/c8a77ae46237e0acaa426a2e1cb5e61a_MIT24_902F15_Class4.pdf#page=20)为落点。即使只有一个 `who`，有 `WHNP` 时也标在 `WHNP` 上。`What are you doing?` 在这里的 X′ 分析中有两条链。宾语位置的 `t₁` 指向含 `What` 的 `NP₁`。助动词沿 `V` 下的 `t₂`、`T` 下的 `t₂` 到达 `C` 下的 `are₂`。GB 预设使用 `I`。明确标为中心语的空位不能充当名词短语的中间落点。
- **被动句里的疑问主语**。在 `Who has been invited?` 的自动分析中，`invited` 后的受事先移到主语位置（A 移位），再到句首的疑问短语位置（A′ 移位）。两步共用一个下标。`Who was talked to?` 的原位在介词 `to` 后。`Who has sung?` 是主动完成时，不能仅凭过去分词推断宾语空位。手写树只按已标出的位置连线。可参阅 [SDSU 关于疑问移位和被动句的讲义](https://gawron.sdsu.edu/syntax/course_core/final11/wh_movement.pdf#page=7)。
- **连续移位和并列抽取**。同一条链按树中保留的层级逐步连接。隐藏某一步时，连到下一处可见位置。同层空位之间不猜顺序。低位副本须与高位成分的读出内容相符。对于[并列抽取](https://users.metu.edu.tr/home102/martina/wwwhome/NELS_2017_handout_15.10.2017_final_NF.pdf#page=3)，例如 `What did John buy and Mary sell?`，`buy` 和 `sell` 后的空位分别指向同一个 `What` 所在的短语。两个并列分句各有疑问短语时，分别建立移位链。
- **不同的链**。在 `The book I read was written by Mary` 的成分树中，`read` 后的空位对应关系从句修饰的 `The book`，`written` 后的空位对应完整主语 `The book I read`。分别编号可以区分这两种关系。这里的零关系从句用简化的先行项与空位关系表示，图中没有额外补入空算子。[MIT 句法学第 8 讲](https://ocw.mit.edu/courses/24-902-language-and-its-structure-ii-syntax-fall-2015/f0dfb029367851998eda3baf1ca42127_MIT24_902F15_Class8.pdf#page=10)讨论了被动句中的 A 移位。

### 比较读法

自动分析英语句子时，输入框旁有时会提示核对主句、从句边界或并列范围。例如，两个本地依存解析器对主句谓语的判断不同，或多个从句相互嵌套时，可以先检查提示所指的部分。提示只给出复核方向，不提供正确率。没有提示也可能存在错误。

本地识别出多种结构时，标题旁的**候选**按钮显示当前读法。点开后可直接比较不同的附着位置、词类或构词方式。自动生成的英语句法树还可从输入框旁点**对比候选**，打开同一份列表。有多种合理读法时，优先显示读法差异。切换候选可以查看和单独编辑每棵树，识别和切换都不需要调用 AI。

例如，`I saw the man with a telescope.` 中的 `with a telescope` 可以修饰 `saw`，也可以修饰 `man`。在 X′ 结构中，选择 `PP←V'` 或 `PP←N'` 就能查看对应的树。`I met the sister of the teacher who lives nearby.` 中的 `who lives nearby` 可以修饰 `sister` 或 `teacher`。候选取决于本地解析结果和词典，每次改变一处分析，含首选至多显示六种。直接输入括号树等已指定结构时，保留原有层级。

感知动词后的名词也可能有两种读法。用本地规则分析 `I saw the bus stop.` 时，**候选**中的 `NP` 表示“我看见了公交站”，`NP + VB` 表示“我看见公交车停了下来”。在依存树中，前一种读法的宾语是 `stop`，后一种的宾语是 `bus`，`stop` 是[开放式补语](https://universaldependencies.org/en/dep/xcomp.html)。

## 分析单词

首次切到**形态树**时，输入框和树会显示 `ungrammatically`。从词根到整词依次是 `grammar` → `grammatical` → `ungrammatical` → `ungrammatically`。句法树和形态树清空后，若不再编辑，重开编辑器时会恢复示例。若在空树上开始了新对话，重开时会保留空树和对话。

用**理论 → 分析语言**手动指定语言，再输入一个词。以下各节按语言列出可试的例子和分析范围。

- [英语](#英语形态覆盖) · [法语](#法语形态覆盖) · [意大利语、西班牙语、葡萄牙语](#意大利语西班牙语葡萄牙语形态覆盖)
- [德语、俄语、波兰语、匈牙利语、芬兰语](#德语俄语波兰语匈牙利语芬兰语形态覆盖) · [印尼语和马来语](#印尼语和马来语形态覆盖) · [土耳其语](#土耳其语形态覆盖)
- [中文、日语、韩语、他加禄语、斯瓦希里语、印地语、泰米尔语、波斯语、乌尔都语、阿拉伯语、希伯来语、越南语、泰语](#其他十三种语言的形态覆盖)

输入其他词并按回车即可换词。以 `unlockable` 为例，`un- [lock -able]` 表示无法锁上，`[un- lock] -able` 表示可以解锁。用**候选**切换，编辑分别保留。两种结构采用不同附加次序，[宾夕法尼亚大学形态学讲义](https://babel.ling.upenn.edu/courses/Fall_2005/ling001/morphology.html)有相应说明。

| 已知信息 | 输入 | 处理方式 |
| --- | --- | --- |
| 词形 | `governmental` | 逐层显示 `govern`（V）→ `government`（N）→ `governmental`（Adj） |
| 词素边界 | `govern + ment + al`、`happy + -ness` | 尝试匹配受支持的构词步骤。只有边界证据时保留并列输入，层级由使用者核对 |
| 构词顺序 | `govern → government → governmental` | 按顺序建立中间层。也接受 `->`。这些是用户提供的步骤，仍要核对 |
| 已知层级或自定模板 | `[blackboards [blackboard black board] -s]` | 原样保留分支顺序 |
| 手动创建 | 在空白树上编辑 `X` | 通过节点菜单逐层添加子节点。已有草稿时可先保存。**清空**会打开一棵独立的空树。离开编辑器前，可用**撤销**恢复原树及其对话 |

拖动节点改变父子关系，用左右移动按钮调整同级顺序。双击节点即可编辑标签。当前草稿会自动恢复。切换到其他词之前，可用**保存**将作品命名，之后从历史记录打开。需要修改词类、特征或特殊关联时，可以指示助手修改，或在导出的 JSON 中编辑并重新导入。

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

## 法语形态覆盖

在**形态树**中输入 `inutilement` 并按 **Enter**。先给形容词 `utile` 加 `in-`，再给 `inutile` 加 `-ment` 形成副词。打开详细标注能看到词基与实际拼写的对应。分析在本机完成，应用离线缓存准备好后也可使用。

| 输入 | 可检查的结果 |
| --- | --- |
| `impossibilités` | `possible → impossible → impossibilité → impossibilités`。否定前缀写作 `im-`，`impossible` 在 `-ité` 前写作 `impossibil-` |
| `malheureusement` | 可以在 `mal- + heureux` 和 `malheur + -eux` 两种内部结构之间切换，再比较 `-ment` 的附着位置 |
| `heureuses`、`mangées` | 检查形容词或过去分词上的阴性和复数标记。动词的多个语法特征也可以共用一个词尾 |
| `désengage` | 查看直陈式、虚拟式和祈使式的五种读法。`1SG` 表示第一人称单数，`3SG` 表示第三人称单数，`Ind`、`Sub`、`Imp` 分别指这三种语气 |
| `chevaux`、`sommes` | 分别追溯到 `cheval` 和 `être`。不规则变化可由一个操作节点表达 |
| `porte-monnaie`、`portefeuille` | 保留动词与名词成分、连字符和词形对应。只处理有证据的复合词 |

英法同形词在没有上下文时优先保留已知英语读法。要比较 `internationalisation`，在**理论 → 分析语言**手动切换**法语**和**英语**，分别提交同一个词。两种读法中间的动词是 `internationaliser` 和 `internationalise`。

[法语词表](../public/licenses/french-morphology/README.md)来自 MorphyNet、UniMorph 和 SIGMORPHON。词典可能遗漏常见词形，也可能保留罕见或有争议的构词关系。只有词素边界时保留平铺结构，没有可靠拆分时保留整词。可以直接写 `mal- + heureux + -ment`、`possible → impossible → impossibilité` 或括号树指定分析。

## 意大利语、西班牙语、葡萄牙语形态覆盖

在**形态树**中输入一个词，按 **Enter**。首次联网完成应用缓存后，三种词典均可离线使用。在**理论 → 分析语言**选择语言可以固定读法。界面语言与分析语言分开设置。

| 语言 | 可试的输入 | 检查重点 |
| --- | --- | --- |
| 意大利语 | `inter- + nazione + -ale` | 先由 `nazione` 形成 `nazionale`，再加 `inter-`。词基的表层是 `nazion`。 |
| 意大利语 | `sono`、`dimmelo` | 比较 `Io sono` 和 `Loro sono` 中同一拼写对应的单复数候选。第二个词可查看 `dire` 的命令式和两个附着代词。 |
| 西班牙语 | `increíblemente`、`hablábamos` | 查看 `creíble → increíble → increíblemente` 的层级，以及未完成过去时第一人称复数的累积词尾。 |
| 西班牙语 | `dámelo`、`lápices` | 查看代词附着时的重音，以及 `lápiz` 变复数时的拼写变化。 |
| 葡萄牙语 | `corações`、`pães`、`mãos` | 比较以 `-ão` 结尾的三个名词的复数。 |
| 葡萄牙语 | `falamos`、`falámos`、`falarmos` | 在候选中比较现在时和过去时。用 `para nós falarmos` 和 `quando nós falarmos` 区分人称不定式和将来虚拟式。 |

自动识别先保留已有英、法词典中的明确读法。遇到 `fui` 这类跨语言同形词，可手选西班牙语或葡萄牙语，再比较 `ser` 和 `ir`。例如 `Yo fui a Madrid` 和 `Eu fui ao Brasil` 都表示前往某地，对应的动词是 `ir`。孤立单词有时无法唯一判定语言。词典对不规则形式、地区变体、复合词和附着代词的覆盖有限，遇到不确定结果时可用明确的构词步骤或直接编辑节点。[词表来源与重建说明](../public/licenses/romance-morphology/README.md)

## 德语、俄语、波兰语、匈牙利语、芬兰语形态覆盖

在**理论 → 分析语言**选定语言，在原文框输入一个单词。可展开节点查看词基在这一层的拼写和语法特征。同一词形有多种读法时，在**候选**中选取符合上下文的分析。

| 语言 | 可以输入 | 观察重点 |
| --- | --- | --- |
| 德语 | `Häusern`、`Arbeitszimmer`、`aufgestanden` | 比较 `Haus → Häuser → Häusern` 的元音变化和与格复数词尾。复合词的连接成分 `-s-` 单列，分词的 `ge-…-en` 附着在同一个动词上。 |
| 俄语 | `читательницами`、`книги`、`учусь`、`водопровод` | 查看派生后再加工具格复数词尾的层级。切换 `книги` 的候选，比较属格单数和主格复数。反身后缀 `-ся` 可实现为 `-сь`。复合词 `водопровод` 中的 `-о-` 连接两个词干。 |
| 波兰语 | `książkami`、`czytającymi`、`napisałbym`、`najpiękniejszy` | 比较名词和分词的工具格复数。另可查看过去时词干与条件式，以及比较级之上的最高级前缀。 |
| 匈牙利语 | `barátságtalanságban`、`házainkban`、`könyvekkel` | 查看多层派生、所属标记外侧的格词尾和 `-vel` 的辅音同化。 |
| 芬兰语 | `taloissammekin`、`kädessäni` | 从里向外查看复数、格、所属标记和附着小品词。比较 `käsi` 和 `käde-` 的拼写。 |

孤立的 `Kinder`、`domami` 和 `on` 也能在英语或意大利语词典中找到，自动模式会保留已有读法。要分析这三个词的德语、波兰语和芬兰语用法，请分别手选对应语言。未登录词、罕见复合词和同形词可能只保留整词或给出多种拆法。也可用 `Haus + -er + -n`、`talo + -i + -ssa + -mme + -kin` 或构词步骤指定边界。[词表来源与重建说明](../public/licenses/paradigm-morphology/README.md)

## 印尼语和马来语形态覆盖

在**理论 → 分析语言**中选择印度尼西亚语（印尼语）或马来语。两种语言共享许多词形，自动模式会参考已填写的语境。仅凭 `membaca` 这样的孤立词无法可靠区分语言。手选语言优先，词库缺少依据时保留整词。

| 输入 | 在形态树中查看 |
| --- | --- |
| `menulis`、`menyapu` | 词基是 `tulis` 和 `sapu`。展开节点，比较 `meN-` 的实际拼写与词基首音的变化。可输入 `meN- + sapu` 或 `meny- + sapu`。 |
| `membacakan`、`dibacakan` | 先形成 `bacakan`，再比较主动、被动前缀。也可输入 `baca → bacakan → membacakan`。 |
| `kebaikan`、`pembacaan` | 前后两段共同附着到同一词基。试写 `ke- + baik + -an` 或 `peN- + baca + -an`。 |
| `buku-buku`、`lelaki`、`tetamu` | 比较全重叠和部分重叠，查看复制成分指向的词基。最后一个例子请选马来语。 |
| `buku-bukunya`、`mereka` | 切换候选，比较 `-nya` 的领属、限定读法或代词与动词的不同结构。 |
| 印尼语 `bersepeda`、`kesehatan`，马来语 `berbasikal`、`kesihatan` | 分别查看各语词基和拼写。未在某一词表中收录不等于该语言禁用此词。 |

本地词表以标准拉丁拼写为主，口语、方言、含空格的词组和部分不规则形式可能缺少读法。[数据来源、生成方式和局限](../public/licenses/malindo-morphology/README.md)

## 土耳其语形态覆盖

在**理论 → 分析语言**中选择土耳其语。自动识别会保留已有语言的词典命中，短词和同形词建议手选。输入完整单词后按 **Enter**，可切换候选，打开形态注释查看词基和它在下一层的拼写。

| 试一试 | 可以观察到的结构 |
| --- | --- |
| `işlevlerimizden` | `işlev + ler + imiz + den`。先表示复数，再表示第一人称复数领属，最后加离格。 |
| `kitabım`、`kitap + -ım` | 词根保留 `kitap`，接元音时显示词干 `kitab`。 |
| `evleri` | 比较复数宾格和不同的领属读法。可填写语境 `Onların evleri güzel.` 帮助排序。 |
| `gidiyorduk`、`geleceğim` | 查看进行体、过去时和人称的层级，或查看将来时后缀在接人称时的拼写变化。 |
| `gelemeyebilirsiniz` | `gel + eme + yebil + ir + siniz`。分别查看“不能来”和“可能不能来”这两层。 |
| `İstanbul’da`、`Türkiye'nin` | 保留大小写和撇号。带撇号的分析需要词表中的专名。 |

可用词素边界、构词步骤或括号树手工补充分析。普通输入按一个词处理，分写的疑问小词、整句、未收录词根和部分不规则变化可能需要手工处理。没有完整匹配时保留整词。

## 其他十三种语言的形态覆盖

在**理论 → 分析语言**中选择语言，输入一个词并按 **Enter**。短词可能属于几种语言。可选定语言、提供词类和包含该词的语境，再对照候选。每次最多显示六个读法。

| 语言 | 可试输入 | 查看重点 |
| --- | --- | --- |
| 他加禄语 | `lumiliban` | 基词 `liban`、开头音节的复制和中缀 `um` 的位置 |
| 斯瓦希里语 | `amefua`、`nitakuona`、`vitabu` | 比较前两个动词的主语、体、将来时和宾语标记。第三个例词分别标注名词类别和数。 |
| 中文 | `对接点`、`買賣`、`学生们`、`人人` | 依次查看复合层级、并列、复数和重叠。部分借词保留整词。 |
| 日语 | `会わない`、`食べさせられました` | 辞书形、词干变化、使役、被动、礼貌和时态。纯汉字可手选日语 |
| 韩语 | `무너졌다`、`읽으셨다` | 词典形、缩合、敬语、过去时与终结词尾 |
| 印地语 | `किताबों`、`चलती` | 名词的复数和斜格共用词尾。动词显示习惯体和阴性一致。词典也涵盖形容词一致和部分将来时形式。 |
| 泰米尔语 | `மரங்களில்` | 复数先于格标记，词干与元音符号按书写形式还原 |
| 波斯语 | `کتاب‌ها`、`نمی‌رفتم`、`کتاب‌هایم` | 原词保留半空格。依次查看复数、过去时的否定和领属。分析器区分现在词干和过去词干。 |
| 乌尔都语 | `کتابوں`、`کتابیں` | 比较复数斜格和直格，查看性别标记。拼写有歧义时可手选乌尔都语。 |
| 阿拉伯语 | `كتب`、`كَتَبَ`、`كُتِبَ`、`كُتُب` | 现代标准语的词根和模板。已有的短元音附标可排除不相容读法 |
| 希伯来语 | `אבדה`、`אָבְדָה`、`אֲבֵדָה` | 比较无元音点的多解、带点动词与名词 |
| 越南语 | `máy bay`、`vui vẻ` | 已收录词项保留音节间的单个空格。重叠利用词典记录和部分声调规律 |
| 泰语 | `โรงเรียน`、`เด็กๆ` | 复合词与重叠符号所指的完整范围 |

本地生成限单个词项。越南语的词内空格、泰语重叠标记前的空格和波斯语半空格有各自的检查。不要粘贴整句来获取分词。模板、缩合和音变中，词典形式与这一层的实际写法可能不同。可在节点标注中查看两者和对应关系。证据不足时可保留整词，或手动输入词素边界、步骤或括号树。[词包来源与许可](../public/licenses/multilingual-morphology/README.md)

## 选择理论与对比结构

先选择句法树类型。成分树、X′ 结构和裸短语结构各有一组预设。其余四种树型中，标题旁的**理论**按钮会改为**技能**。

例如，选择 **X′ 结构**，输入 `The girl loves sushi.`，点**理论**，选 **DP TP CP**，再展开**对比**。对比图中，`The` 位于 D，`girl` 在 D 的 NP 补足语里。再看小句，主语和以 T 为中心的投射组成 TP，根部有 CP。

两幅预览会自动适应可用空间，在窄屏上按应用前、应用后的顺序上下排列。点方括号文本旁的复制图标，即可复制对应的完整结构，无需先应用到当前树。大于 240 个节点的树只显示可复制的括号文本。

点**预设**旁的**恢复默认**图标可选回当前树型的内置理论。成分树恢复为 PSG，X-bar 树恢复为 NP TP (CP)，裸短语结构恢复为 BPS。形态树恢复为 Morpheme-based。分析语言、显示设置和已保存的预设保持不变。

确认后点**应用到当前树**。这一步可以撤销和重做。关闭面板会放弃尚未应用的树形变化。

选择**自定义**，调整设置后输入名称，按回车或点**保存**即可加入**我的预设**。不同树型可以使用相同的预设名。

从**我的预设**中选中一项，修改理论、分析语言或显示设置后，在**高级设置**中点**更新原预设**即可保留原名并更新设置。要保留原预设，输入新名称，点**另存为**或按回车。若另一台设备已更新此预设，可以另存本次修改，或重新选择预设以载入最新设置。

在下拉菜单中，点铅笔可以重命名，按回车保存或按 Esc 取消。点垃圾桶后，在同一行点红色垃圾桶确认，点叉号取消。删除预设会保留已应用的树形。

启用 GitHub 同步后，同一档案中的句法和形态预设会随学习记录同步，包括名称、分析语言、理论和显示设置。同步也会传递重命名和删除。删除后，其他设备离线时对这条预设所做的重命名不会使它重新出现。GitHub 仓库的历史记录仍可能保留旧版本。技能开关和自定义指引保存在本机。

### 句法分析

| 树型 | 预设 | 采用的分析 |
| --- | --- | --- |
| 成分树 | NP S | 短语结构语法（PSG），允许多分支，保留从句边界 |
| 成分树 | NP S (CP) | 按句式引入 CP，例如嵌入句和疑问句 |
| X′ 结构 | NP TP (CP) | X-bar 分析，区分中心语、中间投射和最大投射，名词短语用 NP，小句用 TP |
| X′ 结构 | DP TP (CP) | 以 D 为名词性结构的中心语，允许空 D |
| X′ 结构 | DP TP CP | 在上述分析中为适用的主句也建立 CP |
| X′ 结构 | GB NP IP CP | 管辖与约束理论（GB），采用 IP、CP、VP 内主语和语迹 |
| 裸短语结构 | BPS | 用中心语标记合并所得的节点，省略 X′ 层和一元投射 |
| 裸短语结构 | MP DP vP TP CP | 最简方案（MP）的一种分析，用范畴标记投射，按需引入 vP 和低位副本 |

预设中的 `(CP)` 表示按句式自动选择。BPS 使用中心语标签，修改高级句法选项后会按自定义配置生成范畴标签。

在**高级设置**中可以单独调整 DP、空 D、小句形式、CP 范围、VP 内主语、vP 和分支方式。方向可统一指定，也可按短语类别指定。方向影响补足语分析和无声中心语的位置，保留输入的表面词序。完整 X′ 和裸投射采用二分，VP 内主语的高位落点需要 IP 或 TP。若设置冲突，先调整面板提示的选项。

额外投射只在识别到相应结构时加入。例如，`John did not leave.` 中的 `not` 可进入 NegP，`He is happy.` 的表语可用 PredP。VoiceP、AspP、ModP、AgrP、NumP、DegP 和 PossP 也取决于已有分析。语义、配价和控制关系需要结合上下文核对。可比较 `John persuaded Mary to leave.` 和 `John promised Mary to leave.` 中 PRO 的控制者。

**移位**可选语迹或副本。低位副本用带下标的尖括号文本指回高位成分。**显示**控制索引、箭头、低位副本、空成分、一元投射、中间投射、X⁰ 和撇号样式。隐藏后数据仍在，重新勾选即可查看。所选预设代表一种教学分析。助手可以比较其他假设，本地规则只核对可计算的约束，不能证明某个完整推导、语义解释或特征系统成立。

### 形态分析

**Morpheme-based** 保留逐层构词关系，**Distributed Morphology** 把有类别依据的词根和赋类成分分开表示。可在**高级设置**中选择六种分析框架。

| 框架 | 结构中可以检查的内容 |
| --- | --- |
| Morpheme-based | 词根、词基、词缀和逐层结构，包括同一词形的不同附加顺序 |
| Lexeme-based | 词位之间的构词关系、输入输出词类和屈折形式 |
| Item and Arrangement | 有边界证据的单位按顺序排列。内部音变、重叠等保留对应结构 |
| Item and Process | 对词基的操作及其输出，例如 `mouse → mice` |
| Word and Paradigm | 完整词形、词位及当前范式格。例如 `went` 关联 `GO` 与过去时。`?` 表示特征待定，其他格需要另给证据 |
| Distributed Morphology | 词根、赋类与功能中心语及其表层实现。例如 `teachers` 可显示 √TEACH、v、n 和 Num。词汇插入与异形态的选择仍需语言材料支持 |

可先指定**分析语言**，再给出已有的非英语构词步骤。例如土耳其语 `ev → evler → evlerim`、印度尼西亚语 `buku → buku-buku`、他加禄语 `sulat → sumulat`、阿拉伯语 `k-t-b → kataba`。系统按所给形式记录附加、复制、插入或交错对应。这些步骤是使用者提供的分析线索。单独输入一个未切分的词并按回车时，菜单内的 26 种语言都由本地分析器处理。词库加载失败不会把该词转交给 AI。

## 在树内使用 AI 助手

点画布右上角工具栏末端的对话气泡图标打开 AI 助手。打开后图标会隐藏，点侧栏里的 **×** 或按 Esc 收起助手，图标就会恢复。电脑上可以拖动侧栏调节宽度。进出全屏会保留当前对话和未发送的输入。全屏时按 Esc 先收起助手，再按一次退出全屏。

点标题栏的铅笔图标**新建对话**，保留原对话并从空白上下文开始。点时钟图标打开**对话历史**，选择当前作品的一段对话继续提问。**助手设置 → 清空对话**只移除当前对话。打开历史或切换对话不会调用模型，也不会改动树。

结构树、写作和今日伙伴共用当前档案的写作模型和思考强度。未单独指定写作模型时，使用全局默认模型。在[设置 → AI 助手](https://lingfern.com/settings/assistant)中选择模型来源。

- **API** 保存密钥，从列表中勾选并添加模型，或手动输入模型 ID 后添加。再将它设为写作模型。
- **MCP 服务 → 外部 Agent** 点**复制接入提示词**，5 分钟内将[提示词](lingfern-agent.en.md)私发给能从服务端发送 HTTP 请求并持续接收任务的 Agent。保持会话开启。配对成功后，Lingfern 会自动选用这位 Agent 和一个可用模型。发送前，请在原标签页核对连接码。网页配对无需安装本地程序。仅支持原生 MCP 的客户端可使用另行授权的[接入方式](mcp-clients.md#use-a-native-mcp-connector)。OAuth 不会给 Agent 发放连接码。发送请求前，请在 Lingfern 核对已授权的客户端和模型。

两种来源共用模型选择器。支持调节思考强度时会显示滑块，支持**快速模式**时会显示闪电按钮。快速模式默认关闭，开启可能增加用量或费用。要查阅外部资料，可在助手菜单中打开 **MCP 服务**，手动执行工具或勾选工具供下次请求选择。逐次核对参数和结果。工具返回的内容只作参考，不能直接修改节点或更换分析框架。

- 直接描述任务即可。问「这里为什么是 NP？」可以讨论依据，问「换成 DP 有什么区别？」可以比较分析。明确要落到树上时，可说「这次用 DP 分析」或「检查一下，有问题直接处理」。需要独立建树时，把原句或词形和要求一起发给助手。模型对含蓄表达的判断可能有误，请检查结果。
- 以 `[S [NP Birds] [VP sing]]` 为例，给主语加功能标记可以把 `NP` 改成 `NP-SBJ`。如果想改用 DP 分析，需要同时调整投射结构。只把这里的 `NP` 改名为 `DP` 会被校验拦下，原树保留。
- 默认可处理整树。点选节点后，输入区的**选中子树**会限制操作范围。局部投射可以单独改变一个句法成分。展开回复中的**已应用**或**修改差异**可查看节点变化。如果该回复所做的修改仍是最近一次编辑，可以直接从回复中撤销。编辑器也提供**撤销**和**重做**。
- 对话里的单次要求只改变这次得到的分析。可以明确说「这段对话都用 X-bar」或「这棵树以后用 IP」。会话偏好在当前页面内有效，树的配置跟随草稿。
- **AI 审查**只给出发现和建议。点节点可定位，逐条接受或合并相容的建议。若候选已列出，可以说「第二种」或「都不用」。采用不同读法会保留原树和其他有效候选。选 **AI 修正**后直接发送可处理明确错误。无效步骤会使整组更改停止。
- 英语和其他语言都按画布上的树型和理论审查、修正和编辑。待解析的设置只用于新建树。子树有独立理论时，在该范围内沿用局部设置。折叠成三角形的短语也会检查内部结构。
- 例如，GB 树里的 IP 不会因另一套分析常用 TP 而改名。调整 X′ 树中的中心语类别时，需要同时处理对应的中间投射和短语。若建议改完后与当前设置冲突，审查会保留说明并停用该项修改。合并后有冲突的建议只能分别考虑。
- 句法和形态技能都包括解析、审查、编辑、解释和歧义分析。句法另有成分测试，形态另有构词分析。在**理论 → 技能**中启停任务或填写自定义指引，用 `/`、`@` 或 **＋** 指定本轮的技能或技能包。内建技能的名称和指引用英文编写，仍可用当前界面语言搜索。写作页导入的扩展与树内指引分开。
- 有树或原文时，选好技能即可直接发送。例如在中文界面输入 `/歧义分析`，选择 **Structural Ambiguity** 或 **Morphological Ambiguity**，再按回车。助手按界面语言说明不同读法，保留当前树。选择技能本身不会发出请求。单独发送编辑技能可修正明确错误，只有原文时可用解析技能建树。需要限定问题或指定回复语言时，再补充说明。
- **助手设置 → 生成后自动审查**默认关闭，仅对当前打开的页面生效。手动提交普通单词、句子或短语并生成成功后触发一次只读审查。输入、拖动、切模式和导入不会自动调用。自动和手动审查都保留原树。可读的意见会显示在对话里，只有通过校验的修改建议才有采用按钮。
- 在助手对话框中提交请求时，所选 API 服务商或外部 Agent 会收到原文、当前树、选中位置、分析配置、任务指引、待处理选项和近期对话等信息。选区限制写入范围，分析仍可参考整树。大树优先发送选中节点、祖先和邻近节点，必要时补取一次局部内容。转换前的底稿不随当前树发送。请勿在输入、树或自定义指引中放入凭据。
- 助手会核对树的连接、原词或词序、引用、当前理论的硬性规则以及请求时的草稿状态。数据错误和明确冲突会阻止写入。需要语境、可选分析和纯标注差异留给审查。停止、失败、过期回复和越界操作均不会覆盖当前编辑。工具参数有误时，助手最多自动请求一次修正。只读审查可以改用同一模型的文字回答。若连接中断或请求超时，确认当前内容后可点**重试**。

## 保存、迁移和导出

- 本机按档案和作品保存草稿、选中节点、对话和撤销记录。刷新后最多恢复 10 步撤销和 10 步重做，具体取决于可用容量。刷新或重新进入编辑器后，无法再撤销之前的清空操作。未命名的草稿及其对话只保存在本机。档案备份不含对话。
- 若另一窗口已改动草稿，自动保存会停止。刷新前先导出当前树的 JSON，另行复制尚未生成树的输入文字。确认刷新后会打开本机保存的最新草稿。
- 点**保存**给每种分析取不同的名称，之后可从资料库的历史记录重新打开。英英词典、英语用法词典、IPA 发音表和结构树共用这份历史记录，合计显示最近 100 条去重记录。例如，`Lesson` 和 `Lesson.pdf` 会分别保存。
- 在资料库的**查询历史**中，点名称打开默认树图。若同名树图内容不同，展开**其他设备保存的同名树图**，按日期和时间选择副本并下载 JSON。每台设备最多显示最后一份可核验且未删除的树图，可能是旧稿。删除该条记录会一并移除当时已同步的同名树图，请先下载要保留的副本。
- 档案 ZIP 包含命名快照。开启同步后，快照会随查询历史同步。每个同步批次连同元数据最多为 250 KiB。单棵树单独打包后仍超过上限时，快照只保存在本机。重要的树请另行导出 JSON。
- 符合条件的已保存对话随学习记录同步。在另一台设备上打开同一份命名快照，再点**对话历史**选择要继续的对话。同步只保留对话文字和变更摘要，无法重放原来的修改操作。旧树缺少分析字段时，编辑器会根据末端节点的文字自动识别语言，并保留原有树形和节点。
- **复制文本**只复制树的正文。依存树使用逐行文本，其他树使用带标签的方括号。排版用的同名节点自动编号不会写进文本。显示移位箭头时，短语移位所需的共指标会保留，即使画布上隐藏了这些下标。输入时直接粘贴一棵树，不加说明行。需要保留树形、理论和显示设置时，请使用 JSON。
- 导出时，过长的默认文件名会自动缩短并附上短码。保存前可以改名，树的内容保持完整。
- 在**导出**窗口中，点击文件名旁的扩展名，选择 **LaTeX**。
- **插入已有论文**　先点 **复制导言区**，粘贴到 `\begin{document}` 之前。再点 **复制树图代码**，粘贴到正文中要放树图的位置。
- **单独编译**　点 **复制完整文档**，粘贴到空白的 `.tex` 文件中，或点 **下载** 直接保存同样的源码。用 XeLaTeX 编译即可。
- 26 种分析语言都可在完整的 TeX Live 中编译。建议用 XeLaTeX 或 LuaLaTeX。为兼容 pdfLaTeX，浏览器会将部分文字的字形和可搜索文本写入导言区。修改标签后请重新下载，或重新复制导言区和正文。如果浏览器禁止读取画布，请用 XeLaTeX 或 LuaLaTeX。

  | 复制的环境 | 论文导言区 |
  | --- | --- |
  | `\begin{forest}` | `\usepackage{forest}` `\useforestlibrary*{linguistics}` |
  | `\begin{dependency}` | `\usepackage{tikz-dependency}` |
  | `\begin{tikzpicture}` | `\usepackage{tikz}` |

- LaTeX 保留当前显示设置和已展开的形态注释。节点中的上下标按排版标记处理，其余文本会转义。显示移位箭头、多层依存弧线或多个分支关系名时，导出会用 TikZ 坐标保留连线的层次和方向。自定义颜色、字体、字号、对齐、层间距、三角形或末端连线时也会使用 TikZ。特别深或宽的树会自动缩放。
- 需要往返编辑时导出 **JSON**，将文件内容粘贴到原输入框并按回车即可重新打开。JSON 保留节点 ID、层级、词类、注释、关联、分析约定、树的理论和显示设置。转换后的 JSON 还可能含转换前的底稿，分享前请一并检查。文件不包含对话和密钥。括号只表示标签与层级，不能保存全部属性。SVG、PNG、WebP、JPEG 和 PDF 用于展示。大树建议使用 SVG。
- 单棵树最多有 5,000 个节点和 1,000 层，每个标签最多 200 个字符。长原文或注释可能超出助手上下文或本机草稿容量，遇到提示时请先导出 JSON。导入上限为 4,000,000 个 UTF-16 代码单元，含空格和换行。如果导出的文件仍然超限，请保留原件，缩短副本中的长注释后再导入。

## 理论参考

[Essentials of Linguistics 的 X′ 章节](https://ecampusontario.pressbooks.pub/essentialsoflinguistics2/chapter/x-bar-theory-introduction/)说明中心语与投射，[成分测试章节](https://ecampusontario.pressbooks.pub/essentialsoflinguistics2/chapter/identifying-phrases-constituency-tests/)说明如何交叉验证成分边界。DP 分析可参阅 [Abney 的名词短语研究](https://dspace.mit.edu/bitstream/handle/1721.1/14638/18147826-MIT.pdf#page=3)。移位、选择关系、提升与控制可对照 [MIT 句法学讲义](https://ocw.mit.edu/courses/24-902-language-and-its-structure-ii-syntax-fall-2003/pages/lecture-notes/)。关于 Merge 与 Agree 的一种分析见 [Minimalist Inquiries 课程讲义](https://ocw.mit.edu/courses/24-952-advanced-syntax-spring-2007/9f8a608c5dbdebc17fad85a6031e7429_minimalist_hdt.pdf)。

形态模型的区分可对照 [Hockett 的语法描写模型](https://babel.ucsc.edu/~hank/Hockett.pdf#page=1)和 [Introducing Morphology 的理论讨论](https://www.cambridge.org/highereducation/books/introducing-morphology/301B4B3CEB4045756E2112603B719426/theoretical-challenges/D15CDE4D340350614F619B5B31D588A2)。分布式形态学可参阅 [Embick 与 Noyer 的句法和形态接口论述](https://academic.oup.com/edited-volume/28175/chapter-abstract/213049359)及 [Marantz 关于词汇插入和阻断的讲义](https://web.mit.edu/marantz/Public/StonyBrook/MarantzBlckngHO.pdf)。
