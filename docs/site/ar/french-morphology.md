---
title: "بناء الفهرس الصرفي للفرنسية وتقييمه"
description: "اطّلع على بيانات الفرنسية في MorphyNet وكيفية انتقاء المداخل وتحويلها إلى فهرس محلي وخطوات إعادة بنائه وتقييمه."
---

## المصادر وشروط الاستخدام {#sources-and-terms}

توزّع Lingfern الفهرس الفرنسي المعدّل في `content/morphology-fr.json` بموجب ترخيص [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/). يمكن قراءة [نص الترخيص الكامل](../../../public/ipa/CC-BY-SA-3.0.txt) دون اتصال بالإنترنت. عند إعادة استخدام هذه البيانات، انسب العمل إلى المشاريع الأصلية والمساهمين في ويكاموس وLingfern، وبيّن ما أجريته من تعديلات، وأبقِ على شروط المشاركة بالمثل السارية على البيانات المعدّلة.

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/)، [بيانات الفرنسية](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/fra). يشمل [ترخيص المصدر](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license) أزواج الكلمات والفئات والتصريف والتجزئة المستمدّة من Wiktionary.
- Khuyagbaatar Batsuren، [فريق المهمة المشتركة SIGMORPHON 2022](https://aclanthology.org/2022.sigmorphon-1.11/)، [بيانات التدريب على تجزئة الكلمات الفرنسية](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.train.tsv)، [CC BY-SA 3.0](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license). تعتمد المهمة على بيانات Wiktionary وMorphyNet وUniMorph وUniversal Dependencies. يستخدم Lingfern بيانات التدريب لتحديد الحدود بين عناصر الكلمات المركبة والكلمات الكاملة والجذوع المتكررة.
- [جداول التصريف الفرنسية التي قدّمها المساهمون في UniMorph](https://github.com/unimorph/fra/tree/f672f8cceb2d5f5a1e2241b5622c8845f8274635)، [CC BY-SA 3.0](https://github.com/unimorph/fra/blob/f672f8cceb2d5f5a1e2241b5622c8845f8274635/README.md). يستكمل Lingfern صيغ التصريف الناقصة للأفعال الواردة أصلًا في معجم التصريف فقط.
- يشترك محلل الفرنسية مع [محلل الإنجليزية](../../../public/licenses/english-morphology/README.md) في البحث بالعرض عبر روابط العقد الأم. هذه الطريقة مقتبسة من [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs) الذي وضعه Avinash Bhojanapalli، ويسري عليها [ترخيص MIT](../../../public/licenses/english-morphology/Crosstem-MIT.txt).

يوحّد Lingfern تمثيل النص في Unicode، ويربط السمات النحوية بنظائرها، ويستبعد المداخل المتعارضة والتحليلات غير الواضحة. يضيف الصيغ الشاذة ويسجل التغيرات الإملائية ويجمع قواعد التحويل المسموح بها حسب نمط التصريف. يعيد المحلل بناء الأشجار ويرتب البدائل على الجهاز. تحتاج العلاقات المستنتجة والقراءات الملتبسة إلى مراجعة. تختلف التغطية باختلاف المدخل والإملاء والمستوى اللغوي والتحليل.

## إعادة إنتاج البناء {#reproduction}

ضع الملفات الأربعة معًا في مجلد خارج المستودع. يتحقّق المصرّف من قيمة SHA-256 لكل ملف قبل استخدامه.

- [fra.derivational.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/fra/fra.derivational.v1.tsv)
- [fra.inflectional.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/fra/fra.inflectional.v1.tsv)
- [fra.word.train.tsv](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.train.tsv)
- [fra](https://raw.githubusercontent.com/unimorph/fra/f672f8cceb2d5f5a1e2241b5622c8845f8274635/fra)

من المجلد الرئيسي للمشروع، شغّل `node scripts/morphology-french.mjs /path/to/files --check` لمقارنة الفهرس بايتًا بايتًا. احذف `--check` لإعادة توليد الفهرس. يستخدم التطبيق وعمليات البناء المعتادة البيانات المصرّفة دون الاتصال بالمصادر.

## التقييم {#evaluation}

شغّل `node scripts/morphology-french-benchmark.mjs` لاختبار الانحدار المحلي. أضف `--index` لفحص البنية والتهجئة في كامل الفهرس المرفق. لفحص التقسيم على حدة، مرّر مسار [وسوم الاختبار الأصلية للكلمات الفرنسية](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.test.gold.tsv). لا يقرأ المصرّف هذا الملف. تقتصر وسوم التقسيم على تسلسل أوراق الشجرة وتستند إلى مصادر الفهرس نفسها. لا تقيس هذه الوسوم صحة ترتيب الإلحاق أو اختيار القراءة.
