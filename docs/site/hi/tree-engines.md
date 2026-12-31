---
title: "अंग्रेज़ी वाक्यविन्यास के स्थानीय विश्लेषक"
description: "घटक, निर्भरता और CCG वृक्ष के विश्लेषकों की तुलना करें। हर मॉडल की आवश्यक फ़ाइलें और स्वतः चयन का क्रम देखें।"
---

अंग्रेज़ी के निर्भरता वृक्षों के लिए संपादक पहले [Stanza का निर्भरता मॉडल](../../../public/resources/tree-dependency-v1/README.md) और फिर UDPipe आज़माता है। Stanza के दोनों मॉडलों और AJ-BERT के लिए UDPipe ज़रूरी है। इसे इंस्टॉल रहने दें। CCG व्युत्पत्ति के लिए [Hol-CCG](../../../public/resources/tree-hol-ccg-v1/README.md) का उपयोग होता है। अंतर्निहित नियम बिना कोई मॉडल डाउनलोड किए भी काम करते हैं।

## AJ-BERT {#aj-bert}

अंग्रेज़ी के घटक वृक्षों के लिए संपादक [AJ-BERT](../../../public/resources/tree-aj-bert-v1/README.md), [Stanza का घटक मॉडल](../../../public/resources/tree-stanza-v1/README.md) और [Charniak](../../../public/resources/tree-constituency-v1/README.md) में से इसी क्रम में पहला संगत और तैयार मॉडल अपने आप चुनता है। अगर AJ-BERT चुना गया और उससे मान्य विश्लेषण नहीं मिला, तो संपादक उसी वाक्य के लिए Stanza को छोड़कर इंस्टॉल किया हुआ Charniak आज़माता है। ज़रूरत पड़ने पर वह अंतर्निहित नियम लागू करता है। पार्सर बदलने पर मौजूदा वृक्ष बना रहता है।

पार्सर स्थानीय CPU पर विश्लेषण करने के लिए [Kaiyu Yang और Jia Deng के attach-juxtapose मॉडल](https://github.com/princeton-vl/attach-juxtapose-parser) और [Google के BERT एन्कोडर](https://huggingface.co/google-bert/bert-large-uncased) का इस्तेमाल करता है। [मॉडल की सूचनाएँ](../../../public/resources/tree-aj-bert-v1/NOTICE.txt) · [पार्सर का लाइसेंस](../../../public/resources/tree-aj-bert-v1/LICENSE-aj.txt) · [BERT का लाइसेंस](../../../public/resources/tree-aj-bert-v1/LICENSE-bert.txt)

## वृक्ष का लेआउट और संपादन {#tree-layout-and-editing}

एक ही पैरेंट के अंतर्गत नोड का क्रम बदलने और किसी नोड का पैरेंट बदलने की सुविधा [Hierplane](https://github.com/allenai/hierplane) (Apache-2.0) पर आधारित है। वृक्ष के विन्यास के लिए Michael Wong का [JavaScript कार्यान्वयन](https://github.com/stetrevor/non-layered-tidy-tree-layout) इस्तेमाल होता है, जो A.J. van der Ploeg के [सार्वजनिक डोमेन वाले Java एल्गोरिदम](https://github.com/cwi-swat/non-layered-tidy-trees/blob/e84be1bb8cc825fbe16ff000443cb8cf25ce8dd8/treelayout/algorithm/Paper.java#L3-L8) पर आधारित है। [कार्यान्वयन का लाइसेंस](../../../public/licenses/non-layered-tidy-tree-layout@2.0.2/LICENSE)

## UDPipe बिल्ड करना {#building-udpipe}

[UDPipe इंजन](https://github.com/ufal/udpipe/tree/v1.3.1) और [udpipe-wasm](https://github.com/exp-ouroborous/udpipe-wasm/tree/d4cc8b12b2f591c860e74b2e925ebd82dca872b6) से लिया गया [Embind ब्रिज](../../../public/tree-parser/binding.cpp), दोनों [Mozilla Public License](../../../public/tree-parser/LICENSE-engine.txt) के तहत उपलब्ध हैं। वर्कर ऐसा ES मॉड्यूल लोड करता है जिसमें कोड का डायनेमिक मूल्यांकन बंद है।

प्रोजेक्ट की रूट डायरेक्टरी से [बिल्ड स्क्रिप्ट](../../../scripts/build-udpipe.mjs) चलाएँ और निकाले गए सोर्स कोड की डायरेक्टरी का पथ दें। स्क्रिप्ट दोनों फ़ाइलों वाली अस्थायी डायरेक्टरी का पथ दिखाती है। [मॉडल और श्रेय संबंधी जानकारी](../../../public/resources/tree-parser-v1/README.md) अलग से उपलब्ध हैं।

```sh
node scripts/build-udpipe.mjs /path/to/udpipe
```
