---
title: "AJ-BERT का निर्माण और ऑफ़लाइन अनुमान की जाँच"
description: "मॉडल की संपीड़ित फ़ाइलें दोबारा बनाएँ, संख्यात्मक परिणाम मिलाएँ और संगत डिवाइस पर अंग्रेज़ी का घटक विश्लेषण बिना इंटरनेट के जाँचें।"
---

समर्थित डिवाइस पर, [स्वचालित चयन](../../../public/tree-parser/README.md#aj-bert) जब दोनों मॉडल और UDPipe तैयार होते हैं, तो AJ-BERT का उपयोग करता है। एक अलग तुलना के लिए, एडिटर में पर्सर का चयन करें और बनाए गए ट्री में सक्रिय इंजन की पुष्टि करें।

दो विशेष WebAssembly कर्नेल, पैरामीटर के नौ खंड, शब्दावली और टेन्सर का विवरण एक ही मॉडल के हिस्से हैं। [मॉडल की सूचनाएँ और लाइसेंस फ़ाइलें](../../../public/resources/tree-aj-bert-v1/README.md) इनके साथ रखें। शब्दभेद के टैग के लिए सिर्फ़ अलग [UDPipe पैक](../../../public/resources/tree-parser-v1/README.md) चाहिए। वैकल्पिक विश्लेषण के लिए [Charniak](../../../public/resources/tree-constituency-v1/README.md) उपलब्ध है। AJ में Stanza, बाहरी वेक्टर या सर्वर का इस्तेमाल नहीं होता।

## पैकेज दोहराना {#reproduce-the-pack}

जाँची हुई स्थानीय इनपुट फ़ाइलें सार्वजनिक फ़ाइलों और रिलीज़ पैकेज की डायरेक्टरी से बाहर रखें। `inputs` में इन दोनों फ़ाइलों वाली डायरेक्टरी का पथ दें। बिल्ड और परीक्षण के दौरान कोई चेकपॉइंट डाउनलोड नहीं होता।

| फाइल | स्रोत | SHA-256 |
| --- | --- | --- |
| `ptb_bert_graph.pth` | [लेखक की चेकपॉइंट 2a1f6bc](https://huggingface.co/kaiyuy/attach-juxtapose-parser-ptb-bert/tree/2a1f6bcfcb2d30e420cf3bb274a5cb6fb87c1fa4) | `c5aa6b8959aeca912c67ef9ab9f7f689528ba9b54e7cdc3ba622af2abbf6b016` |
| `vocab.txt` | [BERT large uncased](https://huggingface.co/google-bert/bert-large-uncased) | `07eced375cec144d27c900241f3e339478dec958f92fddbc551f295c992038a3` |

[निर्धारित टूलचेन](../../../scripts/tree-neural/aj-bert/toolchain.json) और प्रोजेक्ट में स्थापित JavaScript निर्भरताओं का उपयोग करें। निर्यातक इनपुट फ़ाइलों के हैश जाँचता है, PyTorch के केवल वेट लोड करने वाले मोड में CPU पर वेट पढ़ता है और सिर्फ़ अनुमान के लिए ज़रूरी पैरामीटर और लेबल रखता है।

कमांड रिपॉज़िटरी की मूल डायरेक्टरी में चलाएँ। `stage` के लिए नई निजी डायरेक्टरी चुनें। जाँचें कि `python`, `clang` और `zig` निर्धारित टूल चलाते हैं। कंपाइलर के पथ `--cc` और `--zig` से भी दे सकते हैं।

```sh
set -eu
tools=scripts/tree-neural/aj-bert
pack=public/resources/tree-aj-bert-v1
export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 PYTHONDONTWRITEBYTECODE=1
for run in 1 2; do
  python "$tools/export.py" "$inputs" "$stage/model$run" --work "$stage/build$run"
done
for first in "$stage/model1/"*; do
  file=$(basename "$first")
  cmp "$first" "$stage/model2/$file"
  cmp "$first" "$pack/$file"
done
node "$tools/verify.mjs" "$stage/model1"
```

बिल्ड में एक बार में 16 वाक्यों के बैच और सीड 1220 का इस्तेमाल करके कैलिब्रेशन के लिए 320 कृत्रिम वाक्य बनाए जाते हैं। इसमें 0 से 23 तक की परतें रखी जाती हैं। गणना में दूसरे क्रम के आघूर्ण, सक्रियता का घटता क्रम, 1.5% डैम्पिंग, 128 कॉलम के ब्लॉक और हर पंक्ति के स्केल में सुधार के तीन चरण इस्तेमाल होते हैं। एम्बेडिंग और BERT की हर परत के छह मुख्य मैट्रिक्स में 3-बिट कोड होते हैं। स्थिति की तालिकाओं, टास्क प्रोजेक्शन और ग्राफ़ की परतों में 4-बिट कोड होते हैं। स्केल, बायस और नॉर्मलाइज़ेशन के मान फ़्लोटिंग पॉइंट में रहते हैं। नेटिव कोड में स्केल खोजते समय fast-math का मूल रिडक्शन क्रम बना रहता है। ब्राउज़र में अटेंशन की गणना के लिए कॉन्ट्रैक्शन और fast-math बंद रहते हैं।

सभी पैरामीटर जोड़ने के बाद कुल आकार 148,788,404 बाइट और SHA-256 `82db1da90c167be22f40ee49bc0140639fa91a4eb702cf799f3012891c076f84` होना चाहिए। कंपाइलर या गणना के नतीजों में फ़र्क़ होने पर फिर से मूल्यांकन करें। प्रकाशित फ़ाइलों को ओवरराइट न करें। [Worker](../../../public/tree-parser/aj-bert-v1.js), [डिकोडर](../../../public/tree-parser/aj-bert-model-v1.js) और मैनिफ़ेस्ट मिलकर मॉडल की संरचना, कर्नेल, शब्दावली और शब्दभेद के इनपुट तय करते हैं। नया फ़ॉर्मैट इस्तेमाल करने पर उसके लिए अलग संगत स्क्रिप्ट, हेडर के नियम और संसाधनों के पाथ रखें।

## संख्यात्मक जाँच और ऑफ़लाइन स्वीकृति {#numerical-checks-and-offline-acceptance}

ऊपर के कोड की आखिरी कमांड `verify.mjs` चलाती है। यह कर्नेल की गणना, बिट अनपैकिंग और अटेंशन की जाँच करती है। फिर यह ग्राफ़ के दोबारा इस्तेमाल और उसकी पूरी गणना के नतीजे मिलाती है और कृत्रिम पाठ पर दोनों SIMD पथ जाँचती है। सिर्फ़ कर्नेल जाँचने के लिए पैक की डायरेक्टरी के बाद दूसरे आर्ग्युमेंट के रूप में `--kernels` दें। फ़्लोटिंग पॉइंट वाले भार से वैकल्पिक तुलना के लिए `$stage/speed.json` में `id` और `text` वाले रिकॉर्ड का निजी JSON ऐरे रखें। हर वाक्य का इनपुट और बीच के नतीजे निजी स्टेजिंग डायरेक्टरी में ही रखें।

```sh
node --input-type=module - "$stage" <<'JS'
import { readFileSync, writeFileSync } from 'node:fs'
import { treebankTokens } from './public/tree-parser/hol-ccg-tokenizer-v1.js'
const dir = process.argv[2]
const data = JSON.parse(readFileSync(dir + '/speed.json', 'utf8'))
const tokens = data.map(({id, text, source}) => ({ id, leaves: treebankTokens(text ?? source) }))
writeFileSync(dir + '/leaves.json', JSON.stringify(tokens), { flag: 'wx' })
JS
python "$tools/reference.py" "$inputs" "$stage/leaves.json" "$stage/float.jsonl"
node "$tools/verify.mjs" "$pack" "$stage/leaves.json" "$stage/float.jsonl"
npm run build
npm run check:dist
for mode in aj standard light solo; do
  node "$tools/benchmark.mjs" "$mode" "$stage/speed.json"
done
```

जाँच में `verify.mjs` WordPiece आईडी और शब्दों के अंतिम स्थानों का मिलान करता है। `matchingFloatActions` उन उदाहरणों की संख्या है जिनमें फ़्लोटिंग पॉइंट और क्वांटाइज़ किए गए भार से वृक्ष बनाने की कार्रवाइयों का पूरा क्रम एक जैसा रहा। क्वांटाइज़ किए गए भार के साथ पूरे ग्राफ़ की दोबारा गणना, कैश किए गए ग्राफ़ और सख़्त SIMD पथ से एक ही वृक्ष मिलना चाहिए।

754 उदाहरणों की जाँच के लिए `benchmark.mjs` को क्रम में रखा ऐरे दें। हर रिकॉर्ड में `id` और `text` (या `source`) दें। F1 की गणना के लिए हर रिकॉर्ड में [प्रोजेक्ट के स्कोरर](../../../scripts/tree-constituency-evaluation.mjs) के नेस्टेड Penn फ़ॉर्मैट में `gold` भी दें। स्क्रिप्ट स्थानीय लूपबैक सर्वर चालू करती है, असली पैक इंस्टॉल करती है, इंस्टॉलेशन पेज बंद करती है और Chrome के ऑफ़लाइन पेज में पार्सर और बिल्ड किए हुए एडिटर का Worker चलाती है। आउटपुट में केवल कुल नतीजे और हैश दिखते हैं। हर 25 मिलीसेकंड में किसी एक रेंडरर प्रोसेस का सबसे अधिक RSS मापने के लिए `AJ_BENCH_PYTHON` में ऐसा Python इंटरप्रेटर दें जिसमें psutil इंस्टॉल हो।

समय मापने के लिए 754 उदाहरणों के पूरे सेट से अलग नमूना लें।

```sh
node --input-type=module - "$stage" <<'JS'
import { readFileSync, writeFileSync } from 'node:fs'
const dir = process.argv[2]
const data = JSON.parse(readFileSync(dir + '/speed.json', 'utf8'))
if (!Array.isArray(data) || data.length !== 754) throw Error('Expected 754 cases')
const sample = [...data.slice(0, 124), data[429], data[451]]
writeFileSync(dir + '/timing.json', JSON.stringify(sample), { flag: 'wx' })
JS
for mode in aj standard light  standard light aj  light aj standard; do
  node "$tools/benchmark.mjs" "$mode" "$stage/timing.json"
done
```

हर तुलना में वाक्यों का क्रम एक ही रखें। 754 उदाहरणों की गिनती 1 से शुरू करके पहले 124 उदाहरण और फिर 430वाँ और 452वाँ उदाहरण लें। पहले अनुरोध के समय में कैश से मॉडल पढ़ने का समय भी शामिल है। शेष 125 के लिए माध्यिका और निकटतम रैंक विधि से P95 निकालें। ऊपर दिए लूप के अनुसार AJ, मानक और हल्के मोड का क्रम बदलते रहें। हर मोड तीन बार चलाएँ और हर बार नया ब्राउज़र प्रोसेस शुरू करें। माध्यिका और सबसे खराब नतीजा अलग-अलग बताएँ। [ब्राउज़र परीक्षणों](../../../tests/browser/tree-aj-bert.spec.ts) में इंस्टॉलेशन, पूरे पेज पर संपादन और रद्द करने की जाँच होती है।

## पैकेज बनाना और रोलबैक {#packaging-and-rollback}

पैक की डायरेक्टरी में बनी 13 फ़ाइलों के साथ श्रेय की चार फ़ाइलें रखें। किसी भी प्रतिस्थापन पैक को [ऑफ़लाइन संसाधनों](../../../scripts/offline-resources.mjs) में दर्ज करें, उसे [ZIP बनाने की प्रक्रिया](../../../scripts/resource-packs.mjs) से बाहर रखें और `npm run offline:manifest`, `npm run resources:catalogue`, `npm run offline:check`, `npm run packs:check` और `npm run resources:check` चलाएँ। वितरण से पहले [घटकों के श्रेय](../../../content/about-credits.json), CSP और [प्रकाशन निर्देशों](../../../docs/release-runbook.md) की जाँच करें। पैक में मूल चेकपॉइंट, ऑप्टिमाइज़र की स्थिति, Penn Treebank का पाठ या मूल्यांकन की सामग्री शामिल नहीं है।

डिवाइस पर AJ-BERT का इस्तेमाल रोकने के लिए कोई दूसरा इंस्टॉल किया हुआ घटक विश्लेषक या अंतर्निहित नियम चुनें। यह ऑफ़लाइन भी काम करता है। संपादित वृक्ष और इंस्टॉल की हुई निर्भरताएँ बनी रहती हैं। सामान्य क्रम बहाल करने के लिए स्वचालित चयन पर लौटें। रिलीज़ वापस लेते समय प्रभावित पैक का वितरण रोकें, कैश में मौजूद संगत प्रतियाँ सुरक्षित रखें और पिछली जाँची हुई स्क्रिप्ट व कैटलॉग एक साथ बहाल करें। पैक गायब या असंगत हो तो संपादक नेटवर्क से उसे सुधारने की कोशिश किए बिना स्थानीय विकल्प से विश्लेषण करता है।
