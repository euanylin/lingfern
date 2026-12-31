---
title: "न्यूरल विश्लेषकों के पैकेज का दोबारा निर्माण"
description: "Stanza और Hol-CCG की आवश्यक फ़ाइलों की तुलना करें। इनपुट तैयार करें और जाँचें कि ब्राउज़र पैकेज दोबारा बनाने पर वही परिणाम मिलते हैं।"
---

अंग्रेज़ी के लिए पार्सर चुनने का तरीका [संपादक की गाइड](../../../docs/structure-tree.md#选择英语离线分析器) में देखें। Stanza के दोनों पैक अलग-अलग काम करते हैं। दोनों और AJ-BERT के लिए UDPipe पैक भी चाहिए। Hol-CCG अपना टोकनाइज़र इस्तेमाल करता है। [स्थानीय शब्द-रचना के शब्दकोश](../../../docs/tree-analyzers.md) इन वाक्य विश्लेषण मॉडलों से अलग हैं।

जिन डिवाइस पर यह चल सकता है, वहाँ अंग्रेज़ी के घटक वृक्ष बनाने के लिए स्वचालित चयन पूरी तरह इंस्टॉल किए गए [AJ-BERT पार्सर](../../../scripts/tree-neural/aj-bert/README.md) को प्राथमिकता देता है। इसका 24 परतों वाला मॉडल सीधे WebAssembly कर्नेल, नौ पैक किए हुए डेटा खंड और अलग से इंस्टॉल किए गए UDPipe का उपयोग करता है। नीचे दिए गए ONNX के निर्देश दूसरे मॉडलों के लिए हैं।

## बिल्ड को हूबहू दोहराने के लिए ज़रूरी इनपुट {#inputs-for-an-exact-rebuild}

- Hol-CCG [निर्धारित स्रोत कोड](https://github.com/ryosuke-yamaki/hol-ccg/tree/0213ca85d2397c5a4fb2c03bc1b20cf1a6283d26), [RoBERTa-base चेकपॉइंट](https://huggingface.co/ryosuke-yamaki/hol-ccg-roberta-base/tree/5d8a7eaeafbc5b91562b2ce1249042627bbf09d4) और मूल मॉडल के ट्रीबैंक नियमों का उपयोग करता है।
- Stanza का घटक विश्लेषण [अंग्रेज़ी मॉडल की तय फ़ाइलों](https://huggingface.co/stanfordnlp/stanza-en/tree/v1.13.0/models) का उपयोग करता है। चेकपॉइंट डायरेक्टरी लोकल `en` मॉडल डायरेक्टरी है जिसमें `constituency/ptb3-revised_charlm.pt`, `pretrain/conll17.pt`, और दोनों `forward_charlm/1billion.pt` और `backward_charlm/1billion.pt` होते हैं।
- Stanza का निर्भरता विश्लेषण [अंग्रेज़ी मॉडल की अलग फ़ाइलें](https://huggingface.co/stanfordnlp/stanza-en/tree/03960e981a2e7e86151a898a8e675d2026cecc73/models) इस्तेमाल करता है। `pos/ewt_nocharlm.pt`, `depparse/ewt_nocharlm.pt` और `pretrain/conll17.pt` को अलग `en` फ़ोल्डर में रखें। [निर्यात स्क्रिप्ट](../../../scripts/tree-neural/export_dependency.py) तीनों फ़ाइलों को लोड करने से पहले उनके SHA-256 हैश जाँचती है।
- Stanza और Hol-CCG की Python निर्भरताएँ अलग-अलग स्थानीय परिवेशों में रखें। मूल मॉडल फ़ाइलें लोड करते समय सिर्फ़ वे तय चेकपॉइंट इस्तेमाल करें जिनका सत्यापन हो चुका है।
- Stanza के दोनों पैक CoNLL 2017 के शब्द वेक्टर इस्तेमाल करते हैं। [इनके उपयोग की शर्तें](../../../public/resources/tree-dependency-v1/README.md#word-vectors-and-noncommercial-use) मॉडल के रिपॉज़िटरी में दिए गए Apache-2.0 के उल्लेख से अलग जाँचें। प्रकाशन से पहले तय उपयोग और वितरण की जाँच [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) की शर्तों के अनुसार करें।
- ब्राउज़र ने पिन किए गए ONNX Runtime Web CPU WASM बिल्ड और Hugging Face टॉकेनाइजर्स का उपयोग किया है। वेंडर किए गए मॉड्यूल `dist/ort.wasm.bundle.min.mjs` और `dist/tokenizers.min.mjs` हैं, जिनके सोर्स-मैप रेफरेंस हटा दिए गए हैं। ONNX Runtime के उसी npm बिल्ड की मूल `dist/ort-wasm-simd-threaded.wasm` फ़ाइल इस्तेमाल करें। पैकेज बनाते समय Node, `scripts/portable-wasm.mjs` चलाकर इनपुट फ़ाइल का हैश जाँचता है और डायग्नोस्टिक संदेशों में बिल्ड पथों को उतनी ही लंबाई के सापेक्ष पथों से बदलता है। निष्पादन योग्य कोड और मॉडल के वज़न अपरिवर्तित रहते हैं।

## तैयारी और जाँच {#stage-and-verify}

हर Python परिवेश अलग बनाएँ। संबंधित फ़ाइल में दिए गए निर्भरता संबंधी प्रतिबंधों का पालन करें।

```sh
# Hol-CCG
python -m pip install -r scripts/tree-neural/requirements/hol-ccg.txt
# Stanza constituency
python -m pip install -r scripts/tree-neural/requirements/stanza-constituency.txt
# Stanza dependency
python -m pip install -r scripts/tree-neural/requirements/stanza-dependency.txt
```

तय किए गए ब्राउज़र पैकेजों की आपस में संगत WASM, बंडल और टोकनाइज़र फ़ाइलें इस्तेमाल करें।

```sh
packages=$(mktemp -d)
xargs npm pack --pack-destination "$packages" < scripts/tree-neural/requirements/browser.txt
printf '%s\n' "$packages"
```

हर एक्सपोर्टर को अलग Python परिवेश में चलाएँ। रिपॉज़िटरी की मूल डायरेक्टरी से उदाहरण चलाते समय जाँची हुई स्थानीय इनपुट फ़ाइलों और ऐप के बाहर एक्सपोर्ट और स्टेजिंग के लिए बनी नई डायरेक्टरियों के पाथ दें। `$ort_wasm` ONNX Runtime की मूल WASM फ़ाइल है। Hol-CCG के लिए `$checkpoint` में टोकनाइज़र की फ़ाइलें भी होनी चाहिए।

Hol-CCG का वर्चुअल परिवेश सक्रिय करें। ऊपर दिए गए सोर्स कोड के तय संस्करण की स्थानीय कॉपी में वह डायरेक्टरी खोजें जिसमें `holccg` पैकेज है। नीचे `PYTHONPATH` में उस डायरेक्टरी का पूरा पाथ दें। एक्सपोर्ट के लिए इस्तेमाल होने वाला Python इंटरप्रेटर पहले जाँचता है कि पैकेज उसी जगह से इम्पोर्ट हो रहा है।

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

अंग्रेज़ी में निर्भरता का विश्लेषण करने वाला Worker शब्द सीमाओं, मूल शब्द रूपों और वैकल्पिक विश्लेषण के लिए UDPipe के मूल आउटपुट का इस्तेमाल करता है। दोनों ONNX सत्र एक ही वेक्टर तालिका इस्तेमाल करते हैं जिसकी हर पंक्ति अलग से क्वांटाइज़ की गई है। Worker सिर्फ़ इस वाक्य के लिए ज़रूरी पंक्तियाँ खोलता है, टैगर के XPOS इंडेक्स को पार्सर की शब्दावली से मिलाता है और एक मूल नोड वाला अधिकतम भार का स्पैनिंग ट्री निकालता है। [पैक की सूचना](../../../public/resources/tree-dependency-v1/README.md) और [डिकोडर की जाँच](../../../tests/tree-dependency-decoder.test.mjs) देखें। ग्राफ़, मेटाडेटा, वेक्टर के खंड और रनटाइम साथ रखें। स्थानीय रूप से पिछली व्यवस्था पर लौटने के लिए ऑफ़लाइन सामग्री में केवल Stanza का निर्भरता पैक हटाएँ। अलग UDPipe पैक काम करता रहेगा।

सत्यापित पैक जोड़ते समय स्रोत और श्रेय वाली README और लाइसेंस फ़ाइलें साथ रखें। `npm run offline:manifest` और `npm run resources:catalogue` से ऑफ़लाइन मैनिफ़ेस्ट और रनटाइम सूची फिर बनाएँ। फिर मूल वाक्यों और ऑफ़लाइन संपादक की जाँच दोहराएँ। लाइब्रेरी से डाउनलोड किए जाने वाले Stanza और Hol-CCG के पैक अलग-अलग सत्यापित होते हैं। [संसाधन पैक](../../../community-content.md#reference-resources) और [नौ तरह के वृक्षों की जाँच](../../../tests/tree-nine-form-audit.test.ts) देखें।
