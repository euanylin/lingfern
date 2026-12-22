---
title: "الوسم اللغوي المحلي للمدوّنة"
description: "جهّز التعليقات اللغوية محليًا وراجع الموارد المستخدمة في كل مرحلة من مراحل المعالجة."
---

مراجعة حدود الجمل، وتصنيف وظائف الكلمات (POS)، وعوامل الارتباط (dependencies) في السياق. لا يمكن أن يُعتبر تسمية وحيدة مُصدرًا مُعتمدًا للاختلاف أو مستوى الطالب.

الإصدار [النموذج](https://github.com/explosion/spacy-models/releases/tag/en_core_web_sm-3.8.0) يحدد نطاق spaCy المطلوب في بيانات التوافق الخاصة به [البيانات الخاصة بالتوافق](https://raw.githubusercontent.com/explosion/spacy-models/master/meta/en_core_web_sm-3.8.0.json). احتفظ بملخصات مكتبة النموذج وملف مصدر التدريب بجانب هذا الملف.

أعد التكرار في بيئة منفصلة مع إصدار مُحدّد لـ spaCy بالإضافة إلى ملف نموذج رسمي. قائمة الحزم المثبتة هي private/corpus/spoken/nlp-environment.txt. ابدأ التشغيل من الجذر.

```sh
private/nlp-env/bin/python scripts/annotate-corpus.py private/corpus/spoken/processed.json private/corpus/spoken/nlp-annotations.jsonl --self-check
```

استخدم مسارًا للإخراج الجديد. احتفظ بالنموذج والملفات الجانبية الخاصة. احتفظ بالنص المُرَتَّب بدقة المستخدم لحساب التوافقيات.

## الدمج النهائي للمقاطع {#final-passage-integration}

أعد تدوين كل فقرة نهائية بعد تغيير النص. تحقق من مواقع البداية والنهاية، وحقوق المصدر، واستخدامه التحريري قبل إقرار البيانات المترتبة. احتفظ بهوية التسجيل، وبيانات الاعتبار، ومستوى الجودة. [اختبارات المدى](../../../tests/reading-annotations.test.ts)
