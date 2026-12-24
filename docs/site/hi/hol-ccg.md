---
title: "Hol-CCG से अंग्रेज़ी वाक्यों की व्युत्पत्ति"
description: "CCG विश्लेषण में इस्तेमाल होने वाले RoBERTa एनकोडर और श्रेणी वर्गीकारक के स्रोत, ब्राउज़र में कार्यान्वयन और योगदानकर्ताओं की जानकारी देखें।"
---

वैकल्पिक ब्राउज़र इंजन का मॉडल चेकपॉइंट · [Hol-CCG RoBERTa-base](https://huggingface.co/ryosuke-yamaki/hol-ccg-roberta-base/tree/5d8a7eaeafbc5b91562b2ce1249042627bbf09d4) · Ryosuke Yamaki, Tadahiro Taniguchi & Daichi Mochihashi · MIT. [सोर्स कोड · MIT NOTICE](https://github.com/ryosuke-yamaki/hol-ccg/tree/0213ca85d2397c5a4fb2c03bc1b20cf1a6283d26) · [लाइसेंस](../../../public/licenses/hol-ccg/LICENSE).

Lingfern ONNX में कोडर और स्पैन/कैटेगरी क्लासिफायर के निर्यात करता है और बड़े कोडर मैट्रिक्स के लिए प्रति चैनल साइन्ड 8-बिट स्टोरेज का उपयोग करता है। ब्राउजर पोर्ट किरी और CKY के साथ चेकपॉइंट से एक्सट्रेक्ट किए गए कैटेगरी और ग्रामर स्टैटिस्टिक्स का उपयोग करता है। इस पैकेज में CCGbank के वाक्य नहीं हैं, Boxer कोड, C&C ग्रामर इंजन या नॉन-कॉमर्शियल C&C संसाधन शामिल नहीं हैं। सभी उत्पादित श्रेणियां और उत्पादन विश्लेषण अनुमानित हैं और जांच के लिए प्रस्तावित हैं।

शब्द विभाजन एनएलटीकी के ट्रीबैंक टॉकनाइजर के अनुकूलन करता है (प्रकाश 2001–2026 एनएलटीकी प्रोजेक्ट, एडवर्ड लोपर, माइकल हीलमैन और टॉम एयर्सन)। [एनएलटीकी एपी लाइसेंस](../../../public/licenses/nltk-treebank/LICENSE.txt)। रोबर्टा सबवर्ड टॉकनाइजेशन ह्यूगिंग फेस के [टॉकनाइजर्स.जेसी 0.2.0](https://github.com/huggingface/tokenizers.js) का उपयोग करता है, [एपी-2.0 लाइसेंस](../../../public/licenses/tokenizers@0.2.0/LICENSE)। CPU वेबएसेम्बली इनफरेंस निम्नलिखित का उपयोग करता है: [ONNX Runtime Web 1.31.1](https://registry.npmjs.org/onnxruntime-web/1.31.1), [MIT लाइसेंस](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE) और [तीसरे पक्ष के नोटिस](../../../public/licenses/onnxruntime-web@1.31.1/ThirdPartyNotices.txt).
