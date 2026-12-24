---
title: "بناء الفهرس الصرفي للفرنسية وتقييمه"
description: "اطّلع على بيانات الفرنسية في MorphyNet وكيفية انتقاء المداخل وتحويلها إلى فهرس محلي وخطوات إعادة بنائه وتقييمه."
---

## المصادر وشروط الاستخدام {#sources-and-terms}

تُوزع Lingfern مؤشرها المُعد للغة الفرنسية في `content/morphology-fr.json` وفقًا لـ [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/). يمكن تحميل نص الترخيص من خلال [المرجع](../../../public/ipa/CC-BY-SA-3.0.txt). اُعطِ الاعتبار للمشاريع الأصلية، ومساهمي ويكيةشناري، ومساهمي Lingfern، واحرص على توضيح التغييرات واحتفاظك بشروط "الإعادة" المطبقة على البيانات المُعدة.

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/)، [الفرنسية v1](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/fra). تغطي [رخصة المصدر](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license) أزواجًا وفئات ونماذج التحويل والتقسيم المستمدة من ويكيةشناري.
- Khuyagbaatar Batsuren · [مهمة تجربة SIGMORPHON 2022](https://aclanthology.org/2022.sigmorphon-1.11/)، [تقسيم تدريب الكلمة الفرنسية](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.train.tsv)، [CC BY-SA 3.0](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license). تُبنى هذه المهمة على ويكية تونير، مورفنيت، أوينمورف وعوامل الاعتماد الكلي. تستخدم Lingfern هذا التقسيم لحدود الكلمات المركبة، الكلمات الكاملة، ودليل وجود أشكال متكررة.
- [مساهمو Unimorph، المُنَسَّبَات الفرنسية](https://github.com/unimorph/fra/tree/f672f8cceb2d5f5a1e2241b5622c8845f8274635), [CC BY-SA 3.0](https://github.com/unimorph/fra/blob/f672f8cceb2d5f5a1e2241b5622c8845f8274635/README.md). يحتفظ Lingfern بخلايا فارغة للأفعال المُلاحظة في قاموس التَّحَوُّلات.
- تُشارك Lingfern تسلسلًا عرضيًا للروابط الأصلية مع [مُحلِّل الإنجليزية](../../../public/licenses/english-morphology/README.md)، الذي تم تطويره من [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs) بواسطة أفيناش بوهانابالي. تُطبَّق مذكرة [MIT](../../../public/licenses/english-morphology/Crosstem-MIT.txt) على هذا التحديث.

تُقوم Lingfern بتوحيد Unicode، ورسم ميزات نحوية، وتصفية التسجيلات المتناقضة والتحليلات غير المُفهومة، وتعزيز الأشكال غير المنتظمة، وتسجيل تغيرات الإملاء السطحي، وتصنيف التعديلات المُرخصة حسب المُنَظَّم. يعيد المُحلل بناء الأشجار ويعطى الأولوية للخيارات على الجهاز. العلاقة المُستمدة والقراءات الغامضة تتطلب مراجعة. تختلف الانتشار حسب الـlemma، والكتابة، ونوع اللغة، وتحليلها.

## إعادة إنتاج البناء {#reproduction}

أعد تجميع هذه الملفات الأربع خارج المخزن. يتحقق من قبل المترجم من كل SHA-256 قبل الاستخدام.

- [fra.derivational.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/fra/fra.derivational.v1.tsv)
- [fra.inflectional.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/fra/fra.inflectional.v1.tsv)
- [fra.word.train.tsv](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.train.tsv)
- [fra](https://raw.githubusercontent.com/unimorph/fra/f672f8cceb2d5f5a1e2241b5622c8845f8274635/fra)

من جذع المشروع، ابدأ بـ `node scripts/morphology-french.mjs /path/to/files --check` لمقارنة ملف المؤشر حرفًا حرفًا. تجاهل `--check` لاستعادة الملف. تستخدم تطبيقات البناء العادي والبناء العادي البيانات المُجمعة دون الاتصال بالمصدر.

## التقييم {#evaluation}

أعد `node scripts/morphology-french-benchmark.mjs` للنظام المحلي للإحصاء، أو أضف `--index` للتحقق من البنية والكتابة عبر المؤشر المدمج. لاستخدام تحليل تفصيلي للتقسيم، امرر مسار ملف [العلامات الفرنسية للاختبار](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.test.gold.tsv). لا يقرؤه مُجمّع الكود. تُغطي تسميات التجزئة فقط التسلسلات النهائية. تُشارك مصادرها الأساسية مع المؤشر، ولا تُقيّم ترتيب الربط أو اختيار القراءة.
