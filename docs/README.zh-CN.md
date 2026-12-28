<a id="readme-top"></a>

# Lingfern

**[网站 ↗](https://lingfern.com)** · **[说明文档 ↗](https://lingfern.com/docs)**<br>
[本地开发](#readme-development) · [许可与致谢](#readme-license)

<a id="readme-languages"></a>

<details>
<summary>语言</summary>

<table>
<tbody>
<tr><td><a href="../README.md">English</a></td><td><a href="README.zh-CN.md">简体中文</a></td></tr>
<tr><td><a href="README.zh-Hant.md">繁體中文</a></td><td><a href="README.ja.md">日本語</a></td></tr>
<tr><td><a href="README.ko.md">한국어</a></td><td><a href="README.fr.md">Français</a></td></tr>
<tr><td><a href="README.es.md">Español</a></td><td><a href="README.de.md">Deutsch</a></td></tr>
<tr><td><a href="README.pt.md">Português</a></td><td><a href="README.it.md">Italiano</a></td></tr>
<tr><td><a href="README.ru.md">Русский</a></td><td><a href="README.ar.md">العربية</a></td></tr>
<tr><td><a href="README.hi.md">हिन्दी</a></td><td><a href="README.id.md">Bahasa Indonesia</a></td></tr>
</tbody>
</table>

</details>

Lingfern 是一款在浏览器中使用的英语练习、语言分析与写作工具。阅读和听力练习面向 16 岁及以上、学习目标为 A1–C2 的学习者，由设备根据文章和录音生成。下载所需材料后，无需账号即可离线学习。

- **[今日](https://lingfern.com/today)** · 分别设置阅读与听力起点，单项练习或组合训练。完成后回看原答案，中途退出也可以继续作答。
- **[资料库](https://lingfern.com/library)** · 查英语释义和用法。IPA 发音表覆盖 13 种语言，可任选两种对照发音。
- **[结构树](https://lingfern.com/library/trees)** · 用 7 种树形分析英语句法，或查看 26 种语言的构词过程。编辑后可导出 JSON、SVG、PDF 或 LaTeX。
- **[写作](https://lingfern.com/writing)** · 在同一个分页编辑器里编辑 DOCX 和 Markdown，恢复历史版本，或从 PDF 提取文字。

草稿和学习记录默认保存在浏览器里。可选的 [GitHub 同步](#readme-sync)使用你自己的专用私有仓库。需要 AI 反馈时，可以配置 API 服务，或通过 MCP 配对[外部 Agent](#readme-agents)。

<details>
<summary>句法树与写作示例</summary>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../public/docs-media/zh-hans/syntax-dark.webp">
  <img src="../public/docs-media/zh-hans/syntax.webp" width="760" alt="The birds sing. 的成分树，The 和 birds 在同一分支下">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../public/docs-media/zh-hans/word-dark.webp">
  <img src="../public/docs-media/zh-hans/word.webp" width="760" alt="分页编辑器里的示例短文 A walk by the river 和上方的格式工具栏">
</picture>

</details>

<details>
<summary>源码导览与本地检查</summary>

[`src/app`](../src/app) 使用 React 和 TypeScript。[`src/core`](../src/core) 负责生成练习，[`src/data`](../src/data) 通过 IndexedDB 保存档案，[`src/sw.ts`](../src/sw.ts) 负责离线访问。[`worker`](../worker) 处理登录、同步和 AI 请求。

先运行 `npm run check:repo` 检查链接和命令。按[本地运行步骤](#readme-development)完成构建后，运行 `npm run test:worker -- --isolated`，在隔离的 Worker 中检查路由和资源。

</details>

<a id="readme-contents"></a>

<details>
<summary>目录</summary>

1. [开始使用](#readme-start)
2. [练习与测试](#readme-practice)
3. [阅读与听力操作](#readme-workspace)
4. [历史记录与进度](#readme-history)
5. [资料库](#readme-library)
   - [结构树](#readme-syntax-tree)
6. [离线下载与 ZIP 导入](#readme-offline)
7. [档案与备份](#readme-backup)
8. [GitHub 自动同步](#readme-sync)
9. [写作、AI 与 MCP](#readme-ai)
   - [API 密钥与模型](#readme-keys)
   - [外部 Agent 与批改](#readme-agents)
   - [MCP 工具与分享](#readme-tools)
10. [语言与外观](#readme-preferences)
11. [数据与隐私](#readme-privacy)
12. [本地运行与参与项目](#readme-development)
13. [许可与致谢](#readme-license)

</details>

<a id="readme-start"></a>

## 开始使用

1. 打开 [Lingfern](https://lingfern.com)，浏览介绍并设置学习起点与兴趣。
2. 在[今日](https://lingfern.com/today)选择**阅读、听力或综合训练**，在预览中选择**练习或测试**；综合训练保存相互关联的阅读和听力练习。
3. 在[资料库](https://lingfern.com/library)查询、下载资源；在[设置](https://lingfern.com/settings)管理偏好、档案与可选连接。

[说明文档](https://lingfern.com/docs)默认**跟随浏览器**。用语言菜单切换时，当前文章和章节会保留。离线保存包含所选语言的文章和配图，练习材料需在资料库另行下载。

<a id="readme-practice"></a>

## 练习与测试

在今日分别为阅读和听力选择主题、材料和题型，也可保留**自动**。要更改两项训练各自的起始等级，在设置中打开「[调整起点与兴趣](https://lingfern.com/start)」。选择按档案保存。题型依材料而定，包括选择、填空、证据选择、匹配、表格、排序和开放回答。

主题和题型都可以多选。只选了一份材料时，请再选一份来自不同作品的材料，或改回自动选材。

- **练习** · 提供适用的教学示例、三级提示（目标、线索、语言）、词典与自评。
- **测试** · 使用同一练习快照，关闭辅助与 AI，完成后显示反馈；保留音频重播和进度跳转。

客观题按题型评分并提供解析。开放回答可查看内置反馈或自评，练习提交后还可联网选择**AI 批改**。**跳过此题／继续作答**保留草稿，不将跳过计为正确。

<a id="readme-workspace"></a>

## 阅读与听力操作

- 阅读原文，选词查词或高亮，保存材料笔记。
- 答题卡只定位题目，不自动进入输入；移动端阅读支持展开、调整答题面板大小，桌面端原文随页面滚动，答题区单独滚动。
- 听力按原序展示当前录音的全部题组、小题；暂停、重播、拖动进度或跳题时保留播放与草稿。
- 作答时自动保存草稿；最后一题后提交，也可继续未完成练习，或确认**重来**以替换练习。保存失败时，离开前使用提示的重试、恢复或草稿导出功能。

<a id="readme-history"></a>

## 历史记录与进度

从今日进入[历史记录](https://lingfern.com/progress)，回看练习与答案，或继续未完成的练习。确认后可删除一次练习或一条独立同步记录。删除综合训练会一并删除关联的阅读和听力记录。出现时钟修正选项时可确认完成时间。

在设置 → [今日伙伴](https://lingfern.com/settings/growth)中，可从 40 个品种中选择、调整外观或导入自己的作品。成长取决于已保存的练习和查询记录。点击伙伴只会触发动效，不增加成长值。[制作指南与示例](growth.md)

每日一句附有来源链接，长文可展开。刷新页面即可更换引文。

<a id="readme-library"></a>

## 资料库

在[资料库](https://lingfern.com/library)的**查询资料**区打开以下工具。

- **[英英词典](https://lingfern.com/library/dictionary)** · 按词查阅英语释义，也可在阅读中选词查询。
- **[英语用法词典](https://lingfern.com/library/grammar)** · 关键词搜索、字母浏览、展开解释。
- **[IPA 发音表](https://lingfern.com/library/ipa)** · 简易版可从 13 种语言中选一种。详细版可圈选一种语言或对照两种语言，点击音标查看示例和录音。取消全部勾选后显示 IPA 参考表，点击只播放示范。
- **[结构树](https://lingfern.com/library/trees)** · 在本机用七种树形分析英语句子和短语，或用形态树查看 26 种语言的构词过程。

用法词典的解释随界面语言切换，缺失时显示英文。例句、句型和用法对照使用英文。

可选择 Cambridge、Oxford Learner’s Dictionaries、Wiktionary 或 Merriam-Webster 进行在线查询。链接在对应网站打开，用法查询使用 Cambridge Grammar。

从英英词典进入[书签](https://lingfern.com/library/saved)。用释义旁的 ★／☆ 保存或取消书签。在资料库顶部打开[历史记录](https://lingfern.com/library/history)，可以重新查看词典、用法和 IPA 查询，以及命名保存的结构树。

<a id="readme-syntax-tree"></a>

### 结构树

**句法树** · 可输入句子、括号树、缩进或依存标记。按 **Enter** 绘制，按 **Shift+Enter** 换行。还可粘贴一条 CCGbank AUTO 推导，保留原有范畴和分支。括号树和缩进提纲在本机解析。

编辑器在本机识别语言。当前语言和树型没有本地分析器时，按 **Enter** 会将原文发给已配置的助手。输入文字或切换树型不会发送请求。**生成后自动审查**默认关闭，开启后，手动提交原文生成的树会发给 AI 审查。

开启**移位**，把成分拖到新的父节点上。同一成分每移动一次，原位置就留下一个同下标的语迹。依存树中，拖动会更换中心词并保留词序。按 Esc 退出移位，右键或长按节点可打开菜单。移位两端都可见时，打开**样式 → 移位箭头**可从语迹或副本追踪到下一处落点。必要时连线会绕到末行下方。

**形态树** · 本地支持 26 种语言。输入一个词（如 `学生们`、`işlevlerimizden`、`会わない`、`máy bay`）、词素切分或构词步骤（如 `happy → happiness`），按 **Enter** 生成。切换候选可比较不同词义。对话气泡图标打开 AI 助手，两种模式各有内置技能包。本地生成和编辑无需 API。

短词或同形词识别有误时，在 **理论 → 分析语言** 中指定语言后再分析。词典和规则依据不足时，分析器可能保留整词。

在**理论**中选择预设、调整单项假设并对比两棵树。隐藏空成分或低位副本会保留底层节点。已保存的个人理论预设可随 GitHub 同步。

未命名的草稿及其对话保存在本机。用**保存**在历史记录中另存命名快照。需要继续编辑时请导出 JSON，展示可用 SVG、PNG、WebP、JPEG 或 PDF。详见[结构树使用说明](structure-tree.md)。

在**导出**窗口中，点击文件名旁的扩展名，选择 **LaTeX**。

- **插入已有论文**　先点 **复制导言区**，粘贴到 `\begin{document}` 之前。再点 **复制树图代码**，粘贴到正文中要放树图的位置。
- **单独编译**　点 **复制完整文档**，粘贴到空白的 `.tex` 文件中，或点 **下载** 直接保存同样的源码。用 XeLaTeX 编译即可。

导出时，过长的默认文件名会自动缩短，末尾附上便于区分的短码。保存前可以改名，树的内容保持完整。

<a id="readme-offline"></a>

## 离线下载与 ZIP 导入

在**离线内容**中搜索，或按**阅读**、**听力**和**参考资料**查找资源。勾选需要的项目后点**下载**。要释放空间，勾选已安装的项目后点**删除**。下载并安装的资源可在本机离线使用。

自动生成听力练习时，本次要听的录音会优先下载。看到**部分已保存**时，可以先做这次练习。要离线使用整包，请等到显示**已安装**。下载中断后，勾选该包，再点**下载**或**删除**。

英语句法模型可在 **离线内容 → 参考资料 → 句法树** 中按需下载。自动选择时，成分树依次检查本机可用的 **AJ-BERT · 高精度**（支持兼容的手机、平板和电脑）、Stanza 和 Charniak。依存树优先用 Stanza，其次用 UDPipe。AJ-BERT 和两个 Stanza 包都需要 UDPipe。CCG 推导树使用 Hol-CCG。模型不可用时可回退到离线规则。请核对生成结果。

在**算法**中手动选择后，当前档案会在本机按树型保存偏好，直到重新启用自动选择。选**内置规则**可跳过模型。安装或切换模型会保留当前树。自动生成的树若未经手动修改，可点**重新解析**，再到**当前树**查看实际使用的算法。

已有兼容的 ZIP 时，在**资源导入**中点**导入 ZIP**。保留原文件，以便重装或在其他设备使用。AJ-BERT、两种 Stanza 模型和 Hol-CCG 只支持直接下载。批量导入中断后，已安装的资源会保留，只需重试未完成的 ZIP。

在支持的浏览器中，可通过“安装应用／添加到主屏幕”将 Lingfern 作为网页应用使用。

<a id="readme-backup"></a>

## 档案与备份

在**设置 → 备份**切换档案。导出时可使用默认的 `lingfern-YYYY-MM-DD` 名称或自定义名称；名称同时保存在备份内部，供恢复后的档案使用。手动改 ZIP 文件名不会覆盖内部名称。

导入前核对档案名称和记录数量。确认后，备份会恢复为独立档案，并自动切换到该档案。删除本机档案需确认，其他档案和远端仓库副本保留。删除最后一个档案后，系统会新建一个本机档案。

档案 ZIP **未加密**，包含练习、答案与作答草稿、书签、查询历史、反馈、偏好、今日伙伴的作品和图片，以及写作文档、回收站内容和历史版本。请妥善保管。资源包和音频需另行安装，API 密钥需单独加密导出。

写作工作空间的 JSON 备份会将文档和可迁移的扩展作为副本导入。两种备份均不包含 AI 对话和未命名的结构树草稿。请分开保管密钥备份文件和口令。

换设备前，先给要保留的树命名保存，或单独导出 JSON。大型文档建议另存为 DOCX。自动同步可传输已保存的对话，写作的完整版本历史请用备份迁移。

<a id="readme-sync"></a>

## GitHub 自动同步

1. 在设置连接 GitHub，选择账号档案，或复制本地档案到该账号。
2. 创建专用的**私有**数据仓库，并添加 README 文件。授权 GitHub App 访问该仓库，再在设置中选择并核验。
3. 自动同步涵盖学习摘要、书签、查询历史、偏好、今日伙伴的作品和图片及支持的删除操作。启用后，符合大小限制的[写作版本](writing.md#github-sync)也会上传，包括内嵌图片和 Word 文件。离线修改会在联网后补传。

开启自动同步后，已提交的原始答案、材料标题、题目和已保存的 AI 对话会随学习记录同步到同一私有仓库，包括本机仍保留的旧记录。对话涵盖写作、已命名的结构树和保存或应用的伙伴作品。首次同步写作对话时，可能一并上传关联文档。换设备继续作答时，先在原设备同步未完成的练习和草稿，再用另一台设备打开同一档案，在「今日」或「历史记录」中继续。删除后，Git 历史仍可能保留副本。

首次同步的写作文档或结构树快照超出容量限制时，关联对话会留在本机。单个写作版本超过 220,000 个 UTF-8 字节时，正文只保存在本机，请另行导出。若本机已保存但加入同步队列失败，在写作页点**重试**。

卡片显示同步中、已同步、离线待同步或失败及上次成功时间；可**立即同步／重试**、暂停自动同步，或在配置中断开仓库绑定。出现冲突恢复选项时，可导出冲突数据。限原设备完成的测评和已安装的音频不会随练习转移。完整记录请使用备份。

**断开 GitHub 身份**会结束所有设备的网站会话、停用同步绑定、移除有效分享并撤销 MCP 连接，保留本地记录和仓库文件。若无法确认 GitHub 侧撤销，请按页面提示操作；也可在不断开身份的情况下单独撤销 MCP 分享或连接。

<a id="readme-ai"></a>

## 写作、AI 与 MCP

在[写作](https://lingfern.com/writing)中编辑、保存和导出本地文档。打开助手后，用 `+` 浏览写作与研究技能，输入 `/` 选择技能，输入 `@` 选择技能包。

DOCX 和 Markdown 文件都能在分页编辑器中打开，旧稿可从版本历史恢复。

导入 PDF 或将其添加为助手附件时，Lingfern 会逐页读取文字层，不设固定的文件大小、页数或提取文字总量上限。扫描件请先做文字识别（OCR）。处理大型 PDF 需要足够的设备内存和本地存储空间。如果全文超出单次请求容量或模型的上下文窗口，请在写作中打开 PDF，选中需要的段落再发送。

直接描述需要的调整即可。明确的修改可以直接应用并撤销。想先比较时，可让助手提供几个方案，再在对话中选一个。

接受修改前请核对差异。涉及[复杂 Word 排版](writing-docx.md)时，请保留原件。

<a id="readme-keys"></a>

### API 密钥与模型

在[设置 → AI 助手](https://lingfern.com/settings/assistant)中添加 API 密钥，或选择**MCP 服务 → 外部 Agent**。

设置首页的 **AI 助手** 卡片显示侧栏模型和当前 Agent 连接状态。批改另用模型时会提示。点击标题可查看各项模型分配，管理密钥和外部工具。卡片与接入提示词共用当前站点的 MCP 地址。云端 Agent 请使用正式网站复制的提示词。

使用 OpenAI 或自定义兼容服务时，在 **API** 下拉菜单中按服务商说明选择 Chat Completions 或 Responses。自定义地址填 HTTPS 前缀，保留服务要求的路径（如 `/v1`），省略 `/models`、`/chat/completions`、`/responses` 和查询参数。认证头可选 Bearer、`api-key` 或 `x-api-key`。Anthropic 和 Google 分别使用 Messages 和 Gemini 原生接口。更换地址并沿用原密钥前，请核对新地址并确认。

**已获取模型列表**只说明服务返回了目录。添加模型后可展开**测试生成**，分别检查文本回复、工具参数或模拟批改。每次测试只用合成内容，不实际调用工具或保存成绩，可能消耗额度。密钥保存在当前浏览器，换设备前请单独导出加密密钥备份并保管好口令。

在**编辑密钥**中取消勾选**启用**并保存，可停用该密钥并保留模型分配。重新勾选即可恢复使用。

在**加密密钥备份**中输入口令，选择**备份到 GitHub**，核对当前档案绑定的私有仓库后确认。自动同步不包含密钥。恢复时，从仓库根目录下载 `lingfern-api-keys.json`，输入原口令并选择**导入加密密钥**。

<a id="readme-agents"></a>

### 外部 Agent 与批改

在网页上点**复制接入提示词**，在 5 分钟内将完整提示词私发给能发送 HTTP 请求并持续接收任务的 Agent。无需在本机安装软件或填写 API 密钥。保持会话开启。配对成功后，Lingfern 会自动选用这位 Agent 和一个可用模型。发送前，请在原标签页核对连接码。配对码过期或换了标签页时请重新复制。每条连接一次处理一项任务，最长 5 分钟。读取已分享的练习需要单独的 OAuth 授权。

从助手侧栏发起配对时，客户端登记模型后，侧栏会回到原来的草稿，由你决定何时发送。如果无法自动确定接收方，请按连接码选择对应的 Agent。

仓库里的[提示词模板](lingfern-agent.en.md)不含邀请。如果复制的提示词中没有配对码，请用原生支持 MCP 的客户端通过 OAuth 连接。

一次配对即可用于助手侧栏和阅读、听力批改。原先选用的模型仍可用时，Lingfern 会继续使用它。否则会使用 Agent 的默认模型，未指定默认模型时使用列表中的第一项。若已有单独设置，可点 **同时用于助手侧栏和阅读、听力批改** 统一切换。提交练习后，用**AI 批改**按评分标准给分，或在**询问 AI**中勾选要发送的内容。点评可存为笔记，不改成绩。

结构树和今日伙伴的助手共用写作模型，阅读和听力可分别指定模型。API 和外部 Agent 使用同一套模型选择器。模型支持时才会显示**思考强度**滑块或**快速模式**闪电按钮。开启快速模式可能额外计费。 [写作与 AI 指南（英文）](writing.md)

<a id="readme-tools"></a>

### MCP 工具与分享

- 要调用 [MCP 工具](writing.md#imported-extensions)，请在 **MCP 服务 → 外部工具** 中添加获准的 HTTPS 地址。可手动执行单个工具，也可勾选工具后点**供下次请求选择**。助手可分轮调用，最多 12 个候选工具、3 轮额外模型请求、6 次执行。每次都要先核对服务和参数，执行后再决定是否回传。工具操作可能已在远端生效，中断后请先核查。
- 提问和检查只返回答复，批改只写入对应的已答题目。外部工具的返回内容不能授权修改文档或结构树。使用静态镜像或离线时，生成与 MCP 通信需要可用的同源 Worker。浏览器无法启动本机 stdio 进程。
- 对支持的已保存回答，选择目标、材料／节选、题目、回答及反馈，预览后复制、导出 Markdown／JSON，或在支持的设备使用系统分享。粘贴或导入返回反馈，审阅后另存；原答案与分数不变。
- 在兼容的 **Streamable HTTP + OAuth** 客户端连接 `https://lingfern.com/mcp`，再明确向该连接分享快照。分享在 **24 小时**或更早的连接到期时失效，可在设置管理、撤销分享与客户端。授权客户端可搜索、读取其分享快照，另获相应权限后可搜索公开材料摘要。见[客户端配置与工具（英文）](mcp-clients.md)。

<a id="readme-preferences"></a>

## 语言与外观

14 种界面语言；浅色／深色／跟随系统主题；桌面与移动端分别选择文字、图标或图文导航；默认在线词典；可调整学习起点与兴趣；支持键盘、触屏及减少动态效果偏好。

在 **设置** → **主题配色** 更换配色。提供 **33 套配色**：**默认**及包含**蕨绿**的另外 32 套，每套均支持浅色和深色；系统／浅色／深色模式单独保存。配色适用于全站、介绍页、已安装的离线页面、标志和「今日」默认的波士顿蕨。

英语材料保持英文。经审查的 A1–A2 指导提供翻译支持，B1–C2 指导及关于页面保持英文。

**检查更新 → 立即更新**刷新页面并保留已保存进度。

在[关于](https://lingfern.com/settings/about)了解离线用法，查看同步和使用 AI 时会发送哪些内容，还能查到项目链接、来源和许可。单篇材料的出处见材料详情。

<a id="readme-privacy"></a>

## 数据与隐私

记录保存在当前浏览器的网站存储中，清理网站数据或换设备前请导出备份。GitHub 同步为可选功能，不能代替完整备份。

无广告、不默认收集遥测。使用 AI 时，所选 API 服务商或外部 Agent 会收到该请求的相关内容。写作助手还会附上当前对话中最多 10 条历史消息。撤销不能删除其他服务已接收的副本。结果反映任务表现，不是认证 CEFR 等级或考试分数。

<a id="readme-development"></a>

## 本地运行与参与项目

使用 [`.nvmrc`](../.nvmrc) 指定的 Node.js 版本，在仓库根目录运行：

```sh
npm ci
npm run build
npm run preview
```

打开[本地预览](http://127.0.0.1:8787/today)。本地学习无需 GitHub／Cloudflare 凭据。

- [开发与检查（英文）](development.md)
- [社区 ZIP 格式](../community-content.md)
- [MCP 客户端（英文）](mcp-clients.md)
- [问题反馈](https://github.com/euanylin/lingfern/issues)

反馈请附复现步骤，不要上传私人记录或凭据。

<a id="readme-license"></a>

## 许可与致谢

原创代码采用 [Apache-2.0](../LICENSE)，原创文档与非代码内容采用 [CC BY 4.0](../LICENSES/CC-BY-4.0.txt)。保留适用的署名及项目链接；第三方资料遵循各自条款，Logo 另适用[品牌条款](../BRAND.md)。

- [许可说明](../LICENSING.md)
- [内容与运行依赖致谢](../public/THIRD_PARTY_NOTICES.md)
- [开发依赖声明](../Dependency_Notices.md)

[返回顶部](#readme-top)
