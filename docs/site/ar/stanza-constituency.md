---
title: "نماذج Stanza لأشجار المكوّنات الإنجليزية"
description: "راجع نموذج PTB3 ونماذج المحارف ومتجهات الكلمات، وطريقة التحويل إلى ONNX والحاجة إلى تثبيت UDPipe على نحو مستقل."
---

يستخدم محرّك المتصفح الاختياري نموذج Stanford NLP الإنجليزي PTB3-revised character-LM ونموذجي الحروف 1billion ومتجهات CoNLL17 المقصورة على 250,000 مدخل وفق الإعدادات. يذكر [مستودع نماذج Stanford](https://huggingface.co/stanfordnlp/stanza-en/tree/v1.13.0/models) ترخيص Apache-2.0. [ترخيص Stanza](../../../public/licenses/stanza/LICENSE).

يُحول مُدخل Lingfern العمليات العصبية إلى ONNX ويُحوّل الأوزان المختارة إلى تخزين بـ 8 بت مُوافقة. تُحتفظ المتصفح بقيود التحولات التنازليّة القائمة على تسلسل Stanza. يُقدّم مُكتبة UDPipe المُثبتة بشكل منفصل الكلمات وعلامات الحالة (POS) من معيار Penn Treebank. لا يُصدر المُحلّل روابط التحريك أو الأدلة. يُحقق المحرر توازن الكلمات ويُحافظ على شجرة القواعد الحالية عند وجود تحريك.

يُنفذ النموذج محليًا باستخدام إصدار WebAssembly للـCPU من [ONNX Runtime Web 1.31.1](https://registry.npmjs.org/onnxruntime-web/1.31.1). [رخصة MIT](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE) و[ملاحظات الجهات الخارجية](../../../public/licenses/onnxruntime-web@1.31.1/ThirdPartyNotices.txt).
