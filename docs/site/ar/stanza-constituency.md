---
title: "نماذج Stanza لأشجار المكوّنات الإنجليزية"
description: "كيف يجمع Stanza الكلمات في عبارات وأي نموذج يوفّر وسوم أقسام الكلام."
---

ثبّت [UDPipe](../../../public/resources/tree-parser-v1/README.md) أيضًا لتحديد حدود الكلمات وتوفير وسوم Penn Treebank لأقسام الكلام. يجمع Stanza الكلمات في عبارات من دون إضافة روابط للحركة أو آثار لها. يطابق المحرّر الكلمات مع الجملة الأصلية ويحدّد مواضع الحركة في شجرة النموذج عند توافر ما يدلّ عليها. إذا أخفق التحليل في اجتياز الفحص، يجرّب المحرّر Charniak إن كان مثبّتًا، ثم يلجأ إلى القواعد المدمجة عند الحاجة.

يستخدم معالج الجهاز نقطة التحقق PTB3-revised ونموذجي المحارف 1billion و250,000 مدخل من متجهات CoNLL الإنجليزية. تُمثّل بعض أوزان ONNX بأعداد صحيحة ذات إشارة من 8 بتات، ويتقيّد التحليل بانتقالات Stanza ذات الترتيب الوسطي.

- [Stanford NLP](https://huggingface.co/stanfordnlp/stanza-en/tree/v1.13.0/models) · [Apache-2.0](../../../public/licenses/stanza/LICENSE)
- [متجهات كلمات CoNLL](../../../public/resources/tree-dependency-v1/README.md#word-vectors-and-noncommercial-use) · CC BY-NC-SA 4.0
- [ONNX Runtime Web](https://registry.npmjs.org/onnxruntime-web/1.31.1) · [MIT](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE) · [الإشعارات](../../../public/licenses/onnxruntime-web@1.31.1/ThirdPartyNotices.txt)
