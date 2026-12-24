---
title: "نموذج AJ-BERT لتحليل المكوّنات في الإنجليزية"
description: "تعرّف على شروط إعطاء الأولوية لهذا النموذج في المتصفح ومصدره وطريقة تحويله والتحقّق منه وحدود تشغيله على الجهاز."
---

يُشغل هذا النموذج على وحدة معالجة وحدة محلي (CPU Worker). عند الاختيار التلقائي، يحاول المحرر تطبيقه أولاً على شجرات التمثيل للغة الإنجليزية عند توفر AJ-BERT وUDPipe على الأجهزة المدعومة. اختيار مُحلل آخر يحافظ على الموارد المثبتة والرسوم البيانية القائمة. [اختيار المُحلل](../../../public/tree-parser/README.md#aj-bert)

## المصادر والتعديلات {#sources-and-changes}

- Kaiyu Yang & Jia Deng, [Strongly Incremental Constituency Parsing with Graph Neural Networks](https://github.com/princeton-vl/attach-juxtapose-parser). [PTB BERT · نقطة حفظ النموذج](https://huggingface.co/kaiyuy/attach-juxtapose-parser-ptb-bert/tree/2a1f6bcfcb2d30e420cf3bb274a5cb6fb87c1fa4) · BSD-2-Clause. [الشيفرة المصدرية](https://github.com/princeton-vl/attach-juxtapose-parser/blob/main/LICENSE) · الترخيص نفسه. احتفظ بـ [الحقوق الاحتكاكية، والشروط والأحكام](../../../public/resources/tree-aj-bert-v1/LICENSE-aj.txt) و[الملاحظات](../../../public/resources/tree-aj-bert-v1/NOTICE.txt) مع الحزمة.
- مُفرد [BERT-large-uncased vocabulary](https://huggingface.co/google-bert/bert-large-uncased) غير مُعدّل. تم تضمين النموذج السياطي في نقطة التدريب. راجع [Apache License 2.0](../../../public/resources/tree-aj-bert-v1/LICENSE-bert.txt).
- حوّل Lingfern طبقات السياق البالغ عددها 24 وجدول تضمين الكلمات إلى فهارس بعرض 3 بت، مع معامل تحجيم لكل صف. تستخدم مصفوفات المهام وتضمينات الموضع فهارس بعرض 4 بت. وتحتفظ قيم الانحياز وتطبيع الطبقات بصيغة الفاصلة العائمة. تُستبعد عملية التحويل المُستخدمة من المُجمّع وحالة التدريب. تستخدم التدريبات المُعتمدة فقط على الجمل المُولدة. تُبنى الطريقة الخاصة بالكمية على [GPTQ](https://arxiv.org/abs/2210.17323).
- تُستخدم إصدار المتصفح [توكينيزيشن للـTreebank](../../../public/tree-parser/hol-ccg-tokenizer-v1.js) وفقًا لـ NLTK، مع مُشفّر WordPiece محلي، ونظام WebAssembly SIMD، وقرارات تثبيت جزئي/إسقاط جزئي بأسلوب تجريبي، وتم تضمين تجربة تعميم الرسوم البيانية. وتستخدم [نموذج UDPipe والبيئة التشغيلية المثبتة بشكل منفصل](../../../public/resources/tree-parser-v1/README.md) لعرض تسميات الصفة (POS). يُعتبر [حزمة Charniak](../../../public/resources/tree-constituency-v1/README.md) اختياريًا للإرجاع. تُحافظ هذه الحزم على مصطلحاتها الخاصة.

## السلامة والقيود {#integrity-and-limitations}

مُدخل النسخة: SHA-256 هو `c5aa6b8959aeca912c67ef9ab9f7f689528ba9b54e7cdc3ba622af2abbf6b016`. مُدخل القاموس: SHA-256 هو `07eced375cec144d27c900241f3e339478dec958f92fddbc551f295c992038a3`. الملفات المُعبأة تُحتوي على 148,788,404 بايت بـ SHA-256 `82db1da90c167be22f40ee49bc0140639fa91a4eb702cf799f3012891c076f84`. يتحقق المُختبر التشغيلي من ملفات فردية. يعتمد مُحمّل مُُمَثّل على تسع أجزاء من مخزن مُثبت. يسمح بانسجام غير مقبول أو خطأ في المنصة أو الموارد باتخاذ تدبير مُعتمد محليًا. التركيب الناجح وحده لا يضمن وجود ذاكرة كافية للتنبؤ.

لا توجد بيانات من بنك شجرة بِين (Penn Treebank) أو جمل تقييم متوفرة مع هذا النموذج. تُطبَّق شروط مكتبة [LDC](https://www.ldc.upenn.edu/data-management/using/licensing) بشكل مستقل عن رخصة النسخة. لا يمكن لبطاقة النموذج أن تُثبت تاريخ اتفاقيات تدريب البيانات.
