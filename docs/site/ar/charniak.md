---
title: "محلّل Charniak ونموذج WSJ الإنجليزي"
description: "تتبّع مصدر محلّل المرحلة الأولى من BLLIP ومعاملات النموذج المرفق والتعديلات اللازمة لتشغيله في المتصفح وشروط استخدامه."
---

يستخدم Lingfern محول النصوص من المرحلة الأولى، بالإضافة إلى نموذج WSJ الإنجليزي المضمن في توزيع [Apache-2.0 BLLIP](https://github.com/BLLIP/bllip-parser/tree/0eb1ed848a7be0f222e23d451d786a6a0ac24e08). ملفات النموذج الموجودة في الدليل `first-stage/DATA/EN` تتطابق مع ملفات النموذج الموجودة في الدليل [البريدري](https://github.com/antimatter15/charniak-emscripten/tree/786e47c7ffdffd67ddaaea43d698f535f39c245c)، من حيث كل حرف وكل رمز. راجع الدليلين [Apache-2.0](../../../public/resources/tree-constituency-v1/LICENSE.txt) و[NOTICE](../../../public/resources/tree-constituency-v1/NOTICE.txt). يحتوي هذا الحزمة على النموذج المدمج ويُستبعد المُعيد (reranker) والأنماط المُصدرة بشكل منفصل.

منفذ المتصفح يُعدّ من قِبل كيوان كوك. يُعدّ [الربط المُحسَّن](../../../public/tree-parser/charniak-binding.cpp) تصحيحًا للإسقاط السابق الذي كان يُؤدي إلى تمرير مُفرغ (null dereference) ويُحرِّر الكائنات المدخلة. يحتوي الملف المُضغوط بـgzip `model.bin` على ملفات النموذج الإنجليزي الأصلية في ترتيب التحميل المسبق لـEmscripten. SHA-256: `f4e5a31887832b735dde42c927f0c2163a3cb5f4bcbcacba715c7847e91b739e`. إشعارات التشغيل: [Emscripten](../../../public/resources/tree-constituency-v1/LICENSE-emscripten.txt), [musl](../../../public/resources/tree-constituency-v1/LICENSE-musl.txt), [libc++](../../../public/resources/tree-constituency-v1/LICENSE-libcxx.txt), [libc++abi](../../../public/resources/tree-constituency-v1/LICENSE-libcxxabi.txt).

يُستخدم الحزمة الاختيارية داخل مُشغل ويب (Web Worker) بشرط التوافق بين المواقع. تُختبر الكلمات الأصلية بمقاييس شجرة النموذج، وتُحول العلامات المساعدة المُعرَّفة إلى علامات ترتيب الكلمات (POS) وفقًا لأسلوب بنس. في حال وجود تعارضات في العلامات المساعدة أو وجود نص مُحرَّف أو مُغيّر، تُستخدم القواعد. عند اكتشاف القواعد للمسارات المتحركة، يُحتفظ بالتحليل من قبل المحرر. تمتلك عروض الأشجار الأخرى طرقاً تُولّدها بشكل مستقل.

باستخدام Emscripten 6.0.1, أزل النسخة المُرفقة للجهاز المُدمج في المتصفح وقم بتعيين `port` إلى مسارها المُطلق. من جذر Lingfern:

```sh
src="$port/first-stage/PARSE"
printf '%s\n' 'extern "C" void progress_indicator(int, int) {}' > /tmp/charniak-progress.cpp
sources=$(sed -n '/^COMMON_OBJS =/,/^PARSEANDEVAL_OBJS/p' "$src/Makefile" |
  sed -nE 's/^[[:space:]]*([A-Za-z]+)\.o.*/\1.C/p')
(
  cd "$src"
  em++ -std=c++14 -O2 $sources "$OLDPWD/public/tree-parser/charniak-binding.cpp" /tmp/charniak-progress.cpp -I. --no-entry \
    -s DYNAMIC_EXECUTION=0 -s MODULARIZE=1 -s EXPORT_ES6=1 -s ENVIRONMENT=web,worker,node \
    -s INITIAL_MEMORY=134217728 -s ALLOW_MEMORY_GROWTH=1 -s MAXIMUM_MEMORY=201326592 \
    -s 'EXPORTED_FUNCTIONS=["_load_model","_parse_sentence","_set_nth"]' -s 'EXPORTED_RUNTIME_METHODS=["cwrap","HEAPU8"]' \
    --preload-file '../DATA/EN@/model' -o /tmp/parser.mjs
)
gzip -n -c /tmp/parser.data > model.bin
```

أضف `parser.mjs` كـ `/tree-parser/charniak-v1.js` وضع `parser.wasm` و`model.bin` في هذا مجلد الموارد.
