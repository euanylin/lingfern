---
title: "अंग्रेज़ी निर्भरता विश्लेषण के लिए Stanza संसाधन"
description: "EWT टैगर, निर्भरता विश्लेषक और साझा शब्द वेक्टर के स्रोत खोजें। UDPipe की भूमिका और हर घटक का लाइसेंस देखें।"
---

यह वैकल्पिक पैकेज Stanza v1.15.0 के संसाधनों में शामिल [Stanford NLP के अंग्रेज़ी मॉडल](https://huggingface.co/stanfordnlp/stanza-en/tree/03960e981a2e7e86151a898a8e675d2026cecc73/models) इस्तेमाल करता है। [मॉडल रिपॉज़िटरी](https://huggingface.co/stanfordnlp/stanza-en) में Apache-2.0 लाइसेंस दर्ज है। [Stanza की सूचना](../../../public/licenses/stanza/LICENSE), [Apache 2.0 लाइसेंस](https://www.apache.org/licenses/LICENSE-2.0) और [ONNX Runtime Web 1.31.1](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE) भी देखें।

Lingfern, EWT के टैगर और ग्राफ़ पर आधारित निर्भरता विश्लेषक को ONNX में बदलता है और कुछ पैरामीटर का क्वांटाइज़ेशन करता है। दोनों मॉडल अक्षर-स्तरीय भाषा मॉडल के बिना काम करते हैं। ये CoNLL 2017 की अंग्रेज़ी शब्द वेक्टर तालिका साझा करते हैं, जिसकी हर पंक्ति का अलग से क्वांटाइज़ेशन किया जाता है। अलग से इंस्टॉल किया गया [UDPipe पैकेज](../../../public/resources/tree-parser-v1/README.md) टोकन की सीमाएँ और शब्दों के मूल रूप देता है। ब्राउज़र में एक Web Worker संभावित निर्भरता संबंधों को अंक देकर एक मूल नोड वाला वृक्ष चुनता है। फिर संपादक इसका मिलान मूल वाक्य से करता है। मॉडल चलाने के लिए किसी दूरस्थ सर्वर की ज़रूरत नहीं होती।

## शब्द वेक्टर और ग़ैर-व्यावसायिक उपयोग {#word-vectors-and-noncommercial-use}

Filip Ginter, Jan Hajič, Juhani Luotolahti, Milan Straka, Daniel Zeman (2017). [CoNLL 2017 Shared Task – Automatically Annotated Raw Texts and Word Embeddings](https://hdl.handle.net/11234/1-1989). LINDAT/CLARIN. [मूल रिकॉर्ड](https://lindat.mff.cuni.cz/repository/xmlui/handle/11234/1-1989) के अनुसार इन वेक्टर पर [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) लाइसेंस लागू है।

अंग्रेज़ी के शब्द वेक्टर [Stanza के पूर्व-प्रशिक्षण संसाधनों](https://stanfordnlp.github.io/stanza/word_vectors.html) से लिए गए हैं। Lingfern शब्द सूची को मेटाडेटा के रूप में सहेजता है। हर 100-आयामी वेक्टर के लिए चिह्न सहित 8-बिट पूर्णांक और हर पंक्ति के लिए अलग स्केल फ़ैक्टर रखा जाता है। बदले हुए वेक्टर पर भी CC BY-NC-SA 4.0 लागू है। मूल लेखकों को श्रेय दें, बदलावों का उल्लेख करें, केवल गैर-व्यावसायिक उद्देश्यों के लिए उपयोग करें और संशोधित रूप इन्हीं शर्तों पर साझा करें। Stanza का वैकल्पिक घटक विश्लेषण पैकेज भी CoNLL 2017 के इन अंग्रेज़ी शब्द वेक्टर का उपयोग करता है।
