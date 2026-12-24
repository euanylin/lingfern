---
title: "تحليل صيغ الكلمات باستخدام جداول التصريف"
description: "ابحث عن جداول التصريف للألمانية والروسية والبولندية والمجرية والفنلندية، وراجع حدود استنتاج الجذع من الصيغة المصرفة."
---

المكتبات المُعدة بحسب `content/morphology-{de,ru,pl,hu,fi}.json`، وعدد الحروف في `content/morphology-paradigm-profiles.json`، وعناصر الاختبار المُستمدة من المصدر مشار إليها بـ [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/). يُتاح النص الكامل [الكامل](../../../public/ipa/CC-BY-SA-3.0.txt) بشكل مُضمن. أعد الاعتبار للعملاء والمساهمين أدناه ومساهمي Lingfern، وحدد التعديلات واحتفظ بشرط "الإذن المُعاد" عند تكييف هذه البيانات.

## المصادر {#sources}

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/). يستخدم Lingfern الإصدار [v1](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a) للترجمة إلى اللغات الألمانية والروسية والبولندية والهنغارية والفنلندية، بالإضافة إلى الترجمة إلى اللغات الروسية والهنغارية والفنلندية. يُشكر المُعدين في موقع Wiktionary على مساهماتهم في هذا العمل.
- Khuyagbaatar Batsuren · [مهمة SIGMORPHON 2022](https://aclanthology.org/2022.sigmorphon-1.11/). تقدم مجموعات التدريب على مستوى الكلمات للروسية والهنغارية [مُدخلات التجزئة](https://github.com/sigmorphon/2022SegmentationST/tree/ac161e1107e423577e922b05f8c43c6ebad6722a/data) دلائل تجزئة ومقاييس مزدوجة. تُستخدم التسميات الخاصة بالتطوير والاختبار فقط من خلال الأمر المُختياري للمقارنة.
- مشروع [UniMorph](https://unimorph.github.io/) ومساهموه. [الألمانية](https://github.com/unimorph/deu/tree/d226d2112d3490d8f04ece10d4538123d4297a39) و[الهنغارية](https://github.com/unimorph/hun/tree/20d5e04211bbab3dd689c99637356a8eab7c5fd7) يُعَدّون لدفتر المصطلحات الإنجليزي من ويكيةشناريا. تحويل الهنغارية من قِبل كريستو كيروف وريان كوتيريل وخرغابااطار باتسورن، وتأكيد من جوديت أك وغابور بيلا. الإصدار [الروسية](https://github.com/unimorph/rus/tree/50dcabfd0a04bd4d187ffb0d5cdd54af94863dec) و[الفنلندية](https://github.com/unimorph/fin/tree/fe0a2707244ed2ce2fe5d92a4a57c92271b32e1f) يُعَدّون لمساهمي ويكيبديا.
- [UniMorph Polish](https://github.com/unimorph/pol/tree/021f30fde6529be8433ec2f0e41b062f1c694c4c) · `pol.xz` · [Słownik gramatyczny języka polskiego (SGJP)](https://sgjp.pl/). المؤلفون · Marcin Woliński, Zygmunt Saloni, Robert Wołosz, Włodzimierz Gruszczyński, Danuta Skowrońska & Zbigniew Bronk. التحويل إلى UniMorph · Witold Kieraś. Saloni et al., *Słownik gramatyczny języka polskiego*, الطبعة الثالثة (2015). Woliński & Kieraś, *The On-Line Version of Grammatical Dictionary of Polish* (LREC 2016). ملف ويكاموس المنفصل `pol` مخصّص للمقارنة فقط.
- تُعد عملية التمرير مُستندة إلى عمل Avinash Bhojanapalli [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs). تُرفق مذكرة [MIT](../../../public/licenses/english-morphology/Crosstem-MIT.txt) الأصلية مع التنفيذ.

## التعديلات والقيود {#modifications-and-limits}

تُقوم Lingfern بتوحيد كتابة الكلمات وفقًا لـ NFC، وتحتفظ بـ الكلمات المفردة، والمشتقات المكتوبة، وحزم السمات، وتعديلات محددة لكل ليمما. كما تُزيل التكرار في السجلات، وتُستبعد المجموعات المتعددة الكلمات والأنماط السلبية، وتُجمع التعديلات المتطابقة، وتُضغط كل قاموس بشكل منفصل. يُحسب عدد الحروف وفق ترتيب الاستعلامات الممكنة بالحروف اللاتينية. لا يُؤسس تَمْكِنُ تَمْكِنِي. تُصنَّف التساؤلات المُكوّنة، والتوسّعات المنتجة، والقراءات المنافسة كمُستحيلة.

- يُعاد تفسير الكلمات باللغة الألمانية حسب حالة الحرف. يعيد المُجمّع استرداد الجسيمات القابلة للتفريق من دليل الشكل المُستَمَر، ويستبعد المركبات المُقطوعة ويضيف أشكال داتي معاصرة غير مُحددة بجانب الأشكال المتبقية التي تنتهي بــ "e". يميز المُحلّل عنصر الربط من تالي الحالة ويتعامل مع مُarker مُتقطع للجُزء المُشارك.
- يُسمح للبحث بالروسية بمعالجة علامة "ё" المفقودة كمُعَادل. يُحدث المُجمّع تحديثات للعلامات النهائية الصعبة، ويملأ الفجوات بين المصادر، ويقوم بتصفية العلامات المُختصرة للتوابع التي تُكرر تعبيرات المُضارع. يمكن أن يُلحق تذييل مُعَكوس بعد صيغة محدودة مُثبتة بشكل منفصل. تُحتفظ الأسماء المرتبطة بأشكالها الكاملة ونُسَبها السطحية حول "و" أو "إ". وتم تضمين الأشكال المُستبدلة بشكل منفصل.
- تُنسَب علامات "الشخص الثاني" في أشكال -sz و-cie إلى السجع والجمع. تُعطى أشكال المستقبل للأشكال المُستندة إلى "الإكمال" من الظروف المُضمرة. تُحتفظ أشكال "الإيجابية" والاسم اللفظي للجمل بخصائص التغير. يُستبعد أيضًا الأفعال النشطون السلبيون الذين يفتقدون إلى تسمية NEG النهائية.
- تستخدم اللغة الهنغارية مُمتلكات مُثبتة مع علامات الحالة الخارجية، بما في ذلك السُّفُجات المُتَمَسِّكة. تسمح اللغة الفينلندية بوجود الحالة قبل ممتلكات الكلمة، ومتتاليات مُختصرة مُربوطة. يقوم المُجمّع بتصفية الأمثلة التي تشير إلى كلمات ممتلكة أو مُتَحَدِّدة بحالة كأمثلة جديدة. تتوسع الفئات المُستخدمة في التشكيل لللغة الفينلندية إلى الكلمات: käsi، vuosi، kieli، päivä وsade. تستخدم الفئات المُستخدمة للأسماء المُمثلة للفاعل فئات منفصلة لـ -aja/-äjä و-ija/-ijä.
- تُعرض `scripts/morphology-supplements.mjs` معايير إضافية، وتصحيحات مُصنّفة، وعلاقات بدرجة أولوية أقل. تصف هذه التحليلات قراءات مختارة لحروف منفصلة. قد تتطلب معاني مُختصرة، أو أنواع محلية، أو أسماء، أو مركبات غير مألوفة، أو أشكال مُنتجة بسرعة تحليلًا يدويًا.

## إعادة إنتاج البناء {#reproduction}

استخدم إصدار Node الخاص بالمشروع واعتماداته بالإضافة إلى الأمر `xz`. احفظ الأحرف الأصلية تحت أسماء القوائم في `scripts/morphology-paradigms-sources.json`. تُظهر قائمة روابط غير قابلة للتعديل وقيم SHA-256. مدخلات البناء 16 هي الجداول الخمسة للإحالة في MorphyNet، والجداول الثلاثة للإحالة (أبقِ ملف ZIP الروسي كما هو)، وملفين تدريبيين من SIGMORPHON، وـ UniMorph `deu`، `rus`، `pol.xz`، `hun`، `fin.1` و`fin.2`. لا تقم بفك ضغط أو تغيير أسماء المدخلين المضغوطين.

```sh
node --max-old-space-size=4500 scripts/morphology-paradigms.mjs /path/to/files --check
node scripts/morphology-paradigms-benchmark.mjs --check
node scripts/morphology-paradigms-benchmark.mjs --review --check
node scripts/morphology-paradigms-benchmark.mjs --evaluation
node scripts/morphology-paradigms-benchmark.mjs --index
node scripts/morphology-paradigms-benchmark.mjs --projections
node scripts/morphology-paradigms-benchmark.mjs ru /path/to/files/rus.word.test.gold.tsv
node scripts/morphology-paradigms-benchmark.mjs hu /path/to/files/hun.word.test.gold.tsv
node scripts/morphology-paradigms-benchmark.mjs de /path/to/files/deu.inflectional.v1.tsv
node scripts/morphology-paradigms-benchmark.mjs pl /path/to/files/pol
```

إلغاء `--check` على المترجم لإعادة توليد جميع القواميس وملف التحقق. لا يحتاج البناء العادي أو تحليل التشغيل إلى وصول إلى هذه المخازن.

تُستخدم مصطلحات مُختَّلة مُحددة لكل لغة في مجموعات التقدير، المراجعة، وعينات المصدر غير المُفلترة. تُستخدم مجموعة المراجعة لفحص أمثلة المصدر بعد التحقق من حالات تناقضية وتركيبات غير مُلَمَّسة. أما المجموعة غير المُفلترة، فتُحتفظ بتوافر هذه الصراعات لغرض التحقيق. الإحصاءات الاختيارية لـ SIGMORPHON تقيّم تسلسلات الأوراق، والتي لا تتمكن من تحديد الربط الداخلي أو فئة المُصطلح أو دقة التحويل. تُقيّم ملفات MorphyNet الألمانية وUniMorph البولونية بشكل منفصل تداخل القواميس للأسماء بحسب المُصطلح، والكتابة، ونوع الحالة وعدد العناصر. المصادر المُدخلة تُظهر تداخلًا.
