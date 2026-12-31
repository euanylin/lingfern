---
title: "مقارنة محلّلات النحو الإنجليزي على الجهاز"
description: "قارن الأدوات المتاحة لتحليل المكوّنات والتبعية واشتقاقات CCG، واعرف الملفات التي يحتاجها كل محلّل وترتيب الاختيار التلقائي."
---

لتحليل علاقات التبعية في الإنجليزية، يجرّب المحرّر [نموذج التبعية من Stanza](../../../public/resources/tree-dependency-v1/README.md) أولًا ثم UDPipe. أبقِ UDPipe مثبّتًا فهو ضروري لنموذجَي Stanza وللمحلّل AJ-BERT. يستخدم المحرّر [Hol-CCG](../../../public/resources/tree-hol-ccg-v1/README.md) لاشتقاقات CCG. وتعمل القواعد المضمّنة من دون تنزيل النماذج.

## AJ-BERT {#aj-bert}

لأشجار المكوّنات الإنجليزية يختار المحرّر تلقائيًا أول نموذج متوافق وجاهز بهذا الترتيب: [AJ-BERT](../../../public/resources/tree-aj-bert-v1/README.md) ثم [نموذج المكوّنات من Stanza](../../../public/resources/tree-stanza-v1/README.md) ثم [Charniak](../../../public/resources/tree-constituency-v1/README.md). إذا وقع الاختيار على AJ-BERT وتعذّر الحصول على تحليل صالح للجملة، يتخطّى المحرّر Stanza ويجرّب Charniak إن كان مثبّتًا، ثم يلجأ إلى القواعد المدمجة عند الحاجة. تبقى الشجرة الحالية عند اختيار محلّل آخر.

يكيّف المحلّل [نموذج attach-juxtapose من Kaiyu Yang وJia Deng](https://github.com/princeton-vl/attach-juxtapose-parser) و[مرمّز BERT من Google](https://huggingface.co/google-bert/bert-large-uncased) للاستدلال محليًا على المعالج. [ملاحظات التحويل](../../../public/resources/tree-aj-bert-v1/NOTICE.txt) · [ترخيص المحلّل](../../../public/resources/tree-aj-bert-v1/LICENSE-aj.txt) · [ترخيص BERT](../../../public/resources/tree-aj-bert-v1/LICENSE-bert.txt)

## تخطيط الشجرة وتحريرها {#tree-layout-and-editing}

يستند ترتيب العُقد التي لها الأب نفسه وتغيير العقدة الأب إلى [Hierplane](https://github.com/allenai/hierplane) (Apache-2.0). ويعتمد توزيع العُقد على [التنفيذ بلغة JavaScript](https://github.com/stetrevor/non-layered-tidy-tree-layout) الذي أعدّه Michael Wong استنادًا إلى [خوارزمية Java المتاحة في الملكية العامة](https://github.com/cwi-swat/non-layered-tidy-trees/blob/e84be1bb8cc825fbe16ff000443cb8cf25ce8dd8/treelayout/algorithm/Paper.java#L3-L8) التي وضعها A.J. van der Ploeg. [رخصة التنفيذ](../../../public/licenses/non-layered-tidy-tree-layout@2.0.2/LICENSE)

## بناء UDPipe {#building-udpipe}

يخضع [محرّك UDPipe](https://github.com/ufal/udpipe/tree/v1.3.1) و[جسر Embind](../../../public/tree-parser/binding.cpp) المأخوذ من [udpipe-wasm](https://github.com/exp-ouroborous/udpipe-wasm/tree/d4cc8b12b2f591c860e74b2e925ebd82dca872b6) لرخصة [Mozilla Public License](../../../public/tree-parser/LICENSE-engine.txt). يحمّل العامل وحدة ES مع تعطيل التقييم الديناميكي للشيفرة.

شغّل [برنامج البناء](../../../scripts/build-udpipe.mjs) من المجلد الرئيسي للمشروع ومرّر إليه مسار الشيفرة المصدرية بعد فكّ الضغط. يعرض البرنامج مسار مجلد مؤقت يحتوي على الملفين الناتجين. يتوفر [النموذج وبيان نسبته إلى أصحابه](../../../public/resources/tree-parser-v1/README.md) على حدة.

```sh
node scripts/build-udpipe.mjs /path/to/udpipe
```
