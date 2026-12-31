---
title: "بناء AJ-BERT والتحقّق من الاستدلال دون اتصال"
description: "أعد إنشاء ملفات النموذج المضغوطة وقارن النتائج العددية ثم اختبر تحليل المكوّنات لجمل إنجليزية على جهاز متوافق دون إنترنت."
---

على الأجهزة المتوافقة، يستخدم [الاختيار التلقائي](../../../public/tree-parser/README.md#aj-bert) نموذج AJ-BERT عندما يكون كلٌّ من النموذج وUDPipe جاهزًا. لإجراء مقارنة معزولة، حدّد المحلّل صراحةً في المحرّر وتحقّق من المحرّك النشط في الشجرة الناتجة.

تشكّل نواتا WebAssembly المخصّصتان والأجزاء التسعة للمعاملات والمفردات ووصف الموترات نموذجًا واحدًا. احتفظ معه بـ[إشعار النموذج وملفات التراخيص](../../../public/resources/tree-aj-bert-v1/README.md). لوسوم أقسام الكلام تحتاج فقط إلى [حزمة UDPipe](../../../public/resources/tree-parser-v1/README.md) المستقلة. ويتيح [Charniak](../../../public/resources/tree-constituency-v1/README.md) بديلًا اختياريًا. لا يستخدم مسار AJ مكتبة Stanza أو متجهات خارجية أو خدمة سيرفر.

## إعادة إنتاج الحزمة {#reproduce-the-pack}

استخدم ملفات محلية موثوقة محفوظة خارج مجلدات النشر والتوزيع. اضبط `inputs` على مسار المجلد الذي يحتوي على الملفين التاليين. لا تنزّل أوامر البناء أو الاختبار أي نقطة تحقق من الشبكة.

| ملف | المصدر | SHA-256 |
| --- | --- | --- |
| `ptb_bert_graph.pth` | [نقطة التحقق للكاتب عند 2a1f6bc](https://huggingface.co/kaiyuy/attach-juxtapose-parser-ptb-bert/tree/2a1f6bcfcb2d30e420cf3bb274a5cb6fb87c1fa4) | `c5aa6b8959aeca912c67ef9ab9f7f689528ba9b54e7cdc3ba622af2abbf6b016` |
| `vocab.txt` | [BERT large uncased](https://huggingface.co/google-bert/bert-large-uncased) | `07eced375cec144d27c900241f3e339478dec958f92fddbc551f295c992038a3` |

استخدم [إعدادات الأدوات المرجعية](../../../scripts/tree-neural/aj-bert/toolchain.json) واعتماديات JavaScript المثبّتة في المشروع. يتحقّق المصدّر من بصمات ملفات الإدخال ثم يحمّل الأوزان على المعالج في وضع الأوزان فقط في PyTorch، ويحتفظ بمعاملات الاستدلال والتسميات فقط.

نفّذ الأوامر من جذر المستودع وعيّن مجلدًا خاصًا جديدًا للمتغيّر `stage`. تأكّد من أن `python` و`clang` و`zig` تشير إلى الأدوات المحدّدة. يمكنك أيضًا تمرير مسارات المترجمات باستخدام `--cc` و`--zig`.

```sh
set -eu
tools=scripts/tree-neural/aj-bert
pack=public/resources/tree-aj-bert-v1
export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 PYTHONDONTWRITEBYTECODE=1
for run in 1 2; do
  python "$tools/export.py" "$inputs" "$stage/model$run" --work "$stage/build$run"
done
for first in "$stage/model1/"*; do
  file=$(basename "$first")
  cmp "$first" "$stage/model2/$file"
  cmp "$first" "$pack/$file"
done
node "$tools/verify.mjs" "$stage/model1"
```

تولّد عملية البناء 320 جملة اصطناعية للمعايرة ببذرة عشوائية قيمتها 1220، في دفعات من 16 جملة. تحتفظ بالطبقات من 0 إلى 23 وتستخدم العزوم الثانية وترتيب التنشيطات تنازليًا وتخميدًا بنسبة 1.5% وكتلًا من 128 عمودًا وثلاث جولات لتحسين معامل القياس لكل صف. تُمثَّل التضمينات والمصفوفات الستّ الرئيسية في كل طبقة من BERT برموز طولها 3 بتات. وتستخدم جداول المواضع وإسقاطات المهام وطبقات الرسم البياني رموزًا بطول 4 بتات. تظل معاملات القياس والانحيازات وقيم التطبيع بأعداد الفاصلة العائمة. يحافظ البحث عن معاملات القياس في الشيفرة الأصلية على ترتيب الاختزال الأصلي في وضع fast-math. في المتصفح، يُعطَّل دمج العمليات الحسابية ووضع fast-math عند حساب الانتباه.

بعد جمع أجزاء المعاملات، يجب أن يكون الحجم 148,788,404 بايت وبصمة SHA-256 هي `82db1da90c167be22f40ee49bc0140639fa91a4eb702cf799f3012891c076f84`. أعد التقييم عند اختلاف المُصرّف أو النتائج العددية. لا تستبدل الملفات المنشورة. يحدّد [Worker](../../../public/tree-parser/aj-bert-v1.js) و[مفكّك الترميز](../../../public/tree-parser/aj-bert-model-v1.js) وملف البيان معًا بنية النموذج والنوى والمفردات ومدخلات وسوم أقسام الكلام. خصّص لكل تنسيق جديد نصوصًا برمجية وقواعد لترويسات الاستجابة ومسارات موارد متوافقة معه ومستقلة عن التنسيق السابق.

## الفحوص العددية واختبارات القبول دون اتصال {#numerical-checks-and-offline-acceptance}

يشغّل الأمر الأخير في المقطع السابق `verify.mjs` للتحقّق من حسابات النوى وفكّ البتات وآلية الانتباه. ثم يقارن ناتج إعادة استخدام الرسم البياني بناتج إعادة حسابه كاملًا ويختبر مسارَي SIMD على نصوص اصطناعية. لفحص النوى فقط، مرّر `--kernels` وسيطًا ثانيًا بعد مسار مجلد الحزمة. للمقارنة الاختيارية مع أوزان الفاصلة العائمة، ضع في `$stage/speed.json` مصفوفة JSON خاصة تضمّ سجلات تحتوي على `id` و`text`. احتفظ بالمدخلات والنتائج الوسيطة لكل جملة في المجلد المؤقت الخاص.

```sh
node --input-type=module - "$stage" <<'JS'
import { readFileSync, writeFileSync } from 'node:fs'
import { treebankTokens } from './public/tree-parser/hol-ccg-tokenizer-v1.js'
const dir = process.argv[2]
const data = JSON.parse(readFileSync(dir + '/speed.json', 'utf8'))
const tokens = data.map(({id, text, source}) => ({ id, leaves: treebankTokens(text ?? source) }))
writeFileSync(dir + '/leaves.json', JSON.stringify(tokens), { flag: 'wx' })
JS
python "$tools/reference.py" "$inputs" "$stage/leaves.json" "$stage/float.jsonl"
node "$tools/verify.mjs" "$pack" "$stage/leaves.json" "$stage/float.jsonl"
npm run build
npm run check:dist
for mode in aj standard light solo; do
  node "$tools/benchmark.mjs" "$mode" "$stage/speed.json"
done
```

يتحقّق `verify.mjs` من تطابق معرّفات WordPiece ومواضع نهايات الكلمات. تمثّل قيمة `matchingFloatActions` عدد الأمثلة التي تطابق فيها تسلسل إجراءات بناء الشجرة بالكامل بين أوزان الفاصلة العائمة والأوزان المكمَّمة. يجب أن تنتج الأوزان المكمَّمة الشجرة نفسها عند إعادة حساب الرسم البياني كاملًا وعند إعادة استخدامه وعند التشغيل في وضع SIMD الصارم.

لفحص الأمثلة الـ754، مرّر إلى `benchmark.mjs` مصفوفة مرتّبة تحتوي سجلاتها على `id` و`text` (أو `source`). لحساب الدقة بمقياس F1، أضف إلى كل سجلّ شجرة `gold` بصيغة Penn المتداخلة التي تعتمدها [أداة التقييم](../../../scripts/tree-constituency-evaluation.mjs). يشغّل البرنامج خادمًا محليًا على عنوان الاسترجاع، ويثبّت الحزم الفعلية، ويغلق صفحة التثبيت ثم يشغّل المحلّل وعامل المحرّر المبني في صفحة Chrome دون اتصال. يطبع النتائج المجمّعة والبصمات فقط. اضبط `AJ_BENCH_PYTHON` على مسار مفسّر Python المثبّت معه psutil لأخذ عيّنات من أعلى استهلاك للذاكرة المقيمة (RSS) لعملية عرض واحدة كل 25 مللي ثانية.

لقياس الزمن، استخدم عيّنة مستقلة من مجموعة الأمثلة الكاملة البالغ عددها 754 مثالًا.

```sh
node --input-type=module - "$stage" <<'JS'
import { readFileSync, writeFileSync } from 'node:fs'
const dir = process.argv[2]
const data = JSON.parse(readFileSync(dir + '/speed.json', 'utf8'))
if (!Array.isArray(data) || data.length !== 754) throw Error('Expected 754 cases')
const sample = [...data.slice(0, 124), data[429], data[451]]
writeFileSync(dir + '/timing.json', JSON.stringify(sample), { flag: 'wx' })
JS
for mode in aj standard light  standard light aj  light aj standard; do
  node "$tools/benchmark.mjs" "$mode" "$stage/timing.json"
done
```

حافظ على ترتيب الجمل نفسه في كل مقارنة. رقّم الأمثلة الـ754 بدءًا من 1 واختر الأمثلة من 1 إلى 124 ثم المثالين 430 و452. يشمل زمن الطلب الأول قراءة النموذج من الذاكرة المؤقتة. احسب الوسيط والمئين الخامس والتسعين (P95) بطريقة أقرب رتبة للطلبات الـ125 المتبقية. بدّل ترتيب أوضاع AJ والقياسي والخفيف كما في الحلقة أعلاه. شغّل كل وضع ثلاث مرات في عملية متصفح جديدة كل مرة. أبلغ عن الوسيط وأسوأ تشغيل كلٌّ على حدة. تغطّي [اختبارات المتصفح](../../../tests/browser/tree-aj-bert.spec.ts) التثبيت والتحرير في صفحة كاملة والإلغاء.

## التعبئة والتراجع {#packaging-and-rollback}

احتفظ بالملفات الأربعة الخاصة بنسب العمل إلى أصحابه مع الملفات الـ13 الناتجة في مجلد الحزمة. سجّل أي حزمة بديلة في [الموارد المتاحة دون اتصال](../../../scripts/offline-resources.mjs) واستبعدها من [إنشاء ملفات ZIP](../../../scripts/resource-packs.mjs)، ثم شغّل `npm run offline:manifest` و`npm run resources:catalogue` و`npm run offline:check` و`npm run packs:check` و`npm run resources:check`. قبل التوزيع، راجع [نسب المكوّنات إلى أصحابها](../../../content/about-credits.json) وسياسة أمان المحتوى (CSP) و[دليل النشر](../../../docs/release-runbook.md). لا تشمل الحزمة نقطة التحقق الأصلية أو حالة المُحسّن أو نصوص Penn Treebank أو مواد التقييم.

لإيقاف استخدام AJ-BERT محليًا، اختر محلّلًا آخر مثبّتًا لشجرة المكوّنات أو استخدم القواعد المدمجة. يعمل ذلك دون اتصال ويحافظ على الأشجار المعدّلة والتبعيات المثبّتة. ارجع إلى الاختيار التلقائي لاستعادة الترتيب المعتاد. عند التراجع عن إصدار منشور، أوقف إتاحة الإصدار المتأثر واترك الإصدارات المتوافقة المخزّنة مؤقتًا سليمة، واستعد آخر مجموعة جرى التحقّق منها من النصوص البرمجية وفهرس الموارد معًا. إذا غابت الحزمة أو لم تكن متوافقة، يُستخدم التحليل المحلي دون محاولة إصلاح عبر الشبكة.
