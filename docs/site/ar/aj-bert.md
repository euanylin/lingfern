---
title: "نموذج AJ-BERT لتحليل المكوّنات في الإنجليزية"
description: "تعرّف على متطلبات AJ-BERT وما يحدث عند نقص الذاكرة في جهازك."
---

عند تثبيت AJ-BERT و[UDPipe](../../../public/resources/tree-parser-v1/README.md) على هاتف أو جهاز لوحي أو حاسوب متوافق، يجرّب الاختيار التلقائي AJ-BERT أولًا لأشجار المكوّنات الإنجليزية. يوفّر UDPipe وسوم أقسام الكلام المعروضة. ويمكن تثبيت [Charniak](../../../public/resources/tree-constituency-v1/README.md) بديلًا احتياطيًا. تبقى الشجرة الحالية عند تغيير المحلّل. [اختيار المحلّل](../../../public/tree-parser/README.md#aj-bert)

## النموذج والمصادر {#sources-and-changes}

يجري التحليل على معالج الجهاز باستخدام تجزئة Treebank وWordPiece وتعليمات WebAssembly SIMD وخوارزمية الإلحاق والمجاورة. تستخدم طبقات السياق الأربع والعشرون وتضمينات الكلمات فهارس من 3 بتات، وتستخدم مصفوفات المهام وتضمينات المواضع فهارس من 4 بتات. تبقى قيم الانحياز وتطبيع الطبقات بصيغة الفاصلة العائمة.

- Kaiyu Yang & Jia Deng · [Strongly Incremental Constituency Parsing with Graph Neural Networks](https://github.com/princeton-vl/attach-juxtapose-parser)
- [PTB BERT](https://huggingface.co/kaiyuy/attach-juxtapose-parser-ptb-bert/tree/2a1f6bcfcb2d30e420cf3bb274a5cb6fb87c1fa4) · [الشيفرة المصدرية](https://github.com/princeton-vl/attach-juxtapose-parser/blob/main/LICENSE) · [BSD-2-Clause](../../../public/resources/tree-aj-bert-v1/LICENSE-aj.txt) · [الإشعارات](../../../public/resources/tree-aj-bert-v1/NOTICE.txt)
- [BERT-large-uncased](https://huggingface.co/google-bert/bert-large-uncased) · [Apache-2.0](../../../public/resources/tree-aj-bert-v1/LICENSE-bert.txt) · [GPTQ](https://arxiv.org/abs/2210.17323) · [Treebank](../../../public/tree-parser/hol-ccg-tokenizer-v1.js)

## التحقق من الملفات والقيود {#integrity-and-limitations}

يتحقق المتصفح من ملفات المعاملات التسعة كل على حدة. تشغل الملفات 148,788,404 بايت على القرص، وقد يتطلب تشغيل النموذج ذاكرة أكبر. إذا تعذر التحقق أو التشغيل على الجهاز، يمكن للمحرر استخدام محلّل محلي آخر.

- نقطة التحقق الأصلية · SHA-256 `c5aa6b8959aeca912c67ef9ab9f7f689528ba9b54e7cdc3ba622af2abbf6b016`
- المفردات · SHA-256 `07eced375cec144d27c900241f3e339478dec958f92fddbc551f295c992038a3`
- معاملات الحزمة · SHA-256 `82db1da90c167be22f40ee49bc0140639fa91a4eb702cf799f3012891c076f84`

أبقِ إشعار حقوق النشر والشروط وإخلاء المسؤولية مع الحزمة. لا تحتوي الحزمة على بيانات Penn Treebank أو جمل التقييم. تسري على مدوّنات [LDC](https://www.ldc.upenn.edu/data-management/using/licensing) شروط مستقلة.
