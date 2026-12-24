---
title: "اشتقاقات الإنجليزية باستخدام Hol-CCG"
description: "تعرّف على مرمّز RoBERTa ومصنّفات الفئات المستخدمة في اشتقاقات CCG، وطريقة التنفيذ في المتصفح وأصحاب المكوّنات."
---

نقطة حفظ النموذج لمحرّك المتصفح الاختياري · [Hol-CCG RoBERTa-base](https://huggingface.co/ryosuke-yamaki/hol-ccg-roberta-base/tree/5d8a7eaeafbc5b91562b2ce1249042627bbf09d4) · Ryosuke Yamaki, Tadahiro Taniguchi & Daichi Mochihashi · MIT. [الشيفرة المصدرية · MIT NOTICE](https://github.com/ryosuke-yamaki/hol-ccg/tree/0213ca85d2397c5a4fb2c03bc1b20cf1a6283d26) · [الترخيص](../../../public/licenses/hol-ccg/LICENSE).

تُصدر Lingfern المُفكّكات والمرشّحات الخاصة بالفواصل والتصنيفات إلى ONNX، وتستخدم تخزينًا بحُدود موقعة بـ 8 بت لكل قناة لمراتب المُفكّكات الكبيرة. يُطبّق المُدخل المُستخدم في المتصفح التماثل الدائري ونظام CKY باستخدام الإحصائيات المُستمدة من التصنيف والقواعد. يحتوي هذا الحزمة على عبارات من قاعدة CCGbank، ولا يحتوي على كود Boxer أو محرك القواعد C&C أو الموارد غير التجارية من C&C. جميع الفئات والمشتقات المُولدة هي اقتراحات للاختبار والنظر.

تُستخدم تقسيم الكلمات بناءً على مُفكّك Treebank من NLTK (الحقوق 2001–2026 مشروع NLTK، إدوارد لوبير، ميكول هيلمان وتم بيرسون). [رخصة Apache-2.0 لـ NLTK](../../../public/licenses/nltk-treebank/LICENSE.txt). تستخدم تقسيم الكلمات في RoBERTa بناءً على مُفكّك Hugging Face [Tokenizers.js 0.2.0](https://github.com/huggingface/tokenizers.js), [رخصة Apache-2.0](../../../public/licenses/tokenizers@0.2.0/LICENSE). استخدام تحليل التنبؤ باستخدام وحدة المعالجة (CPU) بـ WebAssembly يستخدم [ONNX Runtime Web 1.31.1](https://registry.npmjs.org/onnxruntime-web/1.31.1)، [رخصة MIT](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE) و [ملاحظات الجهات الخارجية](../../../public/licenses/onnxruntime-web@1.31.1/ThirdPartyNotices.txt).
