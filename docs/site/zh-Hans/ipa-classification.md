---
title: "IPA 音位表、音素表与地区发音"
description: "说明 13 种语言的音系表如何选取代表性发音、区分音位与音素，以及语言对照和例词录音的适用范围。"
---

在**资料库 → 查询资料**中打开[IPA 发音表](https://lingfern.com/library/ipa)。这里有 13 种语言的音系表，对应 14 种界面语言。简体中文和繁体中文共用一份普通话音系表。

## 比较不同语言 {#comparing-languages}

两个语言菜单都按英文名称的字母顺序排列，与设置页一致。普通话在 Chinese 的位置只列一次，简繁体共用。先选的是主语言，后选的是对照语言，详情中的列也按此顺序排列。

简易版按条目的作用分组，展示一种语言变体。详细版在发音表中标出同一批条目。再选一种语言，就可以对照两者的分析。清除主语言后，对照语言会成为主语言。两项都清除即可查看 IPA 参考表。参考表用 [t͡s] 和 [k͡p] 演示连音线。此时点符号只播放示范录音，详情面板保持关闭。即使在详细版中清空了选择，简易版仍记得原来的主语言。在简易版中更换主语言会退出参考模式。如果原来的对照语言与新主语言不同，系统会保留它。

实线圈表示主语言，虚线圈表示对照语言。双圈表示两种语言的列表都含有**同一个符号**。该符号在两种语言中的实际发音和音系地位仍可能不同。选择**仅音位**，每种语言只圈出当前分析中的元音和辅音音位，包括借词音位。选择**全部符号**可圈出所选语言的所有条目，选择**不圈选**可隐藏标记圈。三种模式下都能查看图表和示例，播放录音。

选择器会根据已选内容调整宽度。勾选或取消语言时，菜单会留在原处。如果再选第三种语言，界面会短暂提示数量上限，保留前两项。[图表设置](../../../src/app/useIpaPreferences.ts)按档案保存在本机的 IndexedDB 中。默认选择英语并显示标记圈。切换界面语言会保留当前选择。详细版图表中的标题、坐标轴、类别名称和说明始终用英语显示。语言选择、主语言和对照语言的标记、详情中的语音分类及录音是否可用的提示都跟随界面语言。

## 怎样看各语言的音系表 {#reading-the-inventories}

[音系表适配器](../../../src/app/ipaInventories.ts)将经过校验的[英语条目](../../../public/ipa/entries.json)与其他语言的资料合并。两种视图都用**音位 / /** 和**音素 [ ]** 作为图例。简易版将音位变体列在音素一栏。在详细版中，*tap*（闪音）和 *nasal*（鼻音）等类别描述的是音素的发音方式。两个音是否构成音位对立，取决于具体的语言变体。参见 [Essentials of Linguistics 第 4.1 节](https://ecampusontario.pressbooks.pub/essentialsoflinguistics2/chapter/4-1-phonemes-and-allophones/)。

| 符号说明 | 含义 | 示例 |
| --- | --- | --- |
| / / | 音系形式。在音位栏中，即使一个条目由多个字符写成，它也只代表一个有区别作用的单位。 | 普通话“鸡”和“七”的声母 /t͡ɕ/ 和 /t͡ɕʰ/ |
| [ ] | 音素、音段序列或音高曲线的语音转写。 | 普通话“诗”中的 [ɻ̩] 和“小”中的 [iau] |
| / / → [ ] | 示例中的一种可能读法。箭头左侧也可以是音段序列或抽象单位。 | 英语 · *butter* /t/ → [ɾ], 德语 · *besser* /əʁ/ → [ɐ] |
| T3 → [˧˩˧] | 调类及其单字调的调形。即使元音和辅音相同，声调也可以区别词义。 | 普通话“马” *mǎ* |

选择英语 /t/，在 *butter* 和 *button* 中听它的两种音位变体。再比较西班牙语 *pero* 的 /ɾ/ 和 *perro* 的 /r/。对照英语和西班牙语时，ɾ 默认有两个圈。切换到**仅音位**后，只保留西班牙语的圈。[英国开放大学对西班牙语 r 音的说明](https://www.open.edu/openlearn/mod/oucontent/view.php?id=106240&section=_unit5.6.1)

详情面板把部分录音例词放在一起对照。每组只相差一个音段，如 *tea* 与 *key*、鸡与七、[불、뿔 与 풀](https://www.korean-linguistics.com/wp-content/uploads/2020/08/0631_AATK_perception-of-three-way-contrast_NaYoung.pdf)、*avó* 与 *avô*、лук 与 люк、[डाल 与 ढाल](https://api.pageplace.de/preview/DT0400.9781317306580_A25638504/preview-9781317306580_A25638504.pdf)。英语清浊对照表按语音特征配对。清浊对照表中的例词不一定构成最小对立对。查询历史只保存和显示原始符号，不推断语言，也不加转写括号。

表中统计的是**教学条目**，包括部分特定语境下的音素、借词中的音和音段组合。条目总数不能用作音位总数。每个示例展示一种语言变体中的具体发音。表中只选取了部分受语境制约的读法、长辅音、滑音序列和较少见的借词音。比较范围限于音段和普通话单字调，不涉及变调、连续语流中的音变、音高重音和语调。

| 语言与模型 | 简易版 / 详细版 | 分析与来源 |
| --- | ---: | --- |
| 英语 · 通用美音 | 43 / 43 | 采用区分 LOT 和 THOUGHT、保留元音后 r 音的美式读法。[重读的 [ɝ] 和非重读的 [ɚ]](https://nascl.rc.nau.edu/gramle-transcription/) 均按[耶鲁大学的记音约定](https://documents.law.yale.edu/sites/default/files/pronunciation_notes_charis_sil_0.pdf) 写作 /əɹ/。两种视图均在 41 个条目之外列出 /t/ 在特定语境中的读音 [ɾ] 和 [ʔ]。 [美式英语的闪音化](https://sites.class.unt.edu/~leubank/chapter.two.pdf) · [*button* 中的声门塞音](https://apling.engl.iastate.edu/wp-content/uploads/sites/221/2019/07/10th-Annual-PSLLT-Proceedings-FINAL.pdf#page=429) |
| 普通话，北京音 | 53 / 53 | 采用[五元音分析](https://researchers.westernsydney.edu.au/files/94853159/uws_71052.pdf#page=119)，即 /i y u a ə/。中元音在“鹅”中读作 [ɤ]。“儿”的 [ɚ] 仅作语音示例，不指定底层形式。成音节近音、滑音和复韵母也列出实际读音。四个单字调的调形参照 [Lee & Zee](https://doi.org/10.1017/S0025100303001208)，包括先降后升的第三声 [˧˩˧]。轻声的调值随语境变化。[中元音的分析方法](https://www.sciencedirect.com/science/article/pii/S0024384117302450) · [普通话元音与声调](https://www.phonetik.uni-muenchen.de/studium/skripten/languagedemos/Demos/mandarin.html) |
| 日语，东京音系 | 37 / 37 | 五种元音音质都有长短对立。/N/ 和 /Q/ 分别表示拨音和促音，后者是长辅音的第一拍。[ɴ] 是 /N/ 的一种读法，[即使在话语末尾也有变体](https://www.cambridge.org/core/journals/journal-of-the-international-phonetic-association/article/production-of-the-utterancefinal-moraic-nasal-in-japanese-a-realtime-mri-study/560B70DE7334F30F54E18D0486785E66)。塞擦音分析参照 [Okada](https://doi.org/10.1017/S002510030000445X)。 [Ito、Kubozono 与 Mester 对长辅音的讨论](https://people.ucsc.edu/~ito/papers/2017_ito_kubozono_mester_geminate.pdf) |
| 韩语，现代首尔 | 48 / 48 | 七个单元音，ㅐ 和 ㅔ 合流，宽式记作 /e/。十组滑音序列单列。塞音和塞擦音分为松音、送气音和紧音三组。在韵尾位置，部分对立会发生[中和](https://linguistics.berkeley.edu/PhonLab/documents/2015/Kang_dissertation_2015.pdf#page=47)。옷 中 [t̚] 所示的来源只适用于该词。 [Lee、Kim 与 Chung 第 2 节](https://www.isca-archive.org/interspeech_2022/lee22k_interspeech.pdf) · [首尔韩语辅音](https://openscholar.uga.edu/record/26936/files/Lee_uga_0077E_16065.pdf) |
| 法语，巴黎 | 35 / 35 | 三个互相对立的鼻化元音。这一分析不单列 /œ̃/ 和 /ɑ/。词末的 /ŋ/ 出现在借词中。[Fougeron & Smith](https://doi.org/10.1017/S0025100300004874) |
| 西班牙，中西班牙 | 46 / 46 | 采用 distinción 和城市 yeísmo 的分析。/θ/ 与 /s/ 对立，合流后的硬腭音用 /ʝ/ 表示。元音之间的 [β̞ ð̞ ɣ̞] 是塞音读成近音的例子。闪音与颤音对立。[Martínez-Celdrán、Fernández-Planas 与 Carrera-Sabaté](https://doi.org/10.1017/S0025100303001373) |
| 德语，北部标准 | 46 / 46 | 保留长元音 /ɛː/ 的对立，并明确标出音长。在这一分析中，[ç] 和 [χ] 是 /x/ 在不同语境中的读法。词尾 -er 可元音化为 [ɐ]。塞擦音按音段组合展示。[Kohler](https://doi.org/10.1017/S0025100300004084) |
| 葡萄牙语，巴西圣保罗地区 | 49 / 49 | 七个重读口元音。鼻元音按元音加鼻韵尾 /N/ 分析，央元音用 [ɐ̃] 表示。强 r 音在本模型中有软腭音读法。高前元音前可出现 [tʃ dʒ]。[Barbosa & Albano](https://doi.org/10.1017/S0025100304001756) |
| 意大利语，中央主流 | 37 / 37 | 七个重读元音，/j w/ 单列。辅音时长可以区别词义。元音之间的 [ɾ] 是 /r/ 的一种读法。[Rogers & d’Arcangeli](https://doi.org/10.1017/S0025100304001628) |
| 俄语，现代标准语 | 46 / 46 | 圣彼得堡的例子采用六元音分析。咝音系列记作 /ʂ ʐ t͡ɕ ɕː/，区分成对的腭化与非腭化辅音，另列出部分元音弱化后的实际读音。[Yanushevskaya & Bunčić](https://doi.org/10.1017/S0025100314000395) |
| 阿拉伯语，现代标准语 | 38 / 38 | ج 按塞擦音处理，ظ 为齿间音，خ 和 غ 为小舌音。四个强调音保留 ˤ 标记。元音有长短对立。长辅音和两个双元音均作为完整条目列出。[Aljasser 与 Vitevitch，表 1–2](https://sll.ku.edu/sites/sll/files/images/PDFs/AljasserVitevitch.pdf) · [Thelwall & Sa’adeddin](https://doi.org/10.1017/S0025100300004266) |
| 印地语，北部标准 | 58 / 58 | 包括齿音和卷舌音两个系列、送气塞音和气声浊塞音、闪音、音长与鼻化。/æ/ 在英语借词中处于音系边缘。[Ohala](https://sail.usc.edu/~lgoldste/General_Phonetics/Final_Project/Hindi.pdf) · [Pandey，表 6](https://cse.iitk.ac.in/users/cs671/2015/resources/pandey-14_akshara-to-sound-rules-for-hindi.pdf) · [印地语例词拼写](https://docs.aws.amazon.com/polly/latest/dg/ph-table-hindi.html) |
| 印度尼西亚语，标准语 | 36 / 36 | 六个元音、三个词根末尾的双元音和部分闭音节变体。齿音 /t̪/ 与齿龈音 /d/ 在这一分析中构成对立。[ʔ] 是韵尾 /k/ 的一种读法。借词中的擦音另有标记。[Soderberg & Olson](https://doi.org/10.1017/S0025100308003320) |

## 音表与录音的适用范围 {#chart-and-recording-boundaries}

图表使用两个本地 WOFF2 字体子集，取自按 [SIL 开放字体许可证](../../../public/licenses/fern-phonetic/OFL.txt) 授权的 [Andika 7.000](https://software.sil.org/downloads/r/andika/Andika-7.000.zip)。如需重新构建 Fern Phonetic，请在隔离的 Python 环境中安装 `fonttools[woff]==4.69.1`，再运行 `python scripts/subset-ipa-font.py /path/to/Andika-7.000`。基础字母与组合附加符号应放在同一字体中，以便浏览器使用字体的定位表。

每个符号在对照表中只有一个位置。现有的 /tʃ dʒ/ 写法省略了可选的连音线。没有完全对应的基础单元格时，按类别将发音列入元音、肺部气流辅音或声调。所有语言的双元音和卷舌元音都放在相同的分类行内。每一行都列出所选音系表中相关条目的并集。/pʰ/、/ɕː/、/t̪ʰ/ 和 /ɑ̃/ 等符号保留修饰符。ẽ 等附加符号的用例即使也出现在音系表中，仍作为示例保留。辅音表中的空格表示未指定。阴影格子标记了被认为不可能的发音。

详情面板顶部的符号只是标题。点图表中的符号可播放录音，点语言行内的转写可听该语言的示范。再点一次正在播放的音即可停止。例如，普通话和英语都用符号 ɚ。主语言优先播放。选择普通话行的 [ɚ]，再选择英语行 /əɹ/ → 后的 [ɚ]。点击例词，比较“儿”和 *father* 中的非重读元音。

[发音目录](../../../public/ipa/full-sounds.json)把 126 个符号对应到 125 个文件。其中七项使用英语专用录音，涉及五个双元音和两个卷舌元音。它们只在选中英语时播放，并有相应标记。其余 119 项用于演示 IPA 发音。辅音录音中有时带有辅助元音。[ʜ] 和 [ʢ] 的录音采用会厌颤音的读法。英语教学条目关联了 39 个不同的录音示例。[补充录音](../../../public/ipa/LANGUAGE_SOURCES.json)按语言、资源类型及具体例词或发音精确匹配。某种语言的专用录音只用于该语言。如果两种语言的录音不同，详情面板会按语言分行标注，分别提供播放按钮。按钮的无障碍标签和说明会区分通用 IPA 录音与特定语言的示例。缺失录音的条目仍在面板中标出。构建时只为图表提取音频路径。离线署名中保留录音名、作者、许可链接、修订 ID、源文件的 SHA-1、本地文件的 SHA-256 和编辑记录。缺少录音时不会播放替代音频。文件完整性与浏览器播放检查无法代替逐段听辨口音和发音准确性的工作。

## 音频与离线使用 {#audio-and-offline-use}

两份小型图表目录会随应用一起预缓存。Service Worker 接管页面后，即使离线且未安装 IPA 音频包，也能打开图表。安装 IPA 资源包后可以离线播放全部随包提供的录音。如果目录请求失败，浏览器恢复联网后会重试。手动重试会绕过过期的 HTTP 缓存。切换语言会停止播放，并释放之前的音频源。滚动时，详情面板仍固定在底部。

例词按录制时的速度播放，有的是单词朗读，有的是从短语中截取的片段。片段可以只保留词干、一个音节或一组音段。例如，阿拉伯语动词 عَلَّمَ 来自 فعلمه，剪辑时去掉了连词和宾语代词。 خُبْز 的读音截自[阿拉伯语 FLEURS 测试集](https://huggingface.co/datasets/google/fleurs/blob/70bb2e84b976b7e960aa89f1c648e09c59f894dd/data/ar_eg/test.tsv)中的 الخبز。韩语 세 · 새 会依次播放两段分别署名的录音。

部分发音示范带有辅助元音、相邻元音的一部分或长辅音的闭塞段。目录中有 114 段延长处理过的示范。其中一部分采用 [Praat 的重叠相加法](https://www.fon.hum.uva.nl/praat/manual/Sound__Lengthen__overlap-add____.html)，配合两端渐变的[时长层](https://www.fon.hum.uva.nl/praat/manual/DurationTier.html)。另一部分沿用原始音高曲线，在浊音区间的相邻周期之间插值。各段录音的署名记录列有处理方法和选区内的最大延长倍数。要判断自然语速下的时长，请听例词录音。

普通话 [uə] 和 [iu] 分别截取“婚”和“胸”中鼻韵尾之前的介音和元音。每个示范与对应例词采用同一段源录音。延长片段时使用音高同步插值，并在 175 Hz 和 4.8 kHz 处滤波，以减弱低频轰鸣和高频嘶声。这组参数只适用于这两段浊音。对送气和摩擦噪声采用相同的滤波方式会掩盖有用的语音线索。

六个示范音采用单独降速的录音副本，包括普通话“蛙”的 [ua]、日语“いい”的 /iː/、韩语 왜、예、와 的 [we]、[je]、[wa] 和西班牙语 hoy 的 [oi̯]。只有韩语 위 通过 `demonstrates` 与 [wi] 共用完整例词录音。

处理步骤可能包括高通和低通滤波、自适应频谱降噪、静音间隙衰减，以及在两端做短暂的淡入淡出。处理说明中记录了截取的原始区间、淡入淡出、增益和播放余量。 [浏览器回归测试](../../../tests/browser/ipa-languages.spec.ts)将各段录音按 10 毫秒分帧，统计与最响一帧的响度相差不超过 19 dB 的帧数，据此估算可听时长，排除补入的静音。测试还会检查重复辅音示范之间的静音间隔，并测量 [uə] 和 [iu] 解码后的低频与高频残留。这些检查用于补充听辨测试。

普通话声调示例分别截取自 [Wolfdog 录制的 *ma* 四声](https://commons.wikimedia.org/wiki/File:FourMandarinTones.ogg)。在两种视图中，点击同一声调的调形和例词，播放的都是同一个片段。虽然资源包还包含“马”的独立录音，但第三声示范与另外三个声调采用同一位说话人的录音。所有剪切点都位于静音处。署名所列的原录音按 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) 共享，节选沿用这份许可。

这里列出的语言变体描述的是教学模型。各录音提供的说话人所在地和方言信息详略不一。仅凭来源和声学检查，无法逐词确认地区口音或语境中的具体读法。来源冲突、指向不明或未经授权的录音不收入目录。

### 哪些音有录音 {#recording-coverage}

可播放的发音示例覆盖 **572 个教学条目**，共 **542 组不同的语言与示例组合**。这些条目涉及 223 个不同的 IPA 符号。每种语言分别统计，同一示例用于多个条目时只计一次。参考表中所有 113 个可交互符号也有发音示范。记音示例只供对照写法。

各语言的录音目录包含 500 个例词录音和 172 个发音示范，其中包括四个声调片段。加上 125 个基础录音和 39 个英语图表示例，共有 836 个 MP3 文件。为了让已保存的听力练习仍能播放，离线包还保留了全部 39 个英语原始文件，合计 875 个 MP3 文件。[英语录音署名](../../../public/ipa/SOURCES.json)中的 `playback` 字段指向图表使用的处理后副本。

| 语言 | 录制示例 / 具体示例 | 演示 / 条目 |
| --- | ---: | ---: |
| 英文 | 41 / 41 | 43 / 43 |
| 普通话 | 53 / 53 | 53 / 53 |
| 日语 | 37 / 37 | 37 / 37 |
| 韩语 | 44 / 44 | 48 / 48 |
| 法语 | 34 / 34 | 35 / 35 |
| 西班牙语 | 41 / 41 | 46 / 46 |
| 德语 | 44 / 44 | 46 / 46 |
| 葡萄牙语 | 46 / 46 | 49 / 49 |
| 意大利语 | 35 / 35 | 37 / 37 |
| 俄语 | 43 / 43 | 46 / 46 |
| 阿拉伯语 | 36 / 36 | 38 / 38 |
| 印地语 | 53 / 53 | 58 / 58 |
| 印度尼西亚 | 35 / 35 | 36 / 36 |

下表列出录音署名中发音与例词的部分对应关系。

| 语言 | 声音 | 录制示例 |
| --- | --- | --- |
| 意大利语 | /ɲ/ | [gnomi](https://en.wiktionary.org/wiki/gnomi)，*gnomo* 的复数 |
| 印地语 | /ʈ/ | [टोप](https://en.wiktionary.org/wiki/टोप) |
| 印地语 | /ɖʱ/ | [ढाल](https://en.wiktionary.org/wiki/ढाल) 与同一说话人中的 डाल 配对 |
| 印地语 | [kː] | [मक्का](https://en.wiktionary.org/wiki/मक्का) |
| 印度尼西亚 | /oj/ | [aboi](https://en.wiktionary.org/wiki/aboi) |

## 数据与署名 {#data-and-attribution}

要追溯一段录音，请打开[关于](https://lingfern.com/settings/about)。展开 **IPA chart demonstrations** 查看参考表的录音，展开 **English IPA word list** 查看英语例词，或展开 **Additional IPA recordings** 查看其他语言的录音。各条目都链接到来源，并列明贡献者、许可条款和编辑内容。

- [分类](../../../src/app/fullIpa.ts) · [音位与录音](../../../tests/reference.test.ts) · [语言对比](../../../tests/browser/ipa-languages.spec.ts) · [播放与排版](../../../tests/browser/ipa-tables.spec.ts)
- 本页分类改编自国际语音学会 2026 年的图表，沿用 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) 许可。录音和应用代码各自适用原有条款。可到[国际语音学会](https://www.internationalphoneticassociation.org/content/ipa-chart)查看官方图表和再利用条款。
- [音位录音署名](../../../public/ipa/PHONEME_SOURCES.json)和[示例录音署名](../../../public/ipa/SOURCES.json)逐个列出文件的贡献者、来源修订记录、哈希值和许可证。录音来自维基共享资源（Wikimedia Commons），包括署名为 Dvortygirl 的录音。IPA 交互图表是外部参考，其音频另有使用条款。
- [各语言录音署名](../../../public/ipa/LANGUAGE_SOURCES.json)逐段列出来源、说话人或项目、许可、原始和本地文件的哈希值及处理方式。如涉及压缩包、节选或第二个来源，还会注明包内文件、截取范围及第二个来源的署名。源文件哈希值对应压缩包中的原始音频文件。构建产物只播放本地音频。
- 例词与示范的来源包括 [Wikimedia Commons 与 Lingua Libre](https://commons.wikimedia.org/wiki/Help:Lingua_Libre/Download_datasets)、[Shtooka 和其他 SWAC 录音集](https://fsi-languages.yojik.eu/audiocollections/audiocollections.html)，以及 [Tofugu 与 WaniKani](https://github.com/tofugu/japanese-vocabulary-pronunciation-audio)。
- 其他录音来自 [MLCommons 多语言口语词库](https://mlcommons.org/datasets/multilingual-spoken-words/)、[Google FLEURS](https://huggingface.co/datasets/google/fleurs)、[Multilingual LibriSpeech](https://www.openslr.org/94/) 和 [Digital Green](https://huggingface.co/datasets/DigiGreen/Agri_STT_Benchmarking_Dataset)。 Mashael Muhanna 为 Storybooks Canada 朗读了 [لِنَعُدَّ الحَيَوَانَاتِ](https://storybookscanada.ca/stories/ar/0327/) 和 [صغير الحمار](https://storybookscanada.ca/stories/ar/0201/)。
- 表格布局参考了 [ipachart.com](https://www.ipachart.com/)。英语发音和转写的选择参考了[剑桥词典](https://dictionary.cambridge.org/us/help/phonetics)和[牛津词典](https://www.oxfordlearnersdictionaries.com/about/english/pronunciation_english)。
