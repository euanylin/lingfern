---
title: "إعادة بناء حزم المحلّلات النحوية العصبية"
description: "قارن متطلّبات Stanza وHol-CCG وحدّد ملفات الإدخال اللازمة وتحقّق من إمكانية إعادة إنتاج الحزم المخصّصة للمتصفح."
---

يختار [المحرّر](../../../docs/structure-tree.md#选择英语离线分析器) محلّلًا إنجليزيًا مثبّتًا حسب نوع الشجرة. تؤدّي حزمتا Stanza مهمتين مختلفتين وتتطلبان كلتاهما حزمة UDPipe مثل AJ-BERT. يستخدم Hol-CCG أداة التقطيع الخاصة به. تُوزَّع [قواميس الصرف المحلية](../../../docs/tree-analyzers.md) بمعزل عن النماذج النحوية.

على الأجهزة المدعومة، تُفضّل عملية الاختيار التلقائي نموذج [AJ-BERT parser](../../../scripts/tree-neural/aj-bert/README.md) مُثبت بالكامل لبناء شجرة التراكيب للغة الإنجليزية. يستخدم نموذج الطبقات 24 وحدات WebAssembly مباشرة، وتسعة شرائح مدمجة، بالإضافة إلى تثبيت منفصل لـ UDPipe. تغطي الخطوات التالية باستخدام ONNX النماذج الأخرى.

## المدخلات اللازمة لإعادة إنتاج البناء بدقة {#inputs-for-an-exact-rebuild}

- يستخدم Hol-CCG النسخة رقم [0213ca8](https://github.com/ryosuke-yamaki/hol-ccg/tree/0213ca85d2397c5a4fb2c03bc1b20cf1a6283d26) من المصدر، بالإضافة إلى نقطة التوقف الخاصة بـ [RoBERTa-base](https://huggingface.co/ryosuke-yamaki/hol-ccg-roberta-base/tree/5d8a7eaeafbc5b91562b2ce1249042627bbf09d4)، والتي تُستخدم في النموذج الأصلي. كما يتم استخدام قواعد نظام البناء الخاص بالمصدر في النموذج الجديد.
- تستخدم قاعدة الناخبين هذه الملفات الإنجليزية المرفقة في الموقع ([pinned English model files](https://huggingface.co/stanfordnlp/stanza-en/tree/v1.13.0/models)). الدليل المُستخدم للإحالة هو دليل النموذج المحلي `en` يحتوي على `constituency/ptb3-revised_charlm.pt`، `pretrain/conll17.pt`، وكلا `forward_charlm/1billion.pt` و`backward_charlm/1billion.pt`.
- يستخدم نموذج الاعتماد على الفراغات [نسخة من النموذج الإنجليزي المنفصلة](https://huggingface.co/stanfordnlp/stanza-en/tree/03960e981a2e7e86151a898a8e675d2026cecc73/models). قم بتخزين الملفات `pos/ewt_nocharlm.pt`، `depparse/ewt_nocharlm.pt`، و`pretrain/conll17.pt` في دليل منفصل باسم `en`. يتحقق [المُصدر](../../../scripts/tree-neural/export_dependency.py) من SHA-256 لجميع الملفات الثلاثة قبل تحميلها.
- أضف اعتمادات Python لـ Stanza و Hol-CCG في بيئة عمل محلية منفصلة. استخدم فقط التحقق من نقاط التثبيت المُحددة عند تحميل ملفات النماذج المُعتمدة.
- أعد تقييم [ألفة مصطلحات CoNLL 2017](../../../public/resources/tree-dependency-v1/README.md#word-vectors-and-noncommercial-use) بشكل مستقل عن إعلان مكتبة Apache-2.0 في مخزن النماذج. تستخدم كلا مجموعات Stanza هذه التمثيلات. تحقق من استخدامها وطريقة توزيعها وفقًا لـ [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) قبل أي إصدار.
- يستخدم المتصفح الإصدار المُثبت من ONNX Runtime Web للجهاز CPU باستخدام WASM، ومرسلات Hugging Face. تم تضمين الموديلات `dist/ort.wasm.bundle.min.mjs` و`dist/tokenizers.min.mjs`، مع إزالة مراجع ملفات المصدر. استخدم ملف `dist/ort-wasm-simd-threaded.wasm` الأصلي من إصدار npm نفسه لـ ONNX Runtime. أثناء التحزيم يشغّل Node البرنامج `scripts/portable-wasm.mjs` للتحقق من بصمة الملف واستبدال مسارات البناء في رسائل التشخيص بمسارات نسبية بالطول نفسه. يظل الكود التنفيذي وأوزان النموذج دون تغيير.

## التجهيز والتحقق {#stage-and-verify}

أنشئ بيئة برمجة بيثون منفصلة بكل منها قيود محددة.

```sh
# Hol-CCG
python -m pip install 'torch==2.13.0' 'transformers==5.14.1' 'onnx==1.23.2' 'numpy==2.5.5'
# Stanza constituency
python -m pip install 'stanza==1.15.1' 'torch==2.15.0' 'onnx==1.23.2' 'numpy==2.5.5'
# Stanza dependency (Python 3.13)
python -m pip install 'stanza==1.15.1' 'torch==2.15.0' 'onnx==1.23.0' 'numpy==2.5.5'
```

استخدم ملفات WASM وBundle وTokenizer المُرفقة من مجموعات المتصفح المُحددة.

```sh
npm pack onnxruntime-web@1.31.1 @huggingface/tokenizers@0.2.0
```

أعد تشغيل كل مُصدر في بيئة بيئة برمجة بيثون منفصلة. من جذع المخزن، اجعل الأمثلة تشير إلى مدخلات محلية مُعتمدة ومرتبطة بمسارات تصدير وتجهيز جديدة خارج التطبيق. `$ort_wasm` هو الملف الأصلي لـ ONNX Runtime WASM. بالنسبة لـ Hol-CCG، يجب أن يحتوي `$checkpoint` أيضًا على ملفات التوكيتر.

```sh
python scripts/tree-neural/export_hol_ccg.py "$checkpoint" "$exported"
python scripts/tree-neural/package_models.py hol-ccg "$exported" "$ort_wasm" "$staged" --checkpoint "$checkpoint"

python scripts/tree-neural/export_stanza.py "$stanza_en" "$stanza_exported"
python scripts/tree-neural/package_models.py stanza "$stanza_exported" "$ort_wasm" "$stanza_staged"

python scripts/tree-neural/export_dependency.py "$dependency_en" "$dependency_exported"
python scripts/tree-neural/package_models.py dependency "$dependency_exported" "$ort_wasm" "$dependency_staged"
```

يعتمد مُشغل الارتباط باللغة الإنجليزية على مخرجات UDPipe الأصلية لحدود الكلمات، ونُسخ الـ Lemmas، والخيارات الافتراضية. يُشارك جدول مُقَدَّم بأسلوب السطر (row-quantized vector table) بين الجلستين المبنيتين على ONNX. يتوسع المُشغل فقط في صفوف هذه الجملة، ويُحول أرقام XPOS الخاصة بمرشح التسميات إلى مصطلحات مُجمعة في مُفسر الجملة، ويُشفّر شجرة تَمثيل عُظمى ذات جذر واحد. راجع [مذكرة التحذير](../../../public/resources/tree-dependency-v1/README.md) و[التحقق من المُشفّر](../../../tests/tree-dependency-decoder.test.mjs). احتفظ بالرسم، والبيانات المُرفقة، ووحدات المتجهات، ونظام التشغيل معًا. لإعادة التثبيت محليًا، احذف فقط حزمة الاعتماد على Stanza في المحتوى المُضمن. تستمر الحزمة المستقلة UDPipe في العمل.

عند دمج حزمة مُعتمدة، احتفظ بملف الاتساق (README) والروابط (Licenses) الخاصة بها. أعد ملف المُلخص (manifest) والدفتر (catalogue) للتشغيل باستخدام `npm run offline:manifest` و`npm run resources:catalogue`، ثم أعد تشغيل تحقق الجملة الخام وتحقق المحرر المُعتمد. يستخدم Stanza وHol-CCG تحميلات مكتبات مُعتمدة بشكل منفصل. انظر إلى [باقات الموارد](../../../community-content.md#reference-resources) و[العوامل التسعة](../../../tests/tree-nine-form-audit.test.ts).
