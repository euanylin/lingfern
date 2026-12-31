---
title: "تحليل الجذور واللواصق والتصريف في الإنجليزية"
description: "تتبّع بحث المحلّل في عائلات الكلمات واستفادته من أقسام الكلام والتغيّرات الإملائية لترتيب التحليلات المحتملة."
---

تتبع محللات [الفرنسية](../../../public/licenses/french-morphology/README.md) و[الإيطالية والإسبانية والبرتغالية](../../../public/licenses/romance-morphology/README.md) و[الألمانية والروسية والبولندية والمجرية والفنلندية](../../../public/licenses/paradigm-morphology/README.md) الطريقة نفسها في اجتياز الرسم البياني. يوضح كل رابط مصادر البيانات وقواعد التصفية والتراخيص وخطوات إعادة بناء المعجم.

## الخوارزمية {#algorithm}

يستخدم Lingfern طريقة معدّلة من [خوارزمية الاجتياز في Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs) التي وضعها Avinash Bhojanapalli، ويرفق [إشعار ترخيص MIT الأصلي](../../../public/licenses/english-morphology/Crosstem-MIT.txt). يتتبع البحث بالعرض الروابط المؤدية إلى العقد الأم، ويأخذ حجم العائلة المعجمية الإنجليزية في الحسبان عند ترتيب النتائج. يسجل كل مسار الفئة النحوية وترتيب اتصال العناصر، وقد تصل مسارات مختلفة إلى الأساس نفسه. يعيد كود TypeScript بناء المكونات الوسيطة والكلمات المركبة والصيغ التصريفية. يعمل المتصفح دون خدمة Python أو Rust.

## البيانات {#data}

يخضع فهرس الصرف الإنجليزي المعدّل في `content/morphology-en.json` وجدول البحث في القاموس المشتق منه في `src/shared/dictionary-inflections.json` لترخيص [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/). يمكن قراءة [نص الترخيص الكامل](../../../public/ipa/CC-BY-SA-3.0.txt) دون اتصال بالإنترنت. وتظل كل مادة أصلية خاضعة لشروطها الخاصة.

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia (2021), [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/). يستخدم Lingfern [المجموعة الإنجليزية](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/eng) من MorphyNet ومساهمي Wiktionary بترخيص [CC BY-SA 3.0](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license). يرشّح Lingfern التغيّرات الإملائية ويراجع انتقالات الفئات ويجمع الأصول المقبولة بحسب اللواصق ويحتفظ باستثناءات التصريف.
- Khuyagbaatar Batsuren · [مهمة SIGMORPHON 2022](https://aclanthology.org/2022.sigmorphon-1.11/)، [بيانات تدريب على مستوى الكلمة باللغة الإنجليزية](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.train.tsv)، [CC BY-SA 3.0](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license). تجمع المهمة عمل مساهمين من ويكيةشناري، UniMorph، MorphyNet وUniversal Dependencies. تُستخرج حدود المركبات من قبل Lingfern وتُختبر أعضاؤها ضد القاموس. تُستخدم أشكال مدمجة أخرى التي تعتمد على مكونات متكررة ودليل من القاموس. تُبنى هيكل الأشجار وتصنيف المرشحين كتعديلات لـ Lingfern.
- [Open English WordNet](https://github.com/globalwordnet/english-wordnet/releases/tag/2025-edition) وPrinceton WordNet. يستخرج Lingfern أقسام الكلام والصيغ التصريفية والعلاقات المعجمية للتحقق من الفهرس واستكماله. راجع [مصادر القاموس](../../../public/dictionary/oewn-2025/README.md) و[CC BY 4.0](../../../public/dictionary/oewn-2025/LICENSE.md) و[ترخيص Princeton WordNet](../../../public/dictionary/oewn-2025/WNDB_License.txt).

## إعادة إنتاج البناء {#reproduction}

أعد وضع الملفات الأربعة التالية العامة في دليل محلي خارج شجرة المصدر. تتحقق المُجمعة من مُلخصات SHA-256 قبل استخدامها.

- [eng.derivational.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/eng/eng.derivational.v1.tsv)
- [eng.inflectional.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/eng/eng.inflectional.v1.tsv)
- [eng.word.train.tsv](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.train.tsv)
- [english-wordnet-2025-json.zip](https://en-word.net/static/english-wordnet-2025-json.zip)

من جذر المشروع، شغّل `node scripts/morphology-lexicon.mjs /path/to/files --check` لمقارنة الفهرس المجمّع بايتًا ببايت. لإعادة توليد الفهرس، احذف الخيار `--check`. يستخدم البناء المعتاد والتطبيق الفهرس المحفوظ في المستودع، ويعملان دون تنزيل هذه الملفات.

## التقييم {#evaluation}

شغّل `node_modules/.bin/vitest run tests/morphology.test.ts tests/structure-tree.test.ts` لفحص بنية المكوّنات وعلاقات الإلحاق والتهجئة والفئات النحوية وعمل المحرّر. وشغّل `node scripts/morphology-benchmark.mjs --index` لفحص إعادة بناء التهجئة وروابط الإلحاق في المشتقّات والمركّبات والصيغ الشاذّة المرفقة. يشمل الفحص النتائج المؤلّفة من عقدة واحدة ولا يقيس الدقة اللغوية.

لفحص التجزئة على حدة، احفظ [وسوم اختبار SIGMORPHON للإنجليزية](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.test.gold.tsv) خارج مجلد الشيفرة المصدرية وشغّل `node scripts/morphology-benchmark.mjs /path/to/eng.word.test.gold.tsv`. لا تقرأ أداة بناء الفهرس هذا الملف. يقارن الفحص تسلسل تسميات أوراق الشجرة بالتسلسل المرجعي للكلمات التي تقتصر على أحرف ASCII اللاتينية الصغيرة. ويعرض عدد التطابقات مع المرشّح الأول وعدد التطابقات مع أيّ مرشّح كلًّا على حدة. تتداخل مصادر البيانات مع مصادر MorphyNet. لا تقيس هذه الوسوم صحّة ترتيب الإلحاق أو فئات الكلمات أو القراءات البديلة. قد تتألف الصيغة الشاذّة من مقطع سطحي واحد يختلف عن صيغتها المعجمية.
