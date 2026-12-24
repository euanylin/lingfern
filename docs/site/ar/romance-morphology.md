---
title: "صرف الإيطالية والإسبانية والبرتغالية"
description: "قارن مصادر بيانات الاشتقاق والتصريف في اللغات الثلاث، وطرق معالجة التغيّرات الإملائية والصيغ الشاذة والضمائر المتصلة."
---

تُوزع Lingfern القواميس المُعدة `content/morphology-{it,es,pt}.json` وعدد الرموز `content/morphology-profiles.json` وفقًا لـ [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/). يمكن الحصول على [الرخصة الكاملة](../../../public/ipa/CC-BY-SA-3.0.txt) بشكل مُختزن. أعد الاعتبار للمشاريع الأصلية، مساهميها، ومُساهمي ويكِتِوناري ووِكيبيديا، ومُساهمي Lingfern، وحدد التغييرات واحتفظ بشروط "الإذن المُماثل" للبيانات المُعدة.

## المصادر والتعديلات {#sources-and-changes}

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/). تُقدّم ملفات التصنيف والتحوّل الخاصة بالنسخة 1 لـ [الإيطالية](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/ita)، [الإسبانية](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/spa) و[البرتغالية](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/por) أزواج أصلية مُستمدة من ويكtionary، وفئات، ومتصلات، وأشكال مُتحوّلة. [رخصة المصدر](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license).
- [UniMorph](https://unimorph.github.io/) مساهمون. تملأ Lingfern الخلايا المفقودة في المُنَظَّمات للأفعال الخاصة بـ [الإيطالية](https://github.com/unimorph/ita/blob/fa2cc6ce173643e748bd8f4162709365bdc98805/README.md)، [الإسبانية](https://github.com/unimorph/spa/blob/b9655efb0e5ce0f99809badaa7f4e93017ab8430/README.md) و[البرتغالية](https://github.com/unimorph/por/blob/fc2778e08e2da476d9d2f27f15f218b1cbb25ad5/README.md). يُدرج كل إصدار مُرتبط تسمية المساهمين وشروط CC BY-SA 3.0.
- Khuyagbaatar Batsuren · [SIGMORPHON 2022](https://aclanthology.org/2022.sigmorphon-1.11/). تُقدّم تقسيمات تدريب الكلمات [الإيطالية](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/ita.word.train.tsv) و[الإسبانية](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/spa.word.train.tsv) دلائل كاملة للكلمة وحدود الكلمة، بما في ذلك مُقترحات مركبات إيطالية. [الترخيص والتقدير للمرجع الأصلي](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license). لا يستخدم البرتغالي تقسيم SIGMORPHON.
- البحث للجذور بأسلوب أولي مُشار يُعدّ تطويرًا لـ [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs) من قبل أفيناش بوهانابالي. يُرفق هذا التصميم بـ [مذكرة MIT](../../../public/licenses/english-morphology/Crosstem-MIT.txt).

تُقوم Lingfern بتوحيد Unicode، ورسم مجموعات السمات، وتصفية الفئات المتعارضة وثناء الأزواج، ودمج تغييرات الإملاء المختارة والأشكال غير المنتظمة، ثم تُجمع إعادة الكتابة القابلة للإعادة حسب المُصطلح. تُستمد أرقام ثلاثيات الأحرف المُقَسَّمة من هذه القواميس لترتيب التحقق المحلي. قد تحتاج التسجيلات المُستمدة أو المُتنافسة إلى تصحيح. ترتيب القراءة هو تفسير تقريبي.

تُشير القواعد التالية إلى قواعد فردية معلوماتية. لا تُرفق جداول أو تسجيلات إضافية.

- تُستخدم أشكال المُشارك في اللغة الإيطالية وفقًا وصف [Treccani](https://www.treccani.it/enciclopedia/participio_%28La-grammatica-italiana%29/). تُتبع أشكال المساعدات والأنماط المُدمجة وفقًا لـ [Zanichelli](https://staticmy.zanichelli.it/catalogo/assets/a03.9788808128300.pdf#page=24)، [Collins](https://www.collinsdictionary.com/it/coniugazione/italiano/avere) و[Treccani](https://www.treccani.it/enciclopedia/pronomi-personali_%28La-grammatica-italiana%29/).
- يتبع نبر الكلمات الإسبانية ذات الضمائر المتصلة [دليل الإملاء الصادر عن RAE](https://www.rae.es/diccionario-estudiante/docs/ortografia.pdf#page=16).
- تم مراجعة الأشكال غير المنتظمة للبرتغالية مقارنة مع [Infopédia لـ morrer](https://www.infopedia.pt/dicionarios/verbos-portugueses/morrer) و Priberam لـ [repor](https://dicionario.priberam.org/conjugar/reposto) و [eleger](https://www.dicionario.priberam.org/conjugar/eleger).
- الكتابة والمتصلات في اللغة البرتغالية تُبنى على مناقشات Ciberdúvidas حول [النهاية السابقة -ámos](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/a-norma-e-as-terminacoes--amos-e--amos/27730), [الإلحاق بالضمير](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/pronomes-pessoais/6149) و[الأشكال -lo و-no](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/a-origem-de--lo-e--no-pronome-pessoal--o/34400).

## إعادة إنتاج البناء {#reproduction}

استخدم الروابط المُرفقة وقيم SHA-256 في `scripts/morphology-romance-sources.json`. اضع المدخلات العشرين للبناء تحت أسماء ملفات المُخططات في دليل محلي واحد. أضف أجزاء التحويل للغة الإسبانية، وملف البرتغالية المُسمى `pt.inflectional.v1.tsv`، وملفات UniMorph بدون توسعة `ita`، `spa` و`por`. تُستبعد الملفات الأربعة الخاصة بالتطوير والاختبار من عملية التجميع.

من جذع المخزن مع Node 24, اجرِ الأوامر التالية. احذف `--check` من أمر المترجم لتجديد المؤشرات. تحقق من البيانات العامة والحالات المُختلطة المُصوّرة محليًا.

```sh
node scripts/morphology-romance.mjs /path/to/files --check
node scripts/morphology-romance-benchmark.mjs --check
node scripts/morphology-romance-benchmark.mjs --evaluation --check
node scripts/morphology-romance-benchmark.mjs --index
node scripts/morphology-romance-benchmark.mjs it /path/to/files/ita.word.test.gold.tsv
node scripts/morphology-romance-benchmark.mjs es /path/to/files/spa.word.test.gold.tsv
```

تُقيّم التحققات الاختيارية SIGMORPHON تسلسلات الأوراق بدقة لحروف الأبجدية الصغيرة المدعومة. توجد تداخلات بين بيانات المصدر وقواميس أخرى. لا يمكن لهذه المقارنات التحقق من ترتيب الوالدين أو فئة أو السمات النحوية.
