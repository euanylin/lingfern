---
title: "القواميس الصرفية للملايوية والإندونيسية"
description: "راجع طريقة دمج MALINDO Morph وWordnet Bahasa وحدود تحليل اللواصق والتكرار والصيغ الملتبسة في اللغتين."
---

أضاف مساهمو Lingfern القاموس المشترك في `content/morphology-malindo.json` من المصادر التالية. تُقدَّم البيانات المُعدة في [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) مع [الشروط الكاملة](../../../public/licenses/lingfern/CC-BY-4.0.txt) وملف ترخيص وموافقة Wordnet Bahasa المرفق. احتفظ بهذه الاعتمادات، وحدد التعديلات، وضف الإشعارات المناسبة عند التوزيع.

## المصادر والتعديلات {#sources-and-changes}

- [MALINDO Morph · 2024](https://github.com/matbahasa/MALINDO_Morph/tree/e3ab07c435343d39d6ab3cb87cd9ba57c27f49d3), Hiroki Nomoto, Hannah Choi, David Moeljadi & Francis Bond. [وثائق المشروع وبيان الترخيص · CC BY 4.0](https://github.com/matbahasa/MALINDO_Morph/blob/e3ab07c435343d39d6ab3cb87cd9ba57c27f49d3/readme.md). Nomoto et al. (2018), *MALINDO Morph*. Nomoto (2020), [Towards genuine stemming and lemmatization in Malay/Indonesian](https://www.anlp.jp/proceedings/annual_meeting/2020/pdf_dir/F4-3.pdf).
- يأتي [Wordnet Bahasa](https://github.com/omwn/omw-data/tree/406bf83b3c507a3d1f26e88252d5d66893fd36bf/wns/msa) من Open Multilingual Wordnet. حقوق النشر 2011–2015 لـ Francis Bond والمساهمين. يسرد [إشعار MIT الأصلي](../../../public/licenses/malindo-morphology/Wordnet-Bahasa-MIT.txt) جميع أصحاب الحقوق. توفر حقول المداخل الإندونيسية والملايوية المعيارية أدلة مستقلة على اللغة وقسم الكلام. ولا تشمل البيانات التعريفات.
- تختار Lingfern صفوف مُختَرَّة من MALINDO (`cc` و`ec`) من Kamus، Leipzig، Frogstory-David وMelayu-Standard-Lisan. تقوم بتصفية التهجئة وتحليلات غير مدعومة، وتُطابق الأشكال والعائلات بين المكتبات اللغوية، وتُطبّق قواعد التهجئة والتصنيف، وتُختبر كل مسار من خلال إعادة بنائه على صورة سطحية، وتُدمج المسارات المتطابقة وتُختصر النتيجة. تُحدد هوية المصادر دليلًا على دعم المسار. يمكن أن يشير رقم (ID) إلى الشكل النشط أو إلى المضيف الأساسي للشكل المُنشأ.
- يمكن لجذر مُنَسَّب أن يُسمح بنسخة بسيطة ونسخة مُستقبلة. تُحتفَظ بعض النُسَخ المنتجة بدرجة ثقة أقل بين اللغتين. تُختَبر التكرارات المنتظمة للأسماء المعروفة والذات المُرفقة أو الجسيمات بمقارنة مع مضيف مُسموح به عند طلب الاستجابة. تُقدّم Lingfern الأشجار الناتجة، وترتيب الكلمات، وتعديلات الإملاء، ومتطلبات اللغات وتحليلات التفسير. قد تتطلب تداخلات الإملاء، أو أشكال مُختصرة، أو لغة شعبية، أو قواميس غير مكتملة أو تفسيرات غير مضمونة اتخاذ قرار يدوي.

## إعادة البناء دون اتصال {#offline-rebuild}

استخدم إصدار Node.js المحدد للمشروع. نزّل الملفات `malindo_dic_2024.tsv` و`wn-data-ind.tab` و`wn-data-zsm.tab` من العناوين الواردة في `scripts/morphology-malindo-sources.json`. احفظها في مجلد واحد من دون تغيير الأسماء أو المحتوى. من المجلد الجذر للمستودع، نفّذ الأمر `node scripts/morphology-malindo.mjs /path/to/files --check` بعد استبدال المسار بمسار ذلك المجلد. يتحقق الأمر من قيم التجزئة ويقارن ناتج البناء بنسخة المستودع بايتًا ببايت. احذف `--check` لإعادة إنشاء الحزمة. لا يتطلب البناء أو التحليل اتصالًا بالشبكة.

بيانات مشروحة للتقييم الخارجي الاختياري · [UniMorph Indonesian](https://github.com/unimorph/ind) · Clara Vania, Totok Suhardijanto & Zahroh Nuriah. لا تُستخدم هذه البيانات في البناء ولا تدخل في القاموس الموزع.
