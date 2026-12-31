---
title: "موارد Stanza لتحليل التبعية في الإنجليزية"
description: "كيف يحدد Stanza الكلمة التي تتبعها كل كلمة وما شروط استخدام متجهات الكلمات."
---

يجرّب الاختيار التلقائي Stanza أولًا لأشجار التبعية الإنجليزية. يوفّر [UDPipe](../../../public/resources/tree-parser-v1/README.md) حدود الكلمات والصيغ المعجمية. يقيّم واسم EWT ومحلّل الرسوم البيانية الروابط المحتملة على الجهاز. ويطابق المحرر الشجرة ذات الجذر الواحد مع الجملة الأصلية.

- [Stanford NLP](https://huggingface.co/stanfordnlp/stanza-en/tree/03960e981a2e7e86151a898a8e675d2026cecc73/models) · [Stanza](https://huggingface.co/stanfordnlp/stanza-en) · [الإشعارات](../../../public/licenses/stanza/LICENSE) · [Apache-2.0](https://www.apache.org/licenses/LICENSE-2.0) · [ONNX Runtime Web](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE)

## متجهات الكلمات والاستخدام غير التجاري {#word-vectors-and-noncommercial-use}

يستخدم محلّلا Stanza متجهات CoNLL الإنجليزية. لكل صف من 100 بُعد قيم ذات إشارة من 8 بتات ومعامل قياس مستقل. يظل ترخيص [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) ساريًا على المتجهات المكيّفة. انسب العمل إلى أصحابه وبيّن التعديلات، واقصر الاستخدام على الأغراض غير التجارية وشارك الأعمال المشتقة بالشروط نفسها.

Filip Ginter, Jan Hajič, Juhani Luotolahti, Milan Straka & Daniel Zeman (2017). [CoNLL 2017 Shared Task – Automatically Annotated Raw Texts and Word Embeddings](https://hdl.handle.net/11234/1-1989). [LINDAT/CLARIN](https://lindat.mff.cuni.cz/repository/xmlui/handle/11234/1-1989) · [Stanza](https://stanfordnlp.github.io/stanza/word_vectors.html)
