---
title: "مقارنة محلّلات النحو الإنجليزي على الجهاز"
description: "قارن الأدوات المتاحة لتحليل المكوّنات والتبعية واشتقاقات CCG، واعرف الملفات التي يحتاجها كل محلّل وترتيب الاختيار التلقائي."
---

يمكن لمحرر الاعتماد باللغة الإنجليزية استخدام UDPipe بشكل منفصل أو مع [حزمة اعتماد Stanza](../../../public/resources/tree-dependency-v1/README.md). كما يستخدم [حزمة الاعتماد في Stanza](../../../public/resources/tree-stanza-v1/README.md) ومحرر AJ-BERT. ابقَ حزمة UDPipe المشتركة مثبتة عند التبديل بينهما. تبقى القواعد المدمجة متاحة دون الحاجة إلى تحميل النماذج.

## AJ-BERT {#aj-bert}

على الأجهزة المدعومة، يُعطى الأولوية للتركيب الكامل لـ AJ-BERT أولًا عند اختياره تلقائيًا للأشجار الانتقائية باللغة الإنجليزية. لاستخدام مُحلل آخر، اختره في المحرر. تغيير هذا الإعداد يُحافظ على الشجرة الموجودة. أشارت التعليمات السابقة للتركيب في [سجل الحزمة الأصلي](../../../public/resources/tree-aj-bert-v1/README.md) إلى اختيار القيمة يدويًا عند إعداد الحزمة.

يكيّف المحلّل [نموذج attach-juxtapose من Kaiyu Yang وJia Deng](https://github.com/princeton-vl/attach-juxtapose-parser) و[مرمّز BERT من Google](https://huggingface.co/google-bert/bert-large-uncased) للاستدلال محليًا على المعالج. [ملاحظات التحويل](../../../public/resources/tree-aj-bert-v1/NOTICE.txt) · [ترخيص المحلّل](../../../public/resources/tree-aj-bert-v1/LICENSE-aj.txt) · [ترخيص BERT](../../../public/resources/tree-aj-bert-v1/LICENSE-bert.txt)

## تخطيط الشجرة وتحريرها {#tree-layout-and-editing}

يُستخدم محرر الأشجار وفقًا لـ [Hierplane](https://github.com/allenai/hierplane) (Apache-2.0) لترتيب العقد الإخراجية وتعديل والرقم. يُعد التصميم حسب [مُصدِّر JavaScript](https://github.com/stetrevor/non-layered-tidy-tree-layout) لخوارزمية A.J. van der Ploeg المُفتوحة المصدر [الخوارزمية باللغة Java](https://github.com/cwi-swat/non-layered-tidy-trees/blob/e84be1bb8cc825fbe16ff000443cb8cf25ce8dd8/treelayout/algorithm/Paper.java#L3-L8). [رخصة المُصدِّر](../../../public/licenses/non-layered-tidy-tree-layout@2.0.2/LICENSE)

## بناء UDPipe {#building-udpipe}

UDPipe 1.3.1 وسُلّم الربط (bridge) مُوزع بحسب [رخصة موزع موزع موزع موزع 2.0](../../../public/tree-parser/LICENSE-engine.txt). احصل على مصدر المحرك الكامل من [UFAL UDPipe v1.3.1](https://github.com/ufal/udpipe/tree/v1.3.1). يبقى الربط المُضمن كما هو في [udpipe-wasm](https://github.com/exp-ouroborous/udpipe-wasm/tree/d4cc8b12b2f591c860e74b2e925ebd82dca872b6). تُقوم Lingfern بجمع مودول ES مخصص لعامل (Worker) وتعطيل تقييم JavaScript الديناميكي.

استخدام Emscripten 6.0.1, في مجلد يحتوي على مصدر `udpipe-1.3.1` المُستخرج و[binding.cpp](../../../public/tree-parser/binding.cpp):

```sh
make -C udpipe-1.3.1/src_lib_only udpipe.cpp
em++ -Oz -std=c++17 udpipe-1.3.1/src_lib_only/udpipe.cpp binding.cpp -Iudpipe-1.3.1/src_lib_only --bind \
  -s MODULARIZE=1 -s EXPORT_ES6=1 -s EXPORT_NAME=createUDPipe -s ENVIRONMENT=worker \
  -s ALLOW_MEMORY_GROWTH=1 -s MAXIMUM_MEMORY=268435456 -s FORCE_FILESYSTEM=1 -s INVOKE_RUN=0 \
  -s DYNAMIC_EXECUTION=0 -s 'EXPORTED_RUNTIME_METHODS=["FS"]' -o udpipe.js
```

ثبّت الملفين الناتجين باسم `tree-parser/udpipe-v1.js` و`resources/tree-parser-v1/udpipe.wasm`. يُوزَّع [النموذج وبيانات نسبه](../../../public/resources/tree-parser-v1/README.md) على نحو منفصل.
