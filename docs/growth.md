# 今日伙伴

在 **设置 → 偏好设置 → 今日伙伴** 选择一个形象。首次使用的是波士顿蕨。进入设置后，宽屏左侧显示预览、右侧显示选项，窄屏将预览放在上方。返回箭头和取消都会离开草稿。**保存并应用** 后，「今日」才会更新。

## 试一试

1. 在「形象」搜索名字，或按植物、动物筛选。来源可选内置或我的作品。缩略图展示成熟造型，选中后大图使用当前档案的实际进度。
2. 点击大图可触发形象支持的互动。带成长阶段的形象可用播放键演示完整过程，拖动滑块或点阶段名可以定位。系统开启减少动态效果或动画强度为零时，播放键会隐藏，仍可手动切换阶段。右侧回转箭头回到当前进度。预览和点击不计入学习记录。
3. 在「外观」挑一组色板，或点部位名与色块调色。拖动颜色平面和色相条，也可以输入 RGB 或六位 HEX。支持屏幕取色的浏览器会显示滴管，取色须主动点击。按 Esc 收起面板。一次调色可整体撤销。
4. 下方图示菜单提供 16 种内置造型。可搭配 20 款植物容器或 20 款动物饰品、22 种背景和 20 种地面，数量包含默认设置。内置植物有丛生、迎风、双株等造型，动物可选择笑眼、圆框眼镜、星眸等。可关闭待机、将动画强度设为零或单独调低光效。
5. 每个形象独立保留已保存的配色和搭配。恢复默认外观只清除当前草稿的外观设置。切换形象前先保存想保留的调整。撤销最多保留 20 次修改，离开编辑页会丢弃未提交的修改。伙伴制作对话默认只在本次编辑中保留。

「今日」保留日期、图形和引文。预览里的进度条下方显示当前阶段，点击可切换阶段。屏幕阅读器还能读出「今日」的形象名、阶段和学习概况。

### 内置图鉴

| 题材 | 品种 |
| --- | --- |
| 植物 18 种 | 波士顿蕨、铁线蕨、鸟巢蕨、鹿角蕨、兔脚蕨、松树、枫树、橡树、竹子、向日葵、玫瑰、薰衣草、郁金香、仙人掌、石莲花、荷花、紫藤、银杏 |
| 真实动物 12 种 | 猫、狗、兔、狐狸、鹿、熊猫、松鼠、猫头鹰、企鹅、狼、刺猬、水獭 |
| 西方幻想动物 8 种 | 西方龙、双足飞龙、独角兽、天马、狮鹫、不死鸟、三头犬、角兔 |
| 东方幻想动物 2 种 | 东方龙、九尾狐 |

名称依据当前界面语言显示。波士顿蕨的学名和中文俗名可参阅 [RHS 品种资料](https://www.rhs.org.uk/plants/58296/nephrolepis-exaltata-bostoniensis/details)与[中国科学院西双版纳热带植物园的介绍](https://xtbg.cas.cn/2022/wzbc/ylxx_1/201210/t20121025_3666953.html)。所有内置插图均由项目中的矢量路径绘制。

### 成长怎么算

[记录汇总](../src/data/progress.ts)只使用当前档案中有效的作答。按练习、材料与题目标识去重，以题目作答槽位加权。完成一次普通练习计 1 个单位，未完成时按覆盖比例折算。测试全部答完合计 3 个单位。有效查询历史每项另计 0.02，最多合计 1。删除学习记录后重新计算。切换形象、同步相同记录或重放预览都不会增加单位。

| 学习单位 | 0 | 1 | 3 | 8 | 16 | 32 | 44 | 56 | 68 | 80 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 作品时间 | 0 | 0.2 | 0.4 | 0.6 | 0.8 | 1 | 1.25 | 1.5 | 1.75 | 2 |
| 波士顿蕨 | 初卷 | 抽茎 | 舒叶 | 新生 | 叠翠 | 葳蕤 | 春晓 | 夏荫 | 秋露 | 冬晴 |
| 九尾狐 | 初醒 | 试步 | 曳尾 | 点绛 | 流光 | 九华 | 春晓 | 夏荫 | 秋露 | 冬晴 |

[时间映射](../src/growth/progress.ts)在相邻门槛间线性插值。自动预览用 8 秒演示成熟前的生长，随后每 1.6 秒转换一次季节。作品自行安排 0 到 1 之间的阶段，内置形象有五或六段。成熟后每 12 个单位进入下一个季节。前四季可继续长出新叶、花朵、尾纹、羽饰等。此后主体保留时间 2 的结构，季节色彩、花叶和细节继续循环。成长仅用于展示学习活动。

## 导入与管理

打开「导入与编辑」，可以选择文件或直接粘贴 JSON、SVG 文本。**校验并预览** 后可改名、切换分类、试播和调色。选择「保存到我的作品」只收藏新作品，选择「保存并应用」同时切换「今日」。所有输入都必须通过同一套校验。

- **单张 SVG、PNG、WebP、JPEG** 可直接显示。单张素材没有骨骼、独立叶片或可编辑色道时，相关控件不会出现。用「补充阶段图片」追加同画布的图片，按顺序淡入、淡出，最多 12 张。已有手工动作或复杂部件的作品请编辑 JSON。
- **JSON** 包含全部路径及内嵌素材。**ZIP** 根目录须有 `work.json`，素材放在 `assets/` 中。可先导出一个样例检查结构。
- **更新** 依靠 `id` 和 `revision`。同一作品再次导入会提示更新或另存为新作品。版本较旧时只能另存。内置作品不会被覆盖，复制和编修内置作品会获得新标识。
- **导出** 提供可移植的作品本体、颜色和实际图形资源。容器、饰品、背景、地面、动画偏好和档案中的选择随档案备份保存。迁移整套设置请用「设置 → 备份」。
- **删除** 需确认。删除当前作品自动恢复波士顿蕨，已积累的学习活动保留。

### 模板和范例

下载 [JSON Schema](growth/lingfern-growth-v1.schema.json) 和[入门模板](growth/lingfern-template.json)，或直接导入[波士顿蕨示例](growth/example-boston-fern.json)和[猫的示例](growth/example-cat.json)。先用模板改 `name`、`id` 和 `colors.leaf`，再调整左右叶的 `frames`，可以观察色道与动作的区别。

### AI 制作

- 站内制作与写作、结构树共用[写作模型和思考强度](writing.md#ai-and-extensions)。在[设置 → API](https://lingfern.com/settings/api)中添加密钥并选择模型。选择从零制作或基于当前作品，直接描述想要的形象，或指定只修改某个部件、配色、阶段或动作。缺少关键信息时，助手可以追问一次。你可以补充细节，也可以说「你看着办」，让助手自行决定。生成结果先进入草稿，可继续对话、撤销、停止或重试。
- 选择「基于当前作品」后，可以问「这份作品用了哪些配色？」。回答留在对话中，草稿保持原样。也可以接着说「叶片再淡一点」，让助手根据当前草稿调整。要限制修改范围，可以写「只改配色」「仅调整动作」或「只修改部件 left」。部件名称请使用作品 JSON 中的实际 ID。超出已识别范围的修改不会进入预览。
- 仅在主动发送时向选定服务商提交制作描述和所需上下文。基于当前作品时会提供声明式结构及 SVG，已有位图默认通过引用保留。勾选发送图片前，请确认模型支持图像输入并检查素材内容。服务商通过请求头接收密钥，提示文本中不含密钥。各模型的输出长度、图像支持和生成质量有差异。
- 原生工具的参数无效时，助手可以在同一草稿范围内自动重试一次。越界操作会停止。若作品仍未通过校验，请核对提示的资源或字段。点击**发送校验错误并修复**才会附上被拒的原文和错误。原文过长、二进制包或疑似含凭据时，请先在本地处理。未通过校验的结果不会自动应用。
- 没有站内 API 也可以输入描述后点「复制制作提示词」。将其粘贴到一个新对话中。基于现有形象时另附作品文件或参考图。将返回的纯 JSON 粘贴回「导入与编辑」。复制内容由[同一份规则、模板与格式定义](../src/growth/instructions.ts)生成。复制前仍请检查自己填写的文字，避免分享私人内容。
- 图形由 SVG、路径或已有图片组合。文字模型可直接生成矢量路径。站内没有自动调用额外的位图生成服务。复杂作品建议分部位修改。每次请求绑定当前草稿版本，切换作品、停止请求或离开制作面板后，旧回复失效。

## 作品格式 v1

使用 UTF-8 JSON。字段和枚举区分大小写。以下说明与[数据结构和语义校验](../src/growth/work.ts)配合使用。JSON Schema 负责结构检查，图形内容、安全性、父子引用、时间顺序和总预算还需要运行时校验。

| 字段 | 说明 |
| --- | --- |
| `format`、`version` | 固定为 `lingfern.growth` 与整数 `1`。未知版本拒绝导入，保留原件。升级时先明确转换到支持的版本，再重新校验。 |
| `id`、`revision` | 标识符以小写英文字母开头，其余可用小写字母、数字、下划线和连字符。长度 1–48，禁用 `constructor`、`prototype`。修订号为 1–1,000,000 的整数。发布更新保留 ID，递增修订号。 |
| `name`、`category` | 名称 1–64 字符，类别 `plant` 或 `animal`。可选 `author`、`source`、`license` 分别最多 100、300、160 字符。它们仅作署名信息。 |
| `viewBox` | 四元组 `[x, y, width, height]`。原点范围 ±4096，宽高为 1–4096。推荐 `[0,0,240,180]`，给摆动、展开的叶片与翅膀留边。 |
| `stages` | 1–12 个 `{at,name}`。从 0 开始严格递增，多阶段最后为 1。名称不超过 64 字符。多阶段须在成熟前存在姿态或路径变化。单阶段为静态进度。 |
| `thumbnail` | 0–2 的时间点，用于无动画缩略图。 |
| `colors` | 最多 16 个色道，键为标识符，值为 `#RRGGBB`。通过 `$leaf` 等绑定，每个色道都要被使用。无色道时写 `{}`。 |
| `parts` | 1–96 个部件。`id` 在作品内唯一，父级先于子级出现。`parent` 可选，最大层级 8。按声明顺序绘制同级，再绘制该部件的子级。空组需有子级。 |
| `parts[].pivot` | 可选旋转与缩放中心，默认 `[0,0]`，坐标范围 ±4096。动物的 `neck` 提供饰品锚点。植物的根组 `canopy` 可用其纵向中心标出土面，宜位于画布底部 40% 内。 |
| `parts[].paths` | 每组最多 100 条。`d` 是受限 SVG 路径，最长 8192 字符。必填 `fill`，可选 `stroke`、`width`、`opacity`。颜色可用色道、六位 HEX 或 `none`。描边宽度大于 0 且不超过 40，默认 1，透明度 0–1。 |
| `paths[].morph` | `{d,from,to}`。两条路径的命令、参数数量和顺序须一致，禁止弧线。0 ≤ `from` < `to` ≤ 2，按平滑曲线过渡。 |
| `parts[].frames` | 每部件 1–16 个关键帧。`at` 在 0–2 内严格递增。`x,y` 偏移 ±512，`angle` 角度 ±360，默认 0。`sx,sy` 为 −3 到 3 的绝对比例，`opacity` 为 0–1，三者默认 1。帧间线性插值，区间外保持端点。围绕中心缩放、旋转后平移。 |
| `parts[].motion` | 每部件每种触发最多一条。`trigger` 可为循环待机 `idle`、单次互动 `tap` 或单次成长 `grow`。必填 `ms`，整数 250–20000。`delay` 默认 0，待机可用 0–5000 毫秒的相位差。单次时长最多 3000 毫秒，延迟最多 800 毫秒。 |
| 动作参数 | `easing` 可用默认 `sine`、柔和回弹 `soft`、眨眼 `blink`。`x,y` 幅度 ±512，`angle` ±45，`sx,sy` 为 −1 至 0.5 的附加幅度。`bend` 范围 ±15，仅用于绝对坐标 M/L/Q/C/S/T/Z 组成的路径。至少一个幅度非零。 |
| `parts[].effect`、`variant` | 可选 `effect: true` 用于可关闭细节。`variant` 的 `standard`、`alternate` 是旧版分层标记，读取既有配置时保留。新作品应把必要图形放在无标记部件上。两种分层在起点关闭光效后都要有可见主体。 |
| `assets`、`parts[].asset` | 可选资源字典，最多 12 个键。`asset` 按键引用，每个资源都须有使用者。按画布等比居中展示。JSON 接受原始 SVG 字符串及以 `data:image/png;base64,` 等开头的真实位图，另支持 `image/webp`、`image/jpeg`。ZIP 必须使用对应键名的 `assets/键名.svg`、`.png`、`.jpg`、`.jpeg` 或 `.webp`。 |

### 常见校验问题

- **体积或复杂度超限**　整个作品展开后最多 2,000,000 字节，ZIP 最多 2,065,536 字节。单个内嵌资源最多 1,500,000 字符。位图单边 ≤4096、单图 ≤4,194,304 像素，合计 ≤8,388,608 像素。请压缩原图，减少重复资源与过密的路径。
- **路径或层级**　整件作品最多 420 条声明路径、96 条动作轨道。路径指令与数值总预算 18,000，带弯曲或形变的原始路径预算 1,800。内嵌 SVG 资源合计最多 450 个节点，重复引用也计入预算。精简曲线并避免多层嵌套。
- **资源名与内容**　修正错误提示中的键名、后缀或引用。压缩包只接受根配置和指定素材。校验目录、展开体积、CRC、实际图片编码和可解码性。动画 PNG、动画 WebP 请先导出静态帧。
- **SVG**　支持基础图形、路径、组、定义、渐变、蒙版和裁切。保留 `viewBox`，将文字转成路径，去掉脚本、事件、样式表、外部地址和嵌套 SVG。局部引用使用 `url(#id)`。原文与净化结果都要通过[允许列表](../src/growth/assets.ts)。每次渲染单独生成引用前缀。
- **保存冲突**　另一标签页已更改数据时，请重新打开后再编辑。需要保留的用户作品可先导出或另存。删除前建议先导出。

## 备份、离线和同步

[档案存储](../src/data/garden.ts)将选中项与外观、作品本体、图像资源和学习记录分开。配置写入前重新校验。资源按 126,000 字节分块，使用 SHA-256 寻址，相同内容可复用。提交时在 IndexedDB 事务内比对事件版本，资源和索引一起写入。单档案写入时已编码的成长资源预算为 16,000,000 字节，还受浏览器可用空间和档案总量约束。

没有成长设置的旧档案自动使用 `boston-fern`。已保存的旧标识 `fern` 在读取时映射到波士顿蕨，原始同步批次和哈希不变。版本 6–12 档案仍可导入。含练习权重索引的档案使用备份格式 13，仅含成长作品的使用格式 12，其余使用格式 11。导入前请检查接收设备是否支持相应格式。档案 ZIP 未加密，包含作品及图片，请妥善保管。

开启 GitHub 同步后，成长索引与资源使用独立的第 5 版批次。选择和外观按逻辑时间合并，作品优先使用删除边界之后修订号最高的完整版本。资源迟到或校验失败时，优先保留可读取的旧版本，必要时回退到波士顿蕨。缺少资源块或作品校验失败时，档案导出会停止。请保留本机数据，重试同步或从完整的作品包恢复，确认作品可用后再导出。仅清理本地尚未封存且已无引用的数据。删除不会抹去已封存批次或远端仓库历史。

第 6 版批次记录练习类型和每道题的作答槽位数。换设备后，即使缺少原题，也可以结合有效的已同步作答摘要计算伙伴进度。删除标记和时间校验仍然生效。旧记录需要保有完整练习的设备再同步一次。较长的外部练习会分批传输权重，全部收到后再计算。未提交的作答仍留在本机。

**设置 → GitHub 身份 → 同步 AI 对话历史**默认关闭。在两台设备上都开启后，保存或应用自定义作品时会一并保存已完成的制作对话。在另一台设备上选择同一作品，打开制作页的**对话历史**即可继续。第 7 版批次单独传输对话。未发送的描述、参考附件、模型密钥、临时修复内容和撤销记录不参与对话同步。档案 ZIP 不包含对话，清空后 Git 历史可能保留旧副本。

首次联网完成站点离线安装后，已缓存的页面和本地保存的作品可以离线打开、编辑、应用与导出。远程模型请求和 GitHub 传输仍需网络。备份是独立的恢复途径。

## 参考资料与署名

下表按提交链接标明参考资料的来源、许可和适用范围。安装依赖以[锁文件](../package-lock.json)为准。

| 项目与文档 | 提交日期（UTC） | 代码许可 | 参考文件及使用范围 |
| --- | --- | --- | --- |
| [tonybaloney/vscode-pets](https://github.com/tonybaloney/vscode-pets#readme) | [2026-11-10](https://github.com/tonybaloney/vscode-pets/commit/c9ed4f736bda011f361e052e252b947928501d68) | [MIT](https://github.com/tonybaloney/vscode-pets/blob/c9ed4f736bda011f361e052e252b947928501d68/LICENSE) | [pets.ts](https://github.com/tonybaloney/vscode-pets/blob/c9ed4f736bda011f361e052e252b947928501d68/src/panel/pets.ts)　借鉴群组内各部位动作切换。以作品的待机、互动、成长轨道代替独立精灵状态机。 |
| [nylki/lindenmayer](https://github.com/nylki/lindenmayer#readme) | [2024-07-03](https://github.com/nylki/lindenmayer/commit/94939c5f9de8de886665f382b4ea55b75192f3bf) | [MIT](https://github.com/nylki/lindenmayer/blob/94939c5f9de8de886665f382b4ea55b75192f3bf/LICENSE) | [lindenmayer.js](https://github.com/nylki/lindenmayer/blob/94939c5f9de8de886665f382b4ea55b75192f3bf/lindenmayer.js)　借鉴分枝的生成顺序。内置植物在有限层级内生成叶片和枝条，作品只接受数据，不能运行脚本或递归文法。 |
| [svgdotjs/svg.js](https://github.com/svgdotjs/svg.js#readme) | [2026-12-11](https://github.com/svgdotjs/svg.js/commit/53802de90ffde1ea4c97f5243c750a4a1e609969) | [MIT](https://github.com/svgdotjs/svg.js/blob/53802de90ffde1ea4c97f5243c750a4a1e609969/LICENSE.txt) | [Runner.js](https://github.com/svgdotjs/svg.js/blob/53802de90ffde1ea4c97f5243c750a4a1e609969/src/animation/Runner.js)　参考时间轴和变换中心。用 React 保留 SVG 层级，直接更新有变化的属性。 |
| [motiondivision/motion](https://github.com/motiondivision/motion#readme) | [2026-12-11](https://github.com/motiondivision/motion/commit/e8b778f696cc243e930c4030bce1367a9849ed44) | [MIT](https://github.com/motiondivision/motion/blob/e8b778f696cc243e930c4030bce1367a9849ed44/LICENSE.md) | [JSAnimation.ts](https://github.com/motiondivision/motion/blob/e8b778f696cc243e930c4030bce1367a9849ed44/packages/motion-dom/src/animation/JSAnimation.ts)　参考播放头和缓动。复用站内弹簧与单一帧时钟，预览控件和图形同步推进，跨季时保留尚未结束的动作。 |
| [SVG-Edit/svgedit](https://github.com/SVG-Edit/svgedit#readme) | [2026-12-07](https://github.com/SVG-Edit/svgedit/commit/e6088422840858c1d6d2c4f2e894a38facd2f570) | [MIT](https://github.com/SVG-Edit/svgedit/blob/e6088422840858c1d6d2c4f2e894a38facd2f570/LICENSE-MIT.txt) | [svgcanvas.js](https://github.com/SVG-Edit/svgedit/blob/e6088422840858c1d6d2c4f2e894a38facd2f570/packages/svgcanvas/svgcanvas.js)　参考图形分组和导入流程。编辑页提供参数、分层 JSON、校验和预览，未嵌入通用矢量编辑器。 |
| [cure53/DOMPurify](https://github.com/cure53/DOMPurify#readme) | [2026-12-12](https://github.com/cure53/DOMPurify/commit/c88b45ee28df64abdf8754ccf22ea9ea7939a1e6) | [Apache-2.0 或 MPL-2.0](https://github.com/cure53/DOMPurify/blob/c88b45ee28df64abdf8754ccf22ea9ea7939a1e6/LICENSE) | [purify.ts](https://github.com/cure53/DOMPurify/blob/c88b45ee28df64abdf8754ccf22ea9ea7939a1e6/src/purify.ts)　沿用已有的 DOMPurify 3.5.1。净化前后检查标签、属性、引用和复杂度，再从受限数据生成 SVG。 |
| [ajv-validator/ajv](https://github.com/ajv-validator/ajv#readme) | [2026-04-24](https://github.com/ajv-validator/ajv/commit/f177fe323420ccb23e1a79445fd470cbf80aee7c) | [MIT](https://github.com/ajv-validator/ajv/blob/f177fe323420ccb23e1a79445fd470cbf80aee7c/LICENSE) | [core.ts](https://github.com/ajv-validator/ajv/blob/f177fe323420ccb23e1a79445fd470cbf80aee7c/lib/core.ts)　参考结构化校验错误。沿用 Zod 4.6.6 生成 JSON Schema 2020-12，额外检查图形和时序，浏览器无需新增校验库。 |
| [101arrowz/fflate](https://github.com/101arrowz/fflate#readme) | [2026-12-07](https://github.com/101arrowz/fflate/commit/cdd3dcc97a2441145b8195fdf11119e9275e95c4) | [MIT](https://github.com/101arrowz/fflate/blob/cdd3dcc97a2441145b8195fdf11119e9275e95c4/LICENSE) | [index.ts](https://github.com/101arrowz/fflate/blob/cdd3dcc97a2441145b8195fdf11119e9275e95c4/src/index.ts)　沿用已有的 fflate 0.8.3。在本地 Worker 处理 ZIP，限制目录、资源类型和展开大小。 |

项目单独绘制了全部内置矢量图形。部分参考项目的图像另有署名或授权条件，例如 [vscode-pets 的素材来源](https://github.com/tonybaloney/vscode-pets/blob/c9ed4f736bda011f361e052e252b947928501d68/README.md#credits)。依赖声明见[许可说明](../LICENSING.md)。导入和分享他人作品时请保留适用的署名和许可信息。
