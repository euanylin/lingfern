---
title: "موارد Stanza لتحليل التبعية في الإنجليزية"
description: "تحقّق من مصادر أداة الوسم ومحلّل التبعية المدرّبين على EWT ومتجهات الكلمات المشتركة ودور UDPipe وتراخيص المكوّنات."
---

تستخدم هذه الحزمة الاختيارية [نماذج اللغة الإنجليزية من Stanford NLP](https://huggingface.co/stanfordnlp/stanza-en/tree/03960e981a2e7e86151a898a8e675d2026cecc73/models) المتاحة ضمن موارد Stanza v1.15.0. يحدّد [مستودع النماذج](https://huggingface.co/stanfordnlp/stanza-en) ترخيص Apache-2.0. راجع أيضًا [إشعار Stanza](../../../public/licenses/stanza/LICENSE) و[ترخيص Apache 2.0](https://www.apache.org/licenses/LICENSE-2.0) و[ONNX Runtime Web 1.31.1](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE).

يحوّل Lingfern نموذج الوسم ومحلّل التبعية القائم على الرسوم البيانية في EWT إلى صيغة ONNX ويكمّم بعض المعاملات. لا يستخدم أيّ منهما نموذجًا لغويًا على مستوى المحارف. ويتشاركان جدول متجهات الكلمات الإنجليزية من CoNLL 2017 بعد تكميم كل صف على حدة. تحدّد [حزمة UDPipe](../../../public/resources/tree-parser-v1/README.md)، التي تُثبّت بشكل منفصل، حدود الوحدات النصية وصيغها المعجمية. يقيّم Web Worker علاقات التبعية المحتملة محليًا في المتصفح ويختار شجرة ذات جذر واحد، ثم يقارنها المحرّر بالجملة الأصلية. لا حاجة إلى تنفيذ الاستدلال على خادم خارجي.

## متجهات الكلمات والاستخدام غير التجاري {#word-vectors-and-noncommercial-use}

Filip Ginter, Jan Hajič, Juhani Luotolahti, Milan Straka, Daniel Zeman (2017). [CoNLL 2017 Shared Task – Automatically Annotated Raw Texts and Word Embeddings](https://hdl.handle.net/11234/1-1989). LINDAT/CLARIN. ينصّ [السجل الأصلي](https://lindat.mff.cuni.cz/repository/xmlui/handle/11234/1-1989) على أن المتجهات متاحة بموجب ترخيص [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/).

تأتي متجهات الكلمات الإنجليزية من [موارد التدريب المسبق في Stanza](https://stanfordnlp.github.io/stanza/word_vectors.html). يحفظ Lingfern قائمة المفردات ضمن البيانات الوصفية ويمثّل كل متجه من 100 بُعد بأعداد صحيحة ذات إشارة من 8 بتات، مع عامل مقياس مستقل لكل صف. تظلّ المتجهات المعدّلة خاضعة لترخيص CC BY-NC-SA 4.0. يجب ذكر أصحاب العمل وتوضيح التعديلات وقصر الاستخدام على الأغراض غير التجارية ومشاركة النسخ المعدّلة بالشروط نفسها. وتستخدم حزمة Stanza الاختيارية لتحليل المكوّنات النحوية أيضًا متجهات الكلمات الإنجليزية من CoNLL 2017.
