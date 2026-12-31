---
title: "محلّل Charniak ونموذج WSJ الإنجليزي"
description: "متى تستخدم المحلّل الخفيف وكيف يتحقّق المحرّر من الشجرة قبل عرضها."
---

يعمل Charniak على الجهاز من دون UDPipe. ويستخدم المرحلة الأولى من BLLIP ونموذج WSJ الإنجليزي. لا تشمل الحزمة وحدة إعادة الترتيب أو نماذج أخرى.

يطابق المحرّر الكلمات مع النص الأصلي ويحوّل وسوم الأفعال المساعدة المعروفة إلى وسوم Penn Treebank. ويحدّد مواضع الحركة في شجرة النموذج عند توافر ما يدلّ عليها. إذا تعذّرت مطابقة الكلمات أو لم تصحّ بنية الشجرة أو تعذّر تحديد وسم فعل مساعد، يعود المحرّر إلى القواعد المدمجة.

- [BLLIP](https://github.com/BLLIP/bllip-parser/tree/0eb1ed848a7be0f222e23d451d786a6a0ac24e08) · [Kevin Kwok](https://github.com/antimatter15/charniak-emscripten/tree/786e47c7ffdffd67ddaaea43d698f535f39c245c) · [C++](../../../public/tree-parser/charniak-binding.cpp) · [Apache-2.0](../../../public/resources/tree-constituency-v1/LICENSE.txt) · [NOTICE](../../../public/resources/tree-constituency-v1/NOTICE.txt)
- [Emscripten](../../../public/resources/tree-constituency-v1/LICENSE-emscripten.txt) · [musl](../../../public/resources/tree-constituency-v1/LICENSE-musl.txt) · [libc++](../../../public/resources/tree-constituency-v1/LICENSE-libcxx.txt) · [libc++abi](../../../public/resources/tree-constituency-v1/LICENSE-libcxxabi.txt)

`model.bin` · SHA-256 `f4e5a31887832b735dde42c927f0c2163a3cb5f4bcbcacba715c7847e91b739e`
