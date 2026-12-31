---
title: "صرف الإيطالية والإسبانية والبرتغالية"
description: "قارن مصادر بيانات الاشتقاق والتصريف في اللغات الثلاث، وطرق معالجة التغيّرات الإملائية والصيغ الشاذة والضمائر المتصلة."
---

توزّع Lingfern القواميس المعدّلة في `content/morphology-{it,es,pt}.json` وإحصاءات تكرار المحارف في `content/morphology-profiles.json` بموجب ترخيص [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/). يمكن قراءة [نص الترخيص الكامل](../../../public/ipa/CC-BY-SA-3.0.txt) دون اتصال بالإنترنت. عند إعادة استخدام هذه البيانات، انسب العمل إلى المشاريع الأصلية ومساهميها والمساهمين في ويكاموس وويكيبيديا وLingfern، وبيّن ما أجريته من تعديلات، وأبقِ على شروط المشاركة بالمثل السارية على البيانات المعدّلة.

## المصادر والتعديلات {#sources-and-changes}

- Khuyagbaatar Batsuren وGábor Bella وFausto Giunchiglia، [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/). تزوّدنا ملفات الاشتقاق والتصريف الخاصة بـ[الإيطالية](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/ita) و[الإسبانية](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/spa) و[البرتغالية](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/por) بأزواج من الكلمات وأصولها الاشتقاقية، وفئات الكلمات واللواصق والصيغ المصرفة المستمدة من ويكاموس. [ترخيص المصدر](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license).
- المساهمون في [UniMorph](https://unimorph.github.io/). يستكمل Lingfern صيغ الأفعال الناقصة من جداول التصريف في [الإيطالية](https://github.com/unimorph/ita/blob/fa2cc6ce173643e748bd8f4162709365bdc98805/README.md) و[الإسبانية](https://github.com/unimorph/spa/blob/b9655efb0e5ce0f99809badaa7f4e93017ab8430/README.md) و[البرتغالية](https://github.com/unimorph/por/blob/fc2778e08e2da476d9d2f27f15f218b1cbb25ad5/README.md). يبيّن كل مصدر مرتبط أسماء المساهمين وشروط CC BY-SA 3.0.
- Khuyagbaatar Batsuren و[فريق المهمة المشتركة في SIGMORPHON 2022](https://aclanthology.org/2022.sigmorphon-1.11/). تقدّم بيانات التدريب في [الإيطالية](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/ita.word.train.tsv) و[الإسبانية](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/spa.word.train.tsv) شواهد على الكلمات الكاملة والحدود بين الوحدات الصرفية، ومنها كلمات إيطالية يُحتمل أنها مركّبة. [ترخيص المصدر ونسب البيانات إلى أصحابها](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license). لا تُستخدم بيانات SIGMORPHON للبرتغالية.
- تستند خوارزمية البحث بالعرض عن العُقد الأم، المشتركة بين اللغات، إلى [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs) من تطوير Avinash Bhojanapalli. يرافق الشيفرة [إشعار ترخيص MIT](../../../public/licenses/english-morphology/Crosstem-MIT.txt).

يوحّد Lingfern تمثيل النص في Unicode، ويطابق مجموعات السمات، ويستبعد الفئات المتعارضة والأزواج غير الواضحة. يضيف بعض التناوبات الإملائية والصيغ الشاذة ويجمع التحويلات القابلة للعكس حسب المدخل المعجمي. تحدد تكرارات متتاليات الأحرف الثلاثية في المعاجم، بعد تكميمها، ترتيب البحث المحلي. الترتيب تقديري وقد تتطلب القراءات المستنتجة أو المتنافسة تصحيحًا.

تستند بعض القواعد إلى المراجع النحوية التالية. لا تتضمن الحزمة جداول أو تسجيلات إضافية.

- تتبع مطابقة صيغ اسم الفاعل واسم المفعول في الإيطالية [شرح Treccani](https://www.treccani.it/enciclopedia/participio_%28La-grammatica-italiana%29/). وتعتمد صيغ الأفعال المساعدة وتركيبات الضمائر على [Zanichelli](https://staticmy.zanichelli.it/catalogo/assets/a03.9788808128300.pdf#page=24) و[Collins](https://www.collinsdictionary.com/it/coniugazione/italiano/avere) و[Treccani](https://www.treccani.it/enciclopedia/pronomi-personali_%28La-grammatica-italiana%29/).
- يتبع رسم علامة النبر عند اتصال الضمائر بآخر الفعل الإسباني [دليل الإملاء الصادر عن RAE](https://www.rae.es/diccionario-estudiante/docs/ortografia.pdf#page=16).
- تُراجع الصيغ البرتغالية الشاذة بالرجوع إلى [مدخل morrer في Infopédia](https://www.infopedia.pt/dicionarios/verbos-portugueses/morrer) ومدخلَي [repor](https://dicionario.priberam.org/conjugar/reposto) و[eleger](https://www.dicionario.priberam.org/conjugar/eleger) في Priberam.
- يستند الإملاء والضمائر المتصلة في البرتغالية إلى شروح Ciberdúvidas عن [نهاية الماضي -ámos](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/a-norma-e-as-terminacoes--amos-e--amos/27730) و[اتصال الضمائر](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/pronomes-pessoais/6149) و[الصيغتين -lo و-no](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/a-origem-de--lo-e--no-pronome-pessoal--o/34400).

## إعادة إنتاج البناء {#reproduction}

استخدم عناوين URL وقيم SHA-256 المحددة في `scripts/morphology-romance-sources.json`. ضع ملفات البناء الـ12 في مجلد محلي واحد بالأسماء الواردة في قائمة الملفات. أدرج جزأي بيانات التصريف الإسبانية وملف البرتغالية `pt.inflectional.v1.tsv` وملفات UniMorph التي لا تحمل امتدادًا وهي `ita` و`spa` و`por`. ملفات التطوير والاختبار الأربعة اختيارية ولا تدخل في عملية التجميع.

نفّذ الأوامر التالية من جذر المستودع في بيئة Node.js المحددة للمشروع. لإعادة توليد الفهارس، احذف `--check` من أمر التجميع. يستخدم التحقق محليًا بيانات عامة وحالات مصطنعة لاختبار الانحدار.

```sh
node scripts/morphology-romance.mjs /path/to/files --check
node scripts/morphology-romance-benchmark.mjs --check
node scripts/morphology-romance-benchmark.mjs --evaluation --check
node scripts/morphology-romance-benchmark.mjs --index
node scripts/morphology-romance-benchmark.mjs it /path/to/files/ita.word.test.gold.tsv
node scripts/morphology-romance-benchmark.mjs es /path/to/files/spa.word.test.gold.tsv
```

تقارن اختبارات SIGMORPHON الاختيارية تسلسل العُقد الورقية بالتسلسل المتوقع للتحقق من التطابق التام ضمن مجموعة الأحرف الصغيرة المدعومة. تشترك البيانات المصدرية مع قواميس أخرى في بعض المدخلات. لا تتحقق هذه المقارنات من ترتيب العُقد الأم أو الفئة أو السمات النحوية.
