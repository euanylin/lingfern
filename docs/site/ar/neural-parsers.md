---
title: "إعادة بناء حزم المحلّلات النحوية العصبية"
description: "قارن متطلّبات Stanza وHol-CCG وحدّد ملفات الإدخال اللازمة وتحقّق من إمكانية إعادة إنتاج الحزم المخصّصة للمتصفح."
---

يختار [المحرّر](../../../docs/structure-tree.md#选择英语离线分析器) محلّلًا إنجليزيًا مثبّتًا حسب نوع الشجرة. تؤدّي حزمتا Stanza مهمتين مختلفتين وتتطلبان كلتاهما حزمة UDPipe مثل AJ-BERT. يستخدم Hol-CCG أداة التقطيع الخاصة به. تُوزَّع [قواميس الصرف المحلية](../../../docs/tree-analyzers.md) بمعزل عن النماذج النحوية.

على الأجهزة المتوافقة، يفضّل الاختيار التلقائي [محلل AJ-BERT](../../../scripts/tree-neural/aj-bert/README.md) لأشجار المكوّنات الإنجليزية إذا كان مثبتًا بالكامل. يستخدم نموذج المحلل المكوّن من 24 طبقة دوال WebAssembly مباشرة وتسعة أجزاء محزّمة، ويتطلب تثبيت UDPipe على حدة. تخص خطوات ONNX أدناه النماذج الأخرى.

## المدخلات اللازمة لإعادة إنتاج البناء بدقة {#inputs-for-an-exact-rebuild}

- يستخدم Hol-CCG [الشيفرة المصدرية المحدّدة](https://github.com/ryosuke-yamaki/hol-ccg/tree/0213ca85d2397c5a4fb2c03bc1b20cf1a6283d26) و[نقطة حفظ RoBERTa-base](https://huggingface.co/ryosuke-yamaki/hol-ccg-roberta-base/tree/5d8a7eaeafbc5b91562b2ce1249042627bbf09d4) وقواعد بنك الأشجار الخاصة بالنموذج الأصلي.
- يستخدم Stanza لتحليل الجملة إلى مكوّناتها [ملفات النموذج الإنجليزي المحدّدة](https://huggingface.co/stanfordnlp/stanza-en/tree/v1.13.0/models). حدّد مجلد النموذج المحلي `en` بوصفه مجلد نقطة الحفظ. يجب أن يحتوي على `constituency/ptb3-revised_charlm.pt` و`pretrain/conll17.pt` و`forward_charlm/1billion.pt` و`backward_charlm/1billion.pt`.
- يستخدم Stanza لتحليل علاقات التبعية [ملفات أخرى للنموذج الإنجليزي](https://huggingface.co/stanfordnlp/stanza-en/tree/03960e981a2e7e86151a898a8e675d2026cecc73/models). ضع `pos/ewt_nocharlm.pt` و`depparse/ewt_nocharlm.pt` و`pretrain/conll17.pt` في مجلد `en` منفصل. تتحقق [أداة التصدير](../../../scripts/tree-neural/export_dependency.py) من بصمة SHA-256 لكل ملف من الملفات الثلاثة قبل تحميلها.
- ثبّت اعتماديات Python لكلٍّ من Stanza وHol-CCG في بيئات محلية منفصلة. عند تحميل ملفات النماذج الأصلية، استخدم فقط نقاط الحفظ المحدّدة بعد التحقق منها.
- تستخدم حزمتا Stanza متجهات CoNLL 2017. راجع [شروط استخدام المتجهات](../../../public/resources/tree-dependency-v1/README.md#word-vectors-and-noncommercial-use) بمعزل عن إعلان Apache-2.0 في مستودع النموذج. قبل النشر، تحقّق من ملاءمة الاستخدام والتوزيع المخطّط لهما لشروط [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/).
- يستخدم المتصفح حزمة ONNX Runtime Web المحدّدة لتشغيل WASM على المعالج وأدوات تجزئة النصوص من Hugging Face. تضمّ ملفات المشروع الوحدتين `dist/ort.wasm.bundle.min.mjs` و`dist/tokenizers.min.mjs` من دون إحالات إلى خرائط المصدر. استخدم ملف `dist/ort-wasm-simd-threaded.wasm` الأصلي من حزمة npm نفسها لـ ONNX Runtime. أثناء التحزيم يشغّل Node البرنامج `scripts/portable-wasm.mjs` للتحقق من بصمة الملف واستبدال مسارات البناء في رسائل التشخيص بمسارات نسبية بالطول نفسه. تظلّ الشيفرة التنفيذية وأوزان النموذج دون تغيير.

## التجهيز والتحقق {#stage-and-verify}

أنشئ بيئة Python منفصلة لكلّ نموذج وثبّت فيها الاعتماديات المحدّدة في الملف المقابل.

```sh
# Hol-CCG
python -m pip install -r scripts/tree-neural/requirements/hol-ccg.txt
# Stanza constituency
python -m pip install -r scripts/tree-neural/requirements/stanza-constituency.txt
# Stanza dependency
python -m pip install -r scripts/tree-neural/requirements/stanza-dependency.txt
```

استخدم ملفات WASM والوحدات المجمّعة وأدوات تجزئة النصوص المتوافقة من حزم المتصفح المحدّدة.

```sh
packages=$(mktemp -d)
xargs npm pack --pack-destination "$packages" < scripts/tree-neural/requirements/browser.txt
printf '%s\n' "$packages"
```

شغّل كل أداة تصدير في بيئة Python منفصلة. نفّذ الأمثلة من المجلد الجذر للمستودع وحدّد مسارات المدخلات المحلية التي تحققت منها ومجلدات جديدة للتصدير والتجهيز خارج التطبيق. يشير `$ort_wasm` إلى ملف WASM الأصلي من ONNX Runtime. عند استخدام Hol-CCG، يجب أن يحتوي `$checkpoint` أيضًا على ملفات تقسيم النص إلى رموز.

فعِّل بيئة Hol-CCG الافتراضية. اضبط `PYTHONPATH` أدناه على المسار المطلق للمجلد الذي يحتوي على حزمة `holccg` في النسخة المحلية من الشيفرة المصدرية عند المراجعة المحددة أعلاه. يتحقّق مفسّر Python نفسه من الاستيراد وموقع الحزمة قبل التصدير.

```sh
(
  set -e
  export PYTHONPATH="/absolute/path/to/holccg-parent"
  python - <<'PY'
import os
from pathlib import Path
import holccg
from holccg import InferenceOptions, Parser

if not Path(holccg.__file__).resolve().is_relative_to(Path(os.environ["PYTHONPATH"]).resolve()):
    raise SystemExit("Unexpected holccg source")
PY
  python scripts/tree-neural/export_hol_ccg.py "$checkpoint" "$exported"
  python scripts/tree-neural/package_models.py hol-ccg "$exported" "$ort_wasm" "$staged" --checkpoint "$checkpoint"
)
```

```sh
python scripts/tree-neural/export_stanza.py "$stanza_en" "$stanza_exported"
python scripts/tree-neural/package_models.py stanza "$stanza_exported" "$ort_wasm" "$stanza_staged"

python scripts/tree-neural/export_dependency.py "$dependency_en" "$dependency_exported"
python scripts/tree-neural/package_models.py dependency "$dependency_exported" "$ort_wasm" "$dependency_staged"
```

يستخدم Worker الخاص بتحليل التبعية في الإنجليزية مخرجات UDPipe الأصلية لتحديد حدود الكلمات وصيغها المعجمية ولتوفير تحليل احتياطي. تتشارك جلستا ONNX جدول متجهات مُكمَّمًا على مستوى الصفوف. يفكّ Worker الصفوف اللازمة للجملة الحالية فقط، ويطابق مؤشرات XPOS من واسم أقسام الكلام مع مفردات المحلّل، ثم يستخرج شجرة ممتدة ذات وزن أقصى وجذر واحد. راجع [بيان الحزمة](../../../public/resources/tree-dependency-v1/README.md) و[اختبارات فك الترميز](../../../tests/tree-dependency-decoder.test.mjs). احتفظ بالرسم البياني والبيانات الوصفية وأجزاء المتجهات وبيئة التشغيل معًا. للعودة إلى التحليل السابق على الجهاز، أزل حزمة تحليل التبعية الخاصة بـ Stanza وحدها من المحتوى المتاح بلا اتصال. ستظل حزمة UDPipe المستقلة تعمل.

عند دمج حزمة تمّ التحقّق منها، احتفظ بملف README الذي يبيّن أصحاب العمل وبملفات الترخيص. أعد إنشاء بيان الموارد المتاحة دون اتصال وفهرس موارد التشغيل باستخدام `npm run offline:manifest` و`npm run resources:catalogue`، ثم أعد اختبار تحليل الجمل من نصّها الأصلي وعمل المحرّر دون اتصال. تتحقّق المكتبة من كلّ حزمة من حزم Stanza وHol-CCG عند تنزيلها على حدة. راجع [حزم الموارد](../../../community-content.md#reference-resources) و[اختبارات الانحدار لأشكال الأشجار التسعة](../../../tests/tree-nine-form-audit.test.ts).
