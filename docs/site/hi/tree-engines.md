---
title: "Lingfern वृक्ष संपादक और अंग्रेज़ी विश्लेषक"
description: "अंग्रेज़ी के स्थानीय वाक्य विश्लेषकों की तुलना करें और जानें कि उन्हें किन संसाधनों की ज़रूरत है और वे किस क्रम में आज़माए जाते हैं।"
---

अंग्रेजी निर्भर संपादक अपने अपने उपयोग में UDPipe का उपयोग कर सकता है या [Stanza निर्भर पैकेज](../../../public/resources/tree-dependency-v1/README.md) के साथ। [Stanza निर्भर पैकेज](../../../public/resources/tree-stanza-v1/README.md) और डेस्कटॉप AJ-BERT पर्सर दोनों UDPipe का उपयोग करते हैं। इन्हें बदलते समय साझा पैकेज को बनाए रखें। मॉडल डाउनलोड के बिना बिल्ट-इन नियम सभ के लिए उपलब्ध रहते हैं।

## AJ-BERT {#aj-bert}

समर्थित डेस्कटॉप पर, ऑटोमैटिक सेलेक्शन के द्वारा अंग्रेजी कंस्टिट्यूएंट ट्री के लिए AJ-BERT इंस्टॉलेशन को पहला प्राथमिकता दी जाती है। अन्य पैर्सर का उपयोग करने के लिए, एडिटर में उसे सेलेक्ट करें। इस सेटिंग के बदलाव से आपके मौजूदा ट्री को बचाया जाता है। पुराने निर्माण निर्देश [मूल बैक रेकॉर्ड](../../../public/resources/tree-aj-bert-v1/README.md) में, जब पैक तैयार किया गया था, तब उस समय मैनुअल चयन का उल्लेख किया गया था।

पार्सर, [काइयू यांग एवं जिया डेंग के ‘अटैच-जक्सटैपोज़ मॉडल’](https://github.com/princeton-vl/attach-juxtapose-parser) एवं गूगल के [बर्ट एन्क्रिप्टर](https://huggingface.co/google-bert/bert-large-uncased) का उपयोग स्थानीय सीपीयू पर करता है। [रूपांतरण संबंधी जानकारी](../../../public/resources/tree-aj-bert-v1/NOTICE.txt) · [पार्सर लाइसेंस](../../../public/resources/tree-aj-bert-v1/LICENSE-aj.txt) · [बर्ट लाइसेंस](../../../public/resources/tree-aj-bert-v1/LICENSE-bert.txt)

## वृक्ष का लेआउट और संपादन {#tree-layout-and-editing}

प्रारूप एडिटर सभी बच्चों के व्यवस्थापन और एक नोड के माता-पिता के बदलाव के लिए [Hierplane](https://github.com/allenai/hierplane) (Apache-2.0) का उपयोग करता है। लेआउट माइकल वॉंग के [JavaScript पोर्ट](https://github.com/stetrevor/non-layered-tidy-tree-layout) के लिए उपयोग किया गया है, जो A.J. वैं डर प्लोग के [प्रकाशित जावा एल्गोरिथ्म](https://github.com/cwi-swat/non-layered-tidy-trees/blob/e84be1bb8cc825fbe16ff000443cb8cf25ce8dd8/treelayout/algorithm/Paper.java#L3-L8) के लिए उपयोग किया गया है। [पोर्ट लाइसेंस](../../../public/licenses/non-layered-tidy-tree-layout@2.0.2/LICENSE)

## UDPipe बिल्ड करना {#building-udpipe}

UDPipe 1.3.1 एवं Embind ब्रिज, [Mozilla Public License 2.0](../../../public/tree-parser/LICENSE-engine.txt) के तहत वितरित किए गए हैं। [UFAL UDPipe v1.3.1](https://github.com/ufal/udpipe/tree/v1.3.1) से पूरा इंजन स्रोत प्राप्त किया जा सकता है। इसमें शामिल बाइंडिंग विधि, [udpipe-wasm](https://github.com/exp-ouroborous/udpipe-wasm/tree/d4cc8b12b2f591c860e74b2e925ebd82dca872b6) से अपरिवर्तित ही है। Lingfern एक विशिष्ट वर्कर के लिए ES मॉड्यूल के रूप में कंपाइल करता है और डायनामिक जावास्क्रिप्ट अनुलोगन को बंद कर देता है।

एक डायरेक्टरी में जहां `udpipe-1.3.1` स्रोत और [binding.cpp](../../../public/tree-parser/binding.cpp) का एक्सट्रेक्ट किया गया है, 6.0.1, का उपयोग करें:

```sh
make -C udpipe-1.3.1/src_lib_only udpipe.cpp
em++ -Oz -std=c++17 udpipe-1.3.1/src_lib_only/udpipe.cpp binding.cpp -Iudpipe-1.3.1/src_lib_only --bind \
  -s MODULARIZE=1 -s EXPORT_ES6=1 -s EXPORT_NAME=createUDPipe -s ENVIRONMENT=worker \
  -s ALLOW_MEMORY_GROWTH=1 -s MAXIMUM_MEMORY=268435456 -s FORCE_FILESYSTEM=1 -s INVOKE_RUN=0 \
  -s DYNAMIC_EXECUTION=0 -s 'EXPORTED_RUNTIME_METHODS=["FS"]' -o udpipe.js
```

दो आउटपुट को `tree-parser/udpipe-v1.js` और `resources/tree-parser-v1/udpipe.wasm` के रूप में इंस्टॉल करें। [मॉडल और इसका अधिकार](../../../public/resources/tree-parser-v1/README.md) अलग-अलग उपलब्ध हैं।
