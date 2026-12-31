---
title: "अंग्रेज़ी घटक वृक्षों के लिए Stanza मॉडल"
description: "जानें कि Stanza शब्दों को पदबंधों में कैसे बाँटता है और शब्दभेद के टैग कौन सा मॉडल देता है।"
---

शब्दों की सीमाओं और Penn Treebank के शब्दभेद टैग के लिए [UDPipe](../../../public/resources/tree-parser-v1/README.md) भी इंस्टॉल करें। Stanza शब्दों को पदबंधों में बाँटता है और स्थानांतरण के संबंध या चिह्न नहीं जोड़ता। संपादक मूल वाक्य से शब्दों का मिलान करता है और जहाँ स्थानांतरण का संकेत मिलता है, वहाँ मॉडल के वृक्ष में ही उसके चिह्न जोड़ता है। विश्लेषण जाँच में विफल हो तो संपादक इंस्टॉल किया हुआ Charniak आज़माता है और ज़रूरत पड़ने पर अंतर्निहित नियम लागू करता है।

डिवाइस का CPU, PTB3-revised चेकपॉइंट, 1billion के दो वर्ण मॉडल और CoNLL के अंग्रेज़ी शब्द सदिशों की 2,50,000 प्रविष्टियाँ इस्तेमाल करता है। ONNX के कुछ भार चिह्न सहित 8-बिट पूर्णांकों में हैं। विश्लेषण Stanza के इन-ऑर्डर संक्रमण नियमों का पालन करता है।

- [Stanford NLP](https://huggingface.co/stanfordnlp/stanza-en/tree/v1.13.0/models) · [Apache-2.0](../../../public/licenses/stanza/LICENSE)
- [CoNLL शब्द सदिश](../../../public/resources/tree-dependency-v1/README.md#word-vectors-and-noncommercial-use) · CC BY-NC-SA 4.0
- [ONNX Runtime Web](https://registry.npmjs.org/onnxruntime-web/1.31.1) · [MIT](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE) · [सूचनाएँ](../../../public/licenses/onnxruntime-web@1.31.1/ThirdPartyNotices.txt)
