---
title: "التطوير المحلي والتحقّق من بناء Lingfern"
description: "شغّل معاينة محلية واختبر الموقع بعد البناء وتتبّع أسباب تعذّر تحميل الصفحات أو تحويل المستندات في بيئة التطوير."
---

## المعاينة المحلية {#local-preview}

اتبع [أوامر الإعداد](../../../README.md#readme-development) لمعاينة صفحة [اليوم](http://127.0.0.1:8787/today) بعد البناء. استخدم إصدار Node.js المحدد في [`.nvmrc`](../../../.nvmrc) ونفّذ الأوامر من جذر المستودع. استخدم ملفات شخصية تجريبية.

لتحرير حي، ابدأ `npm run dev` في ترمينال ثانٍ. تُقوم Vite بتحويل طلبات API وMCP وOAuth إلى العامل (Worker) عند `127.0.0.1:8787`. يمتلك كل بورت تخزينًا مفصولًا في المتصفح. لتحرير مع Playwright، استخدم `npm run dev -- --port 5197 --strictPort` بحيث يمكن لخادم المُختبر (fixture server) استخدام 5173.

في العرض المحلي الافتراضي، يُرجع طلب إلى `/api/session` استجابة HTTP 503 بـ `AUTH_NOT_CONFIGURED`. تحقق [العملاء](../../../scripts/check-worker.mjs) من هذا الاستجابة. تظل ملفات الملفات المحلية، واليوم، وحالة "عن" تعمل. استخدم `npm run test:mcp` للعميل المنفصل وتدفق الربط.

## الفحوص {#checks}

```sh
npm run check -- --plan
npm run check
npm run check -- --full --browser
```

[الاختيار](../../../scripts/local-check.mjs) يستخدم مسارات غير مُعتمدة. استخدم `--full` لتشمل العمل المُعتمَد، و`--browser` لغط التفاعل، و`--serial` لتحديد أن تطبيق Vitest وPlaywright يعمل على مُشغل واحد فقط. يحتفظ مُشغل اختبارات Node بإعدادات التوازي الخاصة به. يُجرى التحقق المحلي الكامل من خلال تحقق من التنسيق، واختبارات القابلية للنقل، وتحقق صلاحية تصدير المصدر، وعمل البناء، وفحص الموارد، وتجربة نسخة تجريبية للنشر، وتشغيل مُختبر للعملاء. ولا يتم نشر البناء.

| تذاكر منفصلة | متى تستخدمها |
| --- | --- |
| `npm run check:repo` · `npm run check:workflow` | التوثيق قبل تثبيت الاعتماديات أو تغييرات في سلسلة العمل نفسها |
| `npm run test:source-evidence` | إعداد المصدر مع الحفاظ على النسخ الأصلية خارج النسخة العامة المُفتوحة |
| `npm run test:worker -- --isolated` | ابدأ استخدام مُشغل مؤقت محلي باستخدام الموقع المُبني، وتحقق من مسارات public و private وتأكد من ملفات ZIP للموارد دون استخدام منفذ التسجيل. |
| `npm run test:worker` · `npm run test:first-screen` | تحقق من العرض الحالي على 8787 مقارنة بـ `dist` وقيّد "اليوم" في سياقات Chrome جديدة لجميع 14 اللغات. |
| `npm run test:sync` · `npm run test:mcp` | أعد تدريب العامل المحلي، وقواعد البيانات الداعمة مؤقتة D1، ومحوّلات محاكاة. أضف `-- --check-share-expiry` إلى اختبار MCP لفحص انتهاء الصلاحية. |
| `npm run worker:types -- --check` | بعد تغييرات تكوين العامل أو تغييرات ورنجر |
| `npm run test:e2e -- tests/browser/writing` | الكتابة ضد البناء الحالي. اترك 5173 مُتاحًا للتركيبات التجريبية |
| `npm run test:offline` · `npm run test:update` | التركيبات المُخزَّنة وتعافي التحديث. لمقارنة بنية سابقة استخدم `node tests/sw-update.mjs --previous-dist=/path/to/previous/dist` |

تحتاج إلى مكونات متصفح محلي كامل يعتمد على Chrome ومحرك WebKit من Playwright. قم بتنزيله باستخدام `npx playwright install webkit`. اجعل البناء يحدث قبل التشغيل `npm run test:e2e`. يمكن للنظام إعادة استخدام مُعرض يعمل بالفعل على 8787 ومحرك اختبارات **test-fixtures** على 5173. يُستخدم مُقدِّم Vite عادي على 5173 لتقديم بيانات مختلفة. أبقِ البناء مستقرًا أثناء الاختبارات. ابدأ بتشغيل `npm run test:offline` بشكل منفصل مع تحرير منفذ 8788.

استخدم `node tests/sw-update.mjs --assistant-recovery --previous-dist=/path/to/previous/dist` مع بنية بناء مميزة تشمل إعدادات النموذج المشترك وخيارات MCP. هذا ينشئ تحديثًا حقيقيًا لعامل الخدمة في بيئة مخصصة للتصفح، ويتحقق من مفتاح التشفير، وخيارات النموذج العام ونماذج القراءة، ونقطة الاتصال بـMCP في وضع عدم الاتصال، ثم يختبر المفتاح المُسترجع ضد استجابة مُصوّرة.

### حزم بيئة الإنتاج {#production-bundles}

أعد `npm run build` ثم `npm run check:dist`. يتحقق [فحص الموارد](../../../scripts/check-dist.mjs) من خدمة المُشغل (service worker) والملفات العامة. يُحدّد الحد الافتراضي لحجم JavaScript إلى 500,000 بايت لكل ملف في `dist/assets`، بما في ذلك مُشغلات الوحدات. تُحدد ترتيب الرسوم البيانية، وتحليل المُدخلات، ووحدات Graphviz حدودًا منفصلة بحجم 600,000, 680,000 و850,000 بايت على التوالي. [مجموعات وحدات](../../../scripts/build-chunks.ts) تُخزن بيانات الميزات ورمز التحرير وراء تحميلات تُؤجل. [تقسيم المحرك](../../../scripts/bundle-modules.ts) يُعالج الاعتماد على ESM المُدمج مسبقًا. بعد تغيير هذه الاعتماد، قم بتجربة تعديل كلمة، وتصدير PDF، واسترداد البيانات دون اتصال بالإنترنت ضد التلخيص المُنشأ.

### الأدلة وصفحة About {#guides-and-about}

تشترك [النسخة الإنجليزية](../../../README.md) وترجماتها البالغ عددها 13 في `docs/README.*.md` في معرّفات الأقسام ووجهات الروابط العامة. الدليل باللغة الصينية المبسطة يستخدم `zh-CN` في اسم الملف و`zh-Hans` في [أوامر الواجهة](../../../src/locales/zh-Hans/messages.json). اربط أسماء التحكم بكل لغة. ابدأ بتشغيل `npm run check:repo` للتحقق من الروابط والتعليمات والعلامات.

تعرض صفحة [حول](../../../src/app/About.tsx) [المحتوى الإنجليزي نفسه](../../../src/app/aboutCopy.ts) في جميع اللغات. يتبع رابط الرجوع و[البيانات الوصفية](../../../src/shared/seo.ts) لغة الواجهة. راجع [قائمة نسب الأعمال](../../../content/about-credits.json) وإشعارات المصادر معًا. تعديل في قسم "عن التطبيق"، أو تفاصيل التبرع، أو إشعار بوجود تغيير، أو تغيير اللغة `seo.json` يؤثر على الموقع المُنشأ. بعد إكمال البناء، ابدأ بتشغيل `npx vitest run tests/aboutCredits.test.ts tests/seo.test.ts` و`npm run test:e2e -- tests/browser/about`. أضف التحقق [الآلي للعمل بدون اتصال](../../../tests/offline/about.spec.ts) للروابط الخاصة بترخيص الموقع المحلي.

يأتي [مؤشر الحزمة غير المباشر](../../../content/about-packages.json) من خرائط المصدر الخاصة ببناء المتصفح وعناصر الوحدة التي تساهم في وحدة الخدمة ونظام الخادم. ابدأ بتنفيذ `node scripts/about-packages.mjs` بعد البناء للتأكد من التوافق. عند تغيير الاعتماديات، ابدأ بتنفيذ `node scripts/about-packages.mjs --write`، افحص التغييرات، ثم أعد البناء. السجّل [للاختبار](../../../scripts/about-packages.mjs) يحتفظ بتنبيهات منفصلة للنسخ المُدمجة من نفس الحزمة. افحص المكونات مثل ويب آسمابيل (WebAssembly)، والخطوط، وبيانات، ورموز الصور باستخدام تنبيهات المكونات.

### صيانة موقع الوثائق {#documentation-site}

توجد قائمة المقالات العامة في `docs/site/catalogue.json`. أضف الدروس بصيغة Markdown إلى مجلد `docs/site/<locale>` لكل لغة. أدرج `title` و`description` في البيانات الوصفية أول الملف. حافظ على ثبات معرّف المقالة ومعرّفات العناوين مثل `{#check}` عبر اللغات. استخدم بيانات تجريبية في لقطات الشاشة في `public/docs-media`. استبعد السجلات الخاصة والملاحظات المؤرشفة والمصادر المقيّدة.

حدّث المرجع الأصلي وترجماته معًا. تحقّق من الروابط والشيفرة والأمثلة قبل تحديث قيمة SHA-256 للملف الأصلي في `digest` والتاريخ في `updated`. شغّل `npm run build` و`npm run test:worker -- --isolated`. اختبر في `/docs` اتّباع لغة المتصفح والاختيار اليدوي. تأكد من فتح المقالة دون JavaScript ومن عمل روابط الأقسام بعد إعادة التحميل.

### طلبات المساعد {#assistant-requests}

الكتابة، وأشجار الهيكل، وتكوين المُصحَّحات، وتصنيف التدريب يُشاركون إلى [مُختَرِع النموذج](../../../src/app/api/AssistantModels.tsx). بالنسبة للنماذج عبر API، تترك الطرق الأربعة للمساعدات حدوداً اختيارية للنطاق المُقدَّم. يتطلب Anthropic Messages `max_tokens`. يستخدم العامل قيمة مكتبة النماذج، ويبحث عن النموذج عند الحاجة، ويُعتمد على 8192 فقط إذا لم تُقدِّم أي منهما قيمة. يُوقف العميل طلبًا بعد خمس دقائق دون وجود بيانات. لا توجد قيود زمنية عامة على التدفقات النشطة. الاستجابات الفردية، و_EVENTS، ومرجعيات الأدوات ما زالت تمتلك حواجز ذاكرة. يتطلب توقف طول المزود تجربة يدوي.

أعد `node tests/assistant-worker.mjs` من جذور المشروع. يُحَدِّد [اختبار العامل المحلي](../../../tests/assistant-worker.mjs) كل طلب موجه. تغطي الطرق الأربعة للذكاء الاصطناعي، بما في ذلك الاستجابات، بالإضافة إلى خدمة أداة SDK، وقائمة مسموحة دقيقاً، وردود JSON ومرسلة، وتقسيم Unicode، وروابط الأخطاء من مزودي الخدمة، وعوامل الاستجابة للأداة، وطلبات متزامنة. لا يتطلب مفتاحاً ولا تشغيل نموذج تجريب. استخدم مجموعات المتصفح لسلوكيات المستند، والشجرة، و Companion و التقييم.

يُشارك [موقع التكامل](../../../worker/agentPairs.ts) و[أطر العمل مع OAuth](../../../docs/mcp-clients.md#use-a-native-mcp-connector) في تطبيق [أداة hàng المهام](../../../worker/agents.ts) مع جداول منفصلة وتوثيق. يُنشئ رمز مخصص لمرة واحدة فقط مُستقبلًا لعملية مهمة. يتطلب الدخول من خلال المتصفح وجود ملف تعريف HttpOnly من نفس المصدِر، بالإضافة إلى مجموعة مخصصة لكل علامة تبويب ونوع ملف. يُحسب العامل تشفير الدعوة، وحامل العميل، ودليل المتصفح قبل التخزين. تستخدم محتويات المهام المعلقة والردود خوارزمية AES-GCM مع مُحدد المستلم، ووظيفة المهمة، واتجاه الاتجاه كبيانات إضافية. يقبل كل طابور مهمة واحدة لم تُنتهِ. تُحدث طلب التسجيل تغييرًا في حالته بشكل ذي تسلسل. يُقدِّم [مُجمَّع D1](https://developers.cloudflare.com/d1/worker-api/d1-database/#batch) الحالة المُجمعة وقطع التشفير معًا. يُزيل التأكيد من قطع التشفير. [متطلبات الإطلاق](../../../worker/identity-setup.md#writing-mcp-connections)

أعد `npm run test:mcp` باستخدام موقع مُختبر لاختبار OAuth، وربط الموقع، وتحقق الخيارات، وتسليم الردود وإلغاء الطلبات. يُحَدِّد [اختبار المتصفح المنفصل](../../../tests/agent-pairs.mjs) جميع الطلبات الموجهة إلى المصدر العام ويقوم بتنفيذ الكود [الإعداد الموثوق](../../../docs/lingfern-agent.en.md) باستخدام وكيل مُحاكى. اختبار مُستخدم [الواجهة الطرفية (CLI)](../../../tests/browser/agent-pairing.spec.ts) يستخدم Python 3 مع أدوات افتراضية على مسار خاص. لا يُثبت أن هناك وصولًا إلى نموذج خارجي. يوفر [خادم تطبيق Codex](https://developers.openai.com/codex/app-server) معلومات مُتخصصة. تُستخدم عملية التوليد باستخدام [Codex exec](https://developers.openai.com/codex/cli/reference) أو [Claude Code print mode](https://code.claude.com/docs/en/cli-reference) فقط عند تشغيل المساعد المساعد المُرتبط. لا تُدخل بيانات المهمة أو الصورة ضمن أقواس الحدث.

[طلب ملكية](../../../src/app/api/request.ts) و[التحقق](../../../src/app/api/turn.ts) تتبع نماذج الإلغاء والإصلاح في منصة Vercel للـ[دردشة](https://github.com/vercel/ai/blob/main/packages/ai/src/ui/chat.ts) و[مُحلل الأدوات](https://github.com/vercel/ai/blob/main/packages/ai/src/generate-text/parse-tool-call.ts). لا يمكن لطلب مُلغٍ أو مُستبدل أن يكمل تحوّلًا لاحقًا. يمكن أن يُحفّز فشل التحقق تدبيرًا تصحيحيًا واحدًا. ينتهي التحوّل عند حدوث انقطاع في النقل.

يتحقق [المُفكِّك المشترك](../../../src/shared/providerStream.ts) من اكتمال المعالجة قبل إرجاع تصرف. بالنسبة للتعديلات في بروتوكول الطبقات العليا، قارن [معالجة اختيار OpenAI](https://github.com/openai/openai-node/blob/main/src/lib/ChatCompletionStream.ts)، [أقسام محتوى Anthropic](https://github.com/anthropics/anthropic-sdk-typescript/blob/main/src/lib/MessageStream.ts) و [معالجة سطر eventsource-parser](https://github.com/rexxars/eventsource-parser/blob/main/src/parse.ts). يظل محرّف يتحقق من الوجهة والنسخة قبل الحفظ.

استكشاف المكتبات يتبع [تصنيف كلاود](https://platform.claude.com/docs/en/api/models/list) و [رموز جيميني](https://github.com/googleapis/googleapis/blob/master/google/ai/generativelanguage/v1beta/model_service.proto) على عنوان URL المزود الأصلي. يمكن لبوابات مخصصة تقديم قائمة، `data` أو `models`. لا يُتبع أبدًا رابط مقدّم من الخادم.

يُعد [مُستعرض الاتصال الخارجي](../../../worker/externalMcp.ts) تطبيقاً يُمثل مجموعة محدودة من [HTTP القابل للتدفق](https://modelcontextprotocol.io/specification/latest/basic/transports/streamable-http). يُجرِّي التحقق من اكتشافات العصر الحديث بشكل منفصل عن [الإطلاق القديم وإدارة الجلسات](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports). لا يستخدم المتصفح رمزًا على خادم مستمر. يُعالج [الـSDK الرسمي](https://github.com/modelcontextprotocol/typescript-sdk) حركة MCP المدخلة ويقدم خدمة الاختبار. يُستخدم [مُحقق المتصفح](https://github.com/cfworker/cfworker/tree/main/packages/json-schema) لفحص المدخلات والنتائج المبنية على هيكل معين داخل مُشغل ويب محدود الوقت. تُمنع تنفيذ أو مشاركة النتائج عند وجود لغات غير معروفة أو مراجع غير مُحلّلة. تغطي `tests/mcp-transport.test.ts` المُعدة وتحاكي واجهة المستخدم باستخدام خادم SDK محلي ونموذج افتراضي في `tests/browser/assistant-runtime.spec.ts`.

يحتوي [المخطط](../../../src/app/api/toolLoop.ts) على سجل دوري. تُسجل مكالمات تكامل المحادثات، والرسائل، والاستجابات، ونتائج الأدوات المُعتمدة للإعادة من جيميني وفقًا لرقم المكالمة. تستخدم مخططات النصوص والهوية المُستبعدة مسارًا منفصلًا يعتمد على أدلة مُعتمدة. لأنظمة التفكير التي تتطلب حالة خاصة، يقوم المُعدّ بمرور جديد باستخدام الأدلة المُراجعة. يطلب مُعدّ الاستجابة تخزينًا ولا يُستخدم، بل يقرأ نسخة النتيجة المُكتملة. اختبارات [الخطة](../../../tests/provider-runtime.test.ts) تغطي تجزئة المعاملات، ومستلمين غير صحيحين، ومحاولات تكرارية، وإلغاء الطلبات، وقراءات مُعرَّضة. يبقى تصرف الصفحة منفصلًا عن الخطة ويمر بإجراءات تحقق وتدقيق منفصلة.

### رفيق التعلّم في صفحة اليوم {#todays-companion}

استخدم `node scripts/growth-resources.mjs --check` لمقارنة [الصيغة والعينات](../../../docs/growth.md) مع نموذج التصميم في التشغيل والرسومات المدمجة. لتحديثها، ابدأ بتنفيذ `node scripts/growth-resources.mjs --overview`. كما يُنشئ هذا التصميمات في 40 عند أربع نقاط نمو، ويُرسل إلى `output/playwright/growth/overview.html` وثلاثة ملفات PNG، مع مثالين مُستوردين بصيغة ZIP ونقطة توجيه عينة للإنتاج. تستخدم متصفح Chrome المُفصّل وبيانات مُصوّرة.

للاختبارات الموجهة، ابدأ بتشغيل `npx vitest run tests/growth*.test.ts` و`npm run test:e2e -- tests/browser/growth`. تُستخدم مكتبة العمل بالوضع المُختَمَّ لاختبار استرداد الأعمال والصور. استخدم نموذجًا محليًا للتجربة، وتجربة الإلغاء، وتجربة إعادة التسجيل. افحص ملف الملفات المُجمعة وعمليات التسجيل والتنزيل بشكل منفصل عن تنسيق العمل المُحمول.

### اختبارات التحديث القابلة للتكرار {#repeatable-update-matrix}

أعد تسجيل المدخلات الحقيقية للبنية، كل منها من تحقق من مستودع منفصل يحتوي على ملف تثبيت خاص. استخدم مُشغل المصفوفة [matrix runner](../../../tests/sw-update-matrix.mjs) إذا كان المستودع القديم لا يحتوي عليه.

```bash
node tests/sw-update-matrix.mjs --record /absolute/dist COMMIT_SHA NODE_VERSION LOCKFILE_SHA256 'npm run build'
LINGFERN_SW_TEST_DIST=/absolute/candidate/dist node tests/sw-update-matrix.mjs /absolute/previous/dist /absolute/previous-retained/dist
```

أضف مُسبقًا بطاقة تُحتفظ به فقط إذا امتلكت البناء السابق جميع الأجزاء المُتأخرة (أربعة أجزاء: القاموس، رسم الشجرة، رسم الحروف الصوتية، وبحث القواعد) مع البناء المُقترح. لا يمكن أن تُظهر العمال المتواجدين في نفس البناء القدرة على الاسترداد عبر الإصدارات.

## تحويل مستندات Word على الجهاز {#local-word-conversion}

المحول الاختياري للنظام macOS يعمل مع تعطيل الوصول إلى الشبكة بواسطة `sandbox-exec`. اضع `pandoc` على `PATH`، مع `soffice` للإدخال من DOC أو للإخراج من DOC/PDF، و`pdftotext` للإدخال من PDF. تتطلب ملفات PDF الممسوحة إضافة طبق نصي. استخدم تنسيقات مميزة ووجهة جديدة. يجب أن تتناسب المدخلات والخرجات كل منهما داخل 24 ميغابايت. [دعم تنسيق المتصفح](../../../docs/writing.md#storage-and-exchange)

```sh
node scripts/writing-convert.mjs source.doc converted.html
node scripts/writing-convert.mjs draft.docx exported.doc
node scripts/writing-convert.mjs draft.md exported.docx
node scripts/writing-convert.mjs source.pdf extracted.md
```

لتصدير وثيقة المتصفح عبر LibreOffice، أضف `soffice` على `PATH` ووقف التفتيش التلقائي. ابدأ هذه الأوامر في موجهات منفصلة. استخدم ملفًا افتراضيًا عند التحقق من المُعدِّ.

```sh
npx wrangler dev --env local --local --ip 127.0.0.1 --port 8789
node scripts/writing-doc-preview.mjs
```

## الصيانة {#maintenance}

للاعتماد على اعتمادات جديدة، اعتمِد [عن الاعتمادات](../../../content/about-credits.json)، ابدأ بتنفيذ `npm run notices` ثم تحقق من `npx vitest run tests/aboutCredits.test.ts`. تأكد من روابط المصدر ونسخة الترخيص المُخزَّنة بشكل مُختزن. سجّل أي موارد مُعدَّلة وكذلك الحزم المُثبتة.

يستخدم [كشف لغة الشجرة](../../../src/shared/tree-language.ts) نموذج ELD من النوع الصغير. تحقق من `npx vitest run tests/tree-language.test.ts tests/tree-analyzers.test.ts` عند تغيير تحليل الكشف أو [اختيار مُحلِّل](../../../docs/tree-analyzers.md).

إعادة إنشاء قاموس الشجرة باستخدام `npm run tree:lexicon`. التحقق من استخراج تغيرات باستخدام `scripts/build-dictionary.py --clause-frames <source-zip> --check`. تحتاج التصنيفات الغامضة والمتبقية للإشراف السياقي. [إعادة تكوين النموذج](../../../scripts/tree-neural/README.md) · [باقات الموارد](../../../community-content.md#reference-resources)

[استعادة المصدر](../../../docs/project-backups.md) · [نسخة الحفظ الخاصة بالمستخدم](../../../README.md#readme-backup) · [إعداد الهوية](../../../worker/identity-setup.md) · [الإصدار والاستعادة](../../../docs/release-runbook.md)
