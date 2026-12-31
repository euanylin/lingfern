---
title: "تحليل صيغ الكلمات باستخدام جداول التصريف"
description: "ابحث عن جداول التصريف للألمانية والروسية والبولندية والمجرية والفنلندية، وراجع حدود استنتاج الجذع من الصيغة المصرفة."
---

توزّع Lingfern القواميس المعدّلة في `content/morphology-{de,ru,pl,hu,fi}.json` وإحصاءات تكرار المحارف في `content/morphology-paradigm-profiles.json` ومدخلات الاختبار المستمدّة من المصادر بموجب ترخيص [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/). يمكن قراءة [نص الترخيص الكامل](../../../public/ipa/CC-BY-SA-3.0.txt) دون اتصال بالإنترنت. عند إعادة استخدام هذه البيانات، انسب العمل إلى المشاريع والمساهمين المذكورين أدناه والمساهمين في Lingfern، وبيّن ما أجريته من تعديلات، وأبقِ على شروط المشاركة بالمثل السارية على البيانات المعدّلة.

## المصادر {#sources}

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/). يستخدم Lingfern [هذه الملفات](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a) لتحليل الاشتقاق في الألمانية والروسية والبولندية والمجرية والفنلندية، والتصريف في الروسية والمجرية والفنلندية. انسب البيانات إلى محرّري Wiktionary المساهمين.
- Khuyagbaatar Batsuren · [مهمة SIGMORPHON 2022](https://aclanthology.org/2022.sigmorphon-1.11/). تقدم مجموعات التدريب على مستوى الكلمات للروسية والهنغارية [مُدخلات التجزئة](https://github.com/sigmorphon/2022SegmentationST/tree/ac161e1107e423577e922b05f8c43c6ebad6722a/data) دلائل تجزئة ومقاييس مزدوجة. تُستخدم التسميات الخاصة بالتطوير والاختبار فقط من خلال الأمر المُختياري للمقارنة.
- مشروع [UniMorph](https://unimorph.github.io/) والمساهمون فيه. تنسب بيانات [الألمانية](https://github.com/unimorph/deu/tree/d226d2112d3490d8f04ece10d4538123d4297a39) و[المجرية](https://github.com/unimorph/hun/tree/20d5e04211bbab3dd689c99637356a8eab7c5fd7) الفضل إلى ويكاموس الإنجليزي. حوّل بيانات المجرية Christo Kirov وRyan Cotterell وKhuyagbaatar Batsuren، وراجعها Judit Ács وGábor Bella. تنسب بيانات [الروسية](https://github.com/unimorph/rus/tree/50dcabfd0a04bd4d187ffb0d5cdd54af94863dec) و[الفنلندية](https://github.com/unimorph/fin/tree/fe0a2707244ed2ce2fe5d92a4a57c92271b32e1f) الفضل إلى مساهمي ويكيبيديا.
- [UniMorph Polish](https://github.com/unimorph/pol/tree/021f30fde6529be8433ec2f0e41b062f1c694c4c) · `pol.xz` · [Słownik gramatyczny języka polskiego (SGJP)](https://sgjp.pl/). المؤلفون · Marcin Woliński, Zygmunt Saloni, Robert Wołosz, Włodzimierz Gruszczyński, Danuta Skowrońska & Zbigniew Bronk. التحويل إلى UniMorph · Witold Kieraś. Saloni et al., *Słownik gramatyczny języka polskiego*, الطبعة الثالثة (2015). Woliński & Kieraś, *The On-Line Version of Grammatical Dictionary of Polish* (LREC 2016). ملف ويكاموس المنفصل `pol` مخصّص للمقارنة فقط.
- تُعد عملية التمرير مُستندة إلى عمل Avinash Bhojanapalli [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs). تُرفق مذكرة [MIT](../../../public/licenses/english-morphology/Crosstem-MIT.txt) الأصلية مع التنفيذ.

## التعديلات والقيود {#modifications-and-limits}

يوحّد Lingfern الكتابة بصيغة NFC ويحتفظ بالكلمات المفردة والاشتقاقات المصنفة ومجموعات السمات والتعديلات المثبتة لكل مدخل. يحذف المجمّع الصفوف المكررة وأنماط التصريف غير المدعومة التي تشمل عدة كلمات أو صيغ النفي. يجمع التعديلات المتطابقة ويضغط كل معجم على حدة. يقتصر دور تكرار الأحرف على ترتيب البحث في الكلمات المكتوبة بالحروف اللاتينية. تُوسم المركبات المفترضة والتوسعات القياسية والقراءات المتنافسة بأنها غير مؤكدة.

- يتجاهل البحث بالألمانية الفرق بين الأحرف الكبيرة والصغيرة. يستعيد المجمّع الأجزاء القابلة للانفصال من صيغة المصدر، ويستبعد المركبات المبتورة ويضيف صيغ حالة الداتيف الحديثة غير الموسومة إلى الصيغ التي ما زالت تنتهي بـ -e. يميز المحلل بين عنصر الوصل ولاحقة الحالة الإعرابية ويتعرف على علامة الصيغة الوصفية التي تحيط بالجذع من جهتين.
- يتيح البحث بالروسية تجربة ё عند كتابة е من دون النقطتين. يوافق المجمّع كتابة علامة التفخيم النهائية مع الإملاء الحديث ويستكمل النواقص من المصادر المختلفة ويستبعد وسوم الزمن المبتورة التي تكرر صيغ النعوت الفعلية الماضية. قد تتبع اللاحقة الانعكاسية صيغة فعل مصرّفة مثبتة على حدة. تحتفظ الأسماء في المركب بصيغها الكاملة والجذوع الظاهرة على جانبي حرف الوصل о أو е. تُدرج الصيغ الإبدالية المراجعة في قائمة مستقلة.
- في البولندية تدل نهاية المخاطب -sz على المفرد و-cie على الجمع. تصنّف صيغ غير الماضي البسيطة للأفعال تامة الجانب ضمن المستقبل. تحتفظ الصيغ الوصفية الفعلية المثبتة والأسماء الفعلية بتصريفها الإعرابي. ويستبعد المجمّع صيغ اسم الفاعل المنفية التي ينقصها وسم NEG في النهاية.
- في المجرية تُستخدم صيغ ملكية موثقة تليها علامات الحالة الإعرابية، بما فيها اللواحق التي خضعت للمماثلة الصوتية. في الفنلندية قد تسبق علامة الحالة علامة الملكية، وتسلسل اللواصق مقيّد. يستبعد المجمّع الأمثلة التي تعدّ صيغ الملكية أو الصيغ المعربة مداخل جديدة. تُطبّق فئات تصريف فنلندية محددة أيضًا على käsi وvuosi وkieli وpäivä وsade. وتنتمي أسماء الفاعل المنتهية بـ -aja/-äjä و-ija/-ijä إلى فئتين منفصلتين.
- يسرد `scripts/morphology-supplements.mjs` أنماط تصريف إضافية وتصحيحات مصنفة وعلاقات أقل أولوية. تغطي التحليلات قراءات مختارة للكلمات المعزولة. وقد تحتاج المعاني المعجمية الخاصة واللهجات والأسماء والمركبات النادرة والصيغ شديدة الإنتاجية إلى تحليل يدوي.

## إعادة إنتاج البناء {#reproduction}

استخدم بيئة Node.js الخاصة بالمشروع وتبعياته وأمر `xz`. يبيّن `scripts/morphology-paradigms-sources.json` أسماء الملفات وعناوينها وقيم SHA-256. يقرأ المترجم 16 ملفًا. يوفّر MorphyNet خمسة جداول للاشتقاق وثلاثة للتصريف تخص الروسية والمجرية والفنلندية. أضف ملفَّي تدريب من SIGMORPHON وستة ملفات من UniMorph (`deu`، `rus`، `pol.xz`، `hun`، `fin.1`، `fin.2`). أبقِ ملف ZIP الروسي وملف XZ البولندي كما هما.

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

احذف `--check` لإعادة توليد المعاجم وملف إعدادات البحث. لا يحتاج البناء المعتاد ولا التحليل المحلي إلى الاتصال بمستودعات المصادر.

لكل لغة قوائم منفصلة من الكلمات الموسومة لاختبار الانحدار والمراجعة والتشخيص. تستبعد عينة المراجعة الصيغ التي تحتمل أكثر من حالة إعرابية والمركبات التي لم تُحدَّد حدود مكوّناتها. تحتفظ العينة غير المصفّاة بها للتشخيص. تقتصر المقارنة مع SIGMORPHON على تسلسل أوراق الشجرة ولا تتحقق من العلاقات الداخلية أو أقسام الكلام أو التصريف. يقيس ملف MorphyNet الألماني وملف UniMorph البولندي تداخل معاجم الأسماء بحسب المدخل المعجمي والتهجئة والحالة الإعرابية والعدد. يوجد تداخل بين المصادر الأصلية.
