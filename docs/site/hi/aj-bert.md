---
title: "अंग्रेज़ी घटक विश्लेषण के लिए AJ-BERT"
description: "जानें कि AJ-BERT के लिए किन संसाधनों की ज़रूरत है और डिवाइस की मेमोरी कम होने पर क्या होता है।"
---

संगत फ़ोन, टैबलेट या कंप्यूटर पर AJ-BERT और [UDPipe](../../../public/resources/tree-parser-v1/README.md) इंस्टॉल होने पर स्वचालित चयन अंग्रेज़ी घटक वृक्षों के लिए पहले AJ-BERT आज़माता है। दिखाई देने वाले शब्दभेद टैग UDPipe देता है। विकल्प के तौर पर [Charniak](../../../public/resources/tree-constituency-v1/README.md) भी इंस्टॉल कर सकते हैं। विश्लेषक बदलने से मौजूदा वृक्ष बना रहता है। [विश्लेषक चुनें](../../../public/tree-parser/README.md#aj-bert)

## मॉडल और स्रोत {#sources-and-changes}

विश्लेषण डिवाइस के CPU पर होता है। इसमें Treebank और WordPiece टोकनाइज़ेशन, WebAssembly SIMD और जोड़ने तथा साथ रखने वाले एल्गोरिदम का उपयोग होता है। 24 संदर्भ परतों और शब्द एम्बेडिंग के लिए 3-बिट सूचकांक हैं। कार्य मैट्रिक्स और स्थिति एम्बेडिंग के लिए 4-बिट सूचकांक हैं। बायस और परत सामान्यीकरण के मान फ़्लोटिंग पॉइंट में रहते हैं।

- Kaiyu Yang & Jia Deng · [Strongly Incremental Constituency Parsing with Graph Neural Networks](https://github.com/princeton-vl/attach-juxtapose-parser)
- [PTB BERT](https://huggingface.co/kaiyuy/attach-juxtapose-parser-ptb-bert/tree/2a1f6bcfcb2d30e420cf3bb274a5cb6fb87c1fa4) · [स्रोत कोड](https://github.com/princeton-vl/attach-juxtapose-parser/blob/main/LICENSE) · [BSD-2-Clause](../../../public/resources/tree-aj-bert-v1/LICENSE-aj.txt) · [सूचनाएँ](../../../public/resources/tree-aj-bert-v1/NOTICE.txt)
- [BERT-large-uncased](https://huggingface.co/google-bert/bert-large-uncased) · [Apache-2.0](../../../public/resources/tree-aj-bert-v1/LICENSE-bert.txt) · [GPTQ](https://arxiv.org/abs/2210.17323) · [Treebank](../../../public/tree-parser/hol-ccg-tokenizer-v1.js)

## फ़ाइलों का सत्यापन और सीमाएँ {#integrity-and-limitations}

ब्राउज़र पैरामीटर की नौ फ़ाइलों की अलग-अलग जाँच करता है। ये डिस्क पर 148,788,404 बाइट लेती हैं। मॉडल चलाने के लिए अधिक मेमोरी लग सकती है। जाँच विफल होने पर या डिवाइस पर मॉडल न चल पाने पर संपादक किसी दूसरे स्थानीय विश्लेषक का उपयोग कर सकता है।

- मूल चेकपॉइंट · SHA-256 `c5aa6b8959aeca912c67ef9ab9f7f689528ba9b54e7cdc3ba622af2abbf6b016`
- शब्दावली · SHA-256 `07eced375cec144d27c900241f3e339478dec958f92fddbc551f295c992038a3`
- पैकेज के पैरामीटर · SHA-256 `82db1da90c167be22f40ee49bc0140639fa91a4eb702cf799f3012891c076f84`

कॉपीराइट सूचना, शर्तें और अस्वीकरण पैकेज के साथ रखें। इसमें Penn Treebank का डेटा या मूल्यांकन के वाक्य शामिल नहीं हैं। [LDC](https://www.ldc.upenn.edu/data-management/using/licensing) के कॉर्पस की शर्तें अलग हैं।
