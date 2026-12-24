---
title: "تحليل الجذور واللواصق والتصريف في الإنجليزية"
description: "تتبّع بحث المحلّل في عائلات الكلمات واستفادته من أقسام الكلام والتغيّرات الإملائية لترتيب التحليلات المحتملة."
---

المُحلّل [الفرنسية](../../../public/licenses/french-morphology/README.md)، [الإيطالي، الإسباني والبرتغالي](../../../public/licenses/romance-morphology/README.md) و[الألماني، الروسي، البولندي، الهنغاري والفنلندي](../../../public/licenses/paradigm-morphology/README.md) يستخدمون نفس تسلسل الرسم البياني. يُوثّق كل مُذكّر مرتبط البيانات ومرشحات البيانات وروابط الترخيص وخطوات إعادة التكوين.

## الخوارزمية {#algorithm}

تُعدّ Lingfern تعديلًا على [مُسار Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs) من قبل Avinash Bhojanapalli. تُرفق [مذكرة MIT الأصلية](../../../public/licenses/english-morphology/Crosstem-MIT.txt) مع التنفيذ. تُحافظ Lingfern على بحث عرضي على روابط الوالدين، وتستخدم حجم عائلة اللغة الإنجليزية كمؤشر ترتيب. تُتابع تاريخ الفئات والوصلات لكل مسار، وتسمح لمسارات متناكسة أن تصل إلى نفس القاعدة، وتحسّن المكونات الوسيطة، والتركيبات، ونُسخ التصريف باستخدام TypeScript. يعمل المتصفح دون الحاجة إلى خدمة مكتوبة باللغة Python أو Rust.

## البيانات {#data}

مؤشر المورفولوجيا الإنجليزي المُعد في `content/morphology-en.json` مُوزع بحسب [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/). يمكن الحصول على [الترخيص الكامل](../../../public/ipa/CC-BY-SA-3.0.txt) بشكل مُختزن. تُحتفظ المواد الأصلية بشروطها الخاصة.

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia (2021), [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/). يستخدم Lingfern [المجموعة الإنجليزية](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/eng) من MorphyNet ومساهمي Wiktionary بترخيص [CC BY-SA 3.0](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license). يرشّح Lingfern التغيّرات الإملائية ويراجع انتقالات الفئات ويجمع الأصول المقبولة بحسب اللواصق ويحتفظ باستثناءات التصريف.
- Khuyagbaatar Batsuren · [مهمة SIGMORPHON 2022](https://aclanthology.org/2022.sigmorphon-1.11/)، [بيانات تدريب على مستوى الكلمة باللغة الإنجليزية](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.train.tsv)، [CC BY-SA 3.0](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license). تجمع المهمة عمل مساهمين من ويكيةشناري، UniMorph، MorphyNet وUniversal Dependencies. تُستخرج حدود المركبات من قبل Lingfern وتُختبر أعضاؤها ضد القاموس. تُستخدم أشكال مدمجة أخرى التي تعتمد على مكونات متكررة ودليل من القاموس. تُبنى هيكل الأشجار وتصنيف المرشحين كتعديلات لـ Lingfern.
- [فتح مكتبة الكلمات الإنجليزية WordNet 2025](https://github.com/globalwordnet/english-wordnet/releases/tag/2025-edition) وWordNet من برينستون. تُستخرج من قبل Lingfern فئات الكلمات، ونُسخها، وعلاقتها اللفظية لتأكيد وتعزيز الملف. انظر [إذن المكتبة](../../../public/dictionary/oewn-2025/README.md)، [CC BY 4.0](../../../public/dictionary/oewn-2025/LICENSE.md) و[ترخيص WordNet من برينستون](../../../public/dictionary/oewn-2025/WNDB_License.txt).

## إعادة إنتاج البناء {#reproduction}

أعد وضع الملفات الأربعة التالية العامة في دليل محلي خارج شجرة المصدر. تتحقق المُجمعة من مُلخصات SHA-256 قبل استخدامها.

- [eng.derivational.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/eng/eng.derivational.v1.tsv)
- [eng.inflectional.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/eng/eng.inflectional.v1.tsv)
- [eng.word.train.tsv](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.train.tsv)
- [english-wordnet-2025-json.zip](https://en-word.net/static/english-wordnet-2025-json.zip)

من جذع المشروع، ابدأ بتشغيل `node scripts/morphology-lexicon.mjs /path/to/files --check` لمقارنة ملف الملف المُجمّع ببُنية ببُنية. تجاهل `--check` لاستعادة الملف. يستخدم البناء العادي والتطبيق الملف المُثبت. يعمل كلاهما دون الحاجة إلى هذه التحميلات.

## التقييم {#evaluation}

أعد `node_modules/.bin/vitest run tests/morphology.test.ts tests/structure-tree.test.ts` لفحص البنية المكونة، وربط التثبيت، وكتابة الكلمات، وتصنيفها وفحص المحرر. أعد `node scripts/morphology-benchmark.mjs --index` لفحص إعادة تكوين الكتابة وروابط الربط بين التمثيلات المدمجة والتركيبات المركبة والأشكال غير المنتظمة. يشمل النتائج المرتبطة بعقد وحيد ولا يقيّم دقة اللغة.

لإجراء تحقق منفصل للتقسيم، احفظ [أيقونات اختبار لغة إنجليزية من SIGMORPHON](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.test.gold.tsv) خارج شجرة المصدر وقم بتشغيل `node scripts/morphology-benchmark.mjs /path/to/eng.word.test.gold.tsv`. لا يقرؤه مترجم الكود. يتحقق التحقق من تسلسلات دقيق للعلامات النهائية للكلمات بالحروف الصغيرة من النظام ASCII. تُقدّم النتائج على حسب المطابقة بحسب المرشح الأول أو بحسب أي مرشح. تُظهر المصادر تداخلًا مع MorphyNet. لا تقيّم العلامات ترتيب الربط أو فئات الكلمات أو التفسيرات البديلة. بوجه خاص، يمكن أن تمتلك صيغة غير منتظمة قسمًا سطحيًا واحدًا ومرجعًا تحتيًا مختلفًا.
