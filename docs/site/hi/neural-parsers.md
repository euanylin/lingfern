---
title: "न्यूरल विश्लेषकों के पैकेज का दोबारा निर्माण"
description: "Stanza और Hol-CCG की आवश्यक फ़ाइलों की तुलना करें। इनपुट तैयार करें और जाँचें कि ब्राउज़र पैकेज दोबारा बनाने पर वही परिणाम मिलते हैं।"
---

[संपादक](../../../docs/structure-tree.md#选择英语离线分析器) बारे बात करता है कि बारे में अंग्रेजी पर्सर्स का चयन किया जाता है। दो Stanza पैकेज अलग-अलग कार्य करते हैं। दोनों के लिए UDPipe पैकेज की आवश्यकता होती है, जैसा कि AJ-BERT के लिए भी। Hol-CCG के लिए अपना टॉकेनाइजर उपयोग किया जाता है। [स्थानीय विकार शब्दकोश](../../../docs/tree-analyzers.md) इन सिंटैक्स मॉडल से अलग उपलब्ध होते हैं।

समर्थित डिवाइस पर, स्वचालित चयन अंग्रेजी के गुणात्मक डेटा ट्री के लिए पूरी तरीके से इंस्टॉल किए गए [AJ-BERT पैर्सर](../../../scripts/tree-neural/aj-bert/README.md) का पसंद करता है। इसका 24-स्तरीय मॉडल डायरेक्ट वेब एसेम्बली कर्क्स, नौ पैक्ड शैड और अलग एक यूडीपीप इंस्टॉलेशन का उपयोग करता है। नीचे दिए गए ONNX चरण सभी अन्य मॉडल के लिए हैं।

## बिल्ड को हूबहू दोहराने के लिए ज़रूरी इनपुट {#inputs-for-an-exact-rebuild}

- Hol-CCG [स्रोत संशोधन 0213ca8](https://github.com/ryosuke-yamaki/hol-ccg/tree/0213ca85d2397c5a4fb2c03bc1b20cf1a6283d26) और [RoBERTa-base की जांच 5d8a7ea](https://huggingface.co/ryosuke-yamaki/hol-ccg-roberta-base/tree/5d8a7eaeafbc5b91562b2ce1249042627bbf09d4) का उपयोग करता है। स्रोत मॉडल के डेटा बैंक के नियम का उपयोग किया जाता है।
- Stanza का घटक विश्लेषण [अंग्रेज़ी मॉडल की तय फ़ाइलों](https://huggingface.co/stanfordnlp/stanza-en/tree/v1.13.0/models) का उपयोग करता है। चेकपॉइंट डायरेक्टरी लोकल `en` मॉडल डायरेक्टरी है जिसमें `constituency/ptb3-revised_charlm.pt`, `pretrain/conll17.pt`, और दोनों `forward_charlm/1billion.pt` और `backward_charlm/1billion.pt` होते हैं।
- Stanza निर्भरता एक [अलग अंग्रेजी मॉडल रिवीजन](https://huggingface.co/stanfordnlp/stanza-en/tree/03960e981a2e7e86151a898a8e675d2026cecc73/models) का उपयोग करता है। `pos/ewt_nocharlm.pt`, `depparse/ewt_nocharlm.pt`, और `pretrain/conll17.pt` को अलग `en` डायरेक्टरी में रखें। [एक्सपोर्टर](../../../scripts/tree-neural/export_dependency.py) तीनों फाइल्स के SHA-256 की जांच करता है जब उन्हें लोड करने के लिए लोड किया जाता है।
- Lingfern के साथ Stanza और Hol-CCG के Python निर्भरताओं को अपने निजी वातावरण में रखें। नाटकीय चेकपॉइंट्स का उपयोग करते हुए नाटकीय मॉडल फाइलों के लोड करें।
- [CoNLL 2017 वेक्टर की शर्तें](../../../public/resources/tree-dependency-v1/README.md#word-vectors-and-noncommercial-use) मॉडल भंडार की Apache-2.0 घोषणा से अलग जाँचें। दोनों Stanza पैक इन एम्बेडिंग का इस्तेमाल करते हैं। प्रकाशन से पहले इच्छित उपयोग और वितरण को [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) की शर्तों से मिलाएँ।
- ब्राउज़र ने पिन किए गए ONNX Runtime Web CPU WASM बिल्ड और Hugging Face टॉकेनाइजर्स का उपयोग किया है। वेंडर किए गए मॉड्यूल `dist/ort.wasm.bundle.min.mjs` और `dist/tokenizers.min.mjs` हैं, जिनके सोर्स-मैप रेफरेंस हटा दिए गए हैं। ONNX Runtime के उसी npm बिल्ड की मूल `dist/ort-wasm-simd-threaded.wasm` फ़ाइल इस्तेमाल करें। पैकेज बनाते समय Node, `scripts/portable-wasm.mjs` चलाकर इनपुट फ़ाइल का हैश जाँचता है और डायग्नोस्टिक संदेशों में बिल्ड पथों को उतनी ही लंबाई के सापेक्ष पथों से बदलता है। निष्पादन योग्य कोड और मॉडल के वज़न अपरिवर्तित रहते हैं।

## तैयारी और जाँच {#stage-and-verify}

उन अलग-अलग Python वातावरणों का निर्माण करें जिनके लिए अपने संगत संगत निर्देशाएं हों।

```sh
# Hol-CCG
python -m pip install 'torch==2.13.0' 'transformers==5.14.1' 'onnx==1.23.2' 'numpy==2.5.5'
# Stanza constituency
python -m pip install 'stanza==1.15.1' 'torch==2.15.0' 'onnx==1.23.2' 'numpy==2.5.5'
# Stanza dependency (Python 3.13)
python -m pip install 'stanza==1.15.1' 'torch==2.15.0' 'onnx==1.23.0' 'numpy==2.5.5'
```

पिन किए गए ब्राउज़र पैकेजों से मैचिंग WASM, बंडल और टॉकेनाइजर फ़ाइलें उपयोग करें।

```sh
npm pack onnxruntime-web@1.31.1 @huggingface/tokenizers@0.2.0
```

प्रत्येक एक्सपोर्टर को अपने ही Python वातावरण में चलाएं। रिपोजिटरी के मूल बिंदु से, उदाहरणों को सत्यापित लोकल इनपुट और नए एक्सपोर्ट और स्टेजिंग डायरेक्टरी के बाहर बताएं। `$ort_wasm` मूल ONNX Runtime WASM फाइल है। होल-सीसीजी के लिए, `$checkpoint` में टोकेनाइजर फाइलें भी होनी चाहिए।

```sh
python scripts/tree-neural/export_hol_ccg.py "$checkpoint" "$exported"
python scripts/tree-neural/package_models.py hol-ccg "$exported" "$ort_wasm" "$staged" --checkpoint "$checkpoint"

python scripts/tree-neural/export_stanza.py "$stanza_en" "$stanza_exported"
python scripts/tree-neural/package_models.py stanza "$stanza_exported" "$ort_wasm" "$stanza_staged"

python scripts/tree-neural/export_dependency.py "$dependency_en" "$dependency_exported"
python scripts/tree-neural/package_models.py dependency "$dependency_exported" "$ort_wasm" "$dependency_staged"
```

अंग्रेजी निर्भर कार्यकर्ता UDPipe के आउटपुट का उपयोग शब्द सीमाओं, लेम्मा और फॉलबैक के लिए करता है। दो ONNX सत्र एक रो-क्वांटाइज्ड वेक्टर टेबल के साथ साझा करते हैं। वर्कर केवल इस वाक्य के लिए बार बार फैंड करता है, टैगर के XPOS इंडेक्स को पैर्सर वोकेबुलरी में मैप करता है, और एक रूट के साथ अधिकतम स्पैनिंग ट्री डिकोड करता है। [पैक नोटिस](../../../public/resources/tree-dependency-v1/README.md) और [डिकोडर चेक्स](../../../tests/tree-dependency-decoder.test.mjs) के बारे में देखें। ग्राफ, मेटाडेटा, वेक्टर चुन्न और रनटाइम को एक साथ रखें। स्थानीय रूप से वापस लेने के लिए, केवल Offline content में Stanza निर्भरता पैक को हटा दें। अलग रूप से UDPipe पैक काम करता रहता है।

जब कोई सत्यापित पैक इंटीग्रेट किया जाता है, तो उसका अपना रिकॉर्ड और लाइसेंस बनाए रखें। `npm run offline:manifest` और `npm run resources:catalogue` के साथ ऑफलाइन मैनिफेस्ट और रनटाइम कैटेलॉग फिर से जनरेट करें, फिर रेव सेंटेंस और ऑफलाइन एडिटर चेक के बारे में फिर से चलाएं। Stanza और Hol-CCG अलग-अलग सत्यापित लाइब्रेरी डाउनलोड का उपयोग करते हैं। देखें [संसाधन पैकेज](../../../community-content.md#reference-resources) और [नॉन-व्यू रीग्रेशन](../../../tests/tree-nine-form-audit.test.ts)।
