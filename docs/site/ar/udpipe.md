---
title: "وسم أقسام الكلام وتحليل التبعية باستخدام UDPipe"
description: "حدّد إصدار نموذج UD للإنجليزية وبيانات تدريبه، وراجع طريقة التحقّق من الملف وترخيص النموذج وبيئة تشغيل WebAssembly."
---

`english.udpipe` هو النموذج المُعدّل لـ BNOSAC باللغة الإنجليزية باستخدام نموذج تحليل الجملة (UD) 2.1 `english-ud-2.1-20180111.udpipe` من [bnosac/udpipe.models.ud](https://github.com/bnosac/udpipe.models.ud/tree/1fe8235746b37af642c906c2fb6080cf65013306). يُستخدم في هذا النموذج ترخيص مخصص [CC BY-SA 4.0](../../../public/resources/tree-parser-v1/LICENSE-model.txt). SHA-256: `20432a6f87b1f258927207b8fbd2dc21ebff9722b381b7a36cef34c8c9a380dc`.

تم التدريب باستخدام تسميات [Universal Dependencies English](https://github.com/UniversalDependencies/UD_English-EWT) (CC BY-SA 4.0) ووُرْدات [fastText Wikipedia](https://fasttext.cc/docs/en/pretrained-vectors.html) (CC BY-SA 3.0). اقرأ [الوصفة الأصلية للتدريب](https://github.com/bnosac/udpipe.models.ud/blob/1fe8235746b37af642c906c2fb6080cf65013306/src/english/train.R).

الملف المُرفق بصيغة WebAssembly هو [UDPipe v1.3.1](https://github.com/ufal/udpipe/tree/v1.3.1), [MPL-2.0](../../../public/resources/tree-parser-v1/LICENSE-engine.txt). [الكود المصدر والبناء](../../../public/tree-parser/README.md).
