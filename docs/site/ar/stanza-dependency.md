---
title: "تحليل التبعية في الإنجليزية باستخدام Stanza"
description: "راجع مصادر نموذج التبعية النحوية للإنجليزية وبيانات تدريبه وتراخيصها."
---

يستخدم هذا الحزمة الاختيارية [نماذج English من Stanford NLP](https://huggingface.co/stanfordnlp/stanza-en/tree/03960e981a2e7e86151a898a8e675d2026cecc73/models) من موارد Stanza v1.15.0. تعلن [مكتبة النموذج](https://huggingface.co/stanfordnlp/stanza-en) عن Apache-2.0. [ملاحظة Stanza](../../../public/licenses/stanza/LICENSE) · [ترخيص Apache 2.0](https://www.apache.org/licenses/LICENSE-2.0) · [ONNX Runtime Web 1.31.1](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE)

تُحول Lingfern المُحلِّل المُعتمَد على علامة EWT بدون تَمثيل للرقم (no-character-LM) والمُحلِّل البياني إلى ONNX، وتُقَدِّم معلَّمات مختارة بأسلوب التَّقريب، وتُشارك جدولًا مُكوَّنًا بأسلوب السطر (row-quantized) لـ CoNLL 2017 للغة الإنجليزية بين الجلسات. يُقدِّم [مُجمَّع UDPipe](../../../public/resources/tree-parser-v1/README.md) الحدود والأسس الكلمة. يُسجل العامل المحلي تفاصيل الربط ويُختَرَّ شجرة الاعتماد ذات الجذر الواحد قبل أن يتحقق المحرر من صحتها بمقارنة مع الجملة الأصلية. لا يتطلب هذا تحليلًا عن بُعد.

## متجهات الكلمات والاستخدام غير التجاري {#word-vectors-and-noncommercial-use}

نشر Filip Ginter وJan Hajič وJuhani Luotolahti وMilan Straka وDaniel Zeman (2017)، [CoNLL 2017 Shared Task – Automatically Annotated Raw Texts and Word Embeddings](https://hdl.handle.net/11234/1-1989) على LINDAT/CLARIN. يحدّد [السجل الأصلي](https://lindat.mff.cuni.cz/repository/xmlui/handle/11234/1-1989) للمتجهات ترخيص [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/).

النطاق الإنجليزي يُستمد من موارد التدريب السابقة لـ [Stanza](https://stanfordnlp.github.io/stanza/word_vectors.html). تُخزن لغة Lingfern الكلمات والصفوف ذات الأبعاد 100 كمُعلومات مُتَّسقة، وتمثّلها متجهات من النوع المُوقَّع 8 بتقسيم مُخصص لكل صف. تُحتفظ التمثيلات المُعدَّة بحقوق الاستخدام بحسب شروط CC BY-NC-SA 4.0. تُحتفَظ الاعتبارات، وتُستخدم التعديلات، وتُستخدم فقط لأغراض غير تجارية، وتُشار إلى التحويلات بأسلوب مماثل. كما يستخدم حزمة الـStanza للإطار الانتقالي أيضًا المتجهات الإنجليزية من 2017.
