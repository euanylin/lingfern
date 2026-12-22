---
title: "Stanza से अंग्रेज़ी निर्भरता विश्लेषण"
description: "अंग्रेज़ी के निर्भरता विश्लेषण मॉडल और उसके प्रशिक्षण डेटा के स्रोत व लाइसेंस देखें।"
---

इस वैकल्पिक पैक बनाता है [Stanford NLP के अंग्रेजी चेकपॉइंट्स](https://huggingface.co/stanfordnlp/stanza-en/tree/03960e981a2e7e86151a898a8e675d2026cecc73/models) के बारे में Stanza संसाधन v1.15.0 के लिए। [मॉडल रिपोजिटरी](https://huggingface.co/stanfordnlp/stanza-en) में Apache-2.0 का उल्लेख है। [स्टान्जा सूचना](../../../public/licenses/stanza/LICENSE) · [एप लाइसेंस 2.0](https://www.apache.org/licenses/LICENSE-2.0) · [ओएनएक्स रूटाइन वेब 1.31.1](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE)

Lingfern EWT में चर के बिना लैंगिक टैगर और ग्राफ पैर्सर को ONNX में बदलता है, कुछ पैरामीटर के लिए क्वांटाइजेशन करता है और दोनों सत्रों के बीच एक रो-क्वांटाइजेशन वाला CoNLL 2017 अंग्रेजी वेक्टर टेबल साझा करता है। अलग [UDPipe पैकेज](../../../public/resources/tree-parser-v1/README.md) टोकन सीमाओं और लेम्मा की जानकारी प्रदान करता है। एक स्थानीय वर्कर अनुलोग अनुग्रह देता है और संपूर्ण जड़ निर्भरता डेटा डालने के पहले संपूर्ण वाक्य के साथ जोड़ा जाता है। दूर अनुमान आवश्यक नहीं है।

## शब्द वेक्टर और ग़ैर-व्यावसायिक उपयोग {#word-vectors-and-noncommercial-use}

फिलिप गिन्टर, जान हाजीच, जुहानी लुओटोलाह्ती, मिलान स्ट्राका और डेनियल जेमान (2017), [CoNLL 2017 Shared Task – Automatically Annotated Raw Texts and Word Embeddings](https://hdl.handle.net/11234/1-1989), LINDAT/CLARIN। [मूल रेकॉर्ड](https://lindat.mff.cuni.cz/repository/xmlui/handle/11234/1-1989) में एम्बेडिंग्स [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) के लिए निर्देश दिए गए हैं।

अंग्रेजी भाषा संबंधी डेटा, [Stanza’s pretraining resources](https://stanfordnlp.github.io/stanza/word_vectors.html) से प्राप्त किया गया है। Lingfern, शब्दावली एवं 100-आयामी डेटा को “मेटाडेटा” के रूप में संग्रहीत करता है; साथ ही, प्रत्येक पंक्ति संबंधी डेटा को 8-बिट वेक्टरों के रूप में भी संग्रहीत किया जाता है। अनुकूलित एम्बेडिंगों में CC BY-NC-SA 4.0 का उपयोग किया गया है। अपनावाद की ओर अपनावाद के लिए अनुमति दें, संशोधन के लिए उपयोग करें, और अपनावाद के लिए अपनावाद के लिए उपयोग करें। वैकल्पिक Stanza अनुपस्थापन बैक भी CoNLL 2017 अंग्रेजी वेक्टर्स का उपयोग करता है।
