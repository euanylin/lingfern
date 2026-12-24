---
title: "अंग्रेज़ी घटक विश्लेषण के लिए AJ-BERT"
description: "ब्राउज़र में AJ-BERT को प्राथमिकता मिलने की शर्तें, मॉडल का स्रोत, रूपांतरण, सत्यापन और डिवाइस पर चलाने की सीमाएँ जानें।"
---

इस मॉडल को लोकल CPU वर्कर में चलाया जाता है। अपने चयन के साथ, संपादक पहले उन डिवाइस पर अंग्रेजी के कंस्टिट्यूएंट ट्री के लिए अपने चयन की कोशिश करता है जहां दोनों AJ-BERT और UDPipe उपलब्ध हों। दूसरे पर्सर का चयन करना आपके इस्तेमाल किए गए संसाधनों और अपने वर्तमान डायग्राम को बनाए रखता है। [पर्सर चयन](../../../public/tree-parser/README.md#aj-bert)

## स्रोत और बदलाव {#sources-and-changes}

- Kaiyu Yang & Jia Deng, [Strongly Incremental Constituency Parsing with Graph Neural Networks](https://github.com/princeton-vl/attach-juxtapose-parser). [PTB BERT · मॉडल चेकपॉइंट](https://huggingface.co/kaiyuy/attach-juxtapose-parser-ptb-bert/tree/2a1f6bcfcb2d30e420cf3bb274a5cb6fb87c1fa4) · BSD-2-Clause. [सोर्स कोड](https://github.com/princeton-vl/attach-juxtapose-parser/blob/main/LICENSE) · वही लाइसेंस. पैक में [copyright, conditions and disclaimer](../../../public/resources/tree-aj-bert-v1/LICENSE-aj.txt) और [notices](../../../public/resources/tree-aj-bert-v1/NOTICE.txt) को बनाए रखें।
- [BERT-large-uncased vocabulary](https://huggingface.co/google-bert/bert-large-uncased) अपनाया गया है। संदर्भ निर्माण मॉडल निर्माण चेकपॉइंट में सम्मिलित है। [Apache License 2.0](../../../public/resources/tree-aj-bert-v1/LICENSE-bert.txt) के संदर्भ में देखें।
- Lingfern ने सभी 24 संदर्भ परतों और शब्द सम्मुखीकरण तालिकाओं को 3-बिट इंडेक्स में बदल दिया, जिसमें प्रत्येक पंक्ति के स्केल के साथ शामिल किया गया है। कार्य टेबल और स्थानीय सम्मुखीकरण 4-बिट इंडेक्स का उपयोग करते हैं। बाइयास और परतों की नॉर्मलाइजेशन में फ्लोटिंग पॉइंट मान बनाए रखे गए हैं। अनुवाद अनप्रयुक्त पूलर और शिक्षण स्टेट को छोड़ता है। ऑफलाइन कैलिब्रेशन में केवल जनरेट किए गए वाक्यों का उपयोग किया जाता है। क्वांटाइजेशन दृष्टिकोण [GPTQ](https://arxiv.org/abs/2210.17323) पर आधारित है।
- ब्राउज़र इम्प्लीमेंटेशन में, NLTK के अनुसार [ट्रीबैंक टोकनाइजेशन](../../../public/tree-parser/hol-ccg-tokenizer-v1.js) तकनीक का उपयोग किया गया है। इसमें लोकल WordPiece एनक्रिप्टर, WebAssembly SIMD, गैरीटी अटैच/जुक्सटैपोज़ निर्णय, एवं कैश्ड ग्राफ प्रोजेक्शन भी शामिल हैं। प्रदर्शित POS टैगों के लिए, [स्वतंत्र रूप से इंस्टॉल किया गया UDPipe मॉडल एवं रनटाइम](../../../public/resources/tree-parser-v1/README.md) का उपयोग किया गया है। [Charniak पैक](../../../public/resources/tree-constituency-v1/README.md) फॉलबैक के लिए वैकल्पिक है। ये पैक अपने अपने शब्द बनाते हैं।

## अखंडता और सीमाएँ {#integrity-and-limitations}

स्रोत चेकपॉइंट SHA-256 है `c5aa6b8959aeca912c67ef9ab9f7f689528ba9b54e7cdc3ba622af2abbf6b016`। वैक्सुलरी शेड एचएसए एचएसए 256 है `07eced375cec144d27c900241f3e339478dec958f92fddbc551f295c992038a3`। पैकेज किए गए पैरामीटरों की संख्या 148,788,404 बाइट है; इन पैरामीटरों का संस्करण SHA-256`82db1da90c167be22f40ee49bc0140639fa91a4eb702cf799f3012891c076f84` है। रनटाइम कैटलॉग, विभिन्न फ़ाइलों की जाँच करता है। वर्जनेड लोडर, स्थापित कैश से नौ शार्डों का उपयोग करता है। यदि वैधता जाँच में विफलता हो जाए, या कोई संसाधन संबंधी समस्या हो, तो स्थानीय विकल्प का उपयोग किया जाता है। केवल सफल इंस्टॉलेशन ही इन्फरेंस के लिए पर्याप्त अंतरिक्ष नहीं बेचता।

इस मॉडल के साथ Penn Treebank का डेटा या मूल्यांकन के वाक्य वितरित नहीं किए जाते। [LDC के संग्रहों](https://www.ldc.upenn.edu/data-management/using/licensing) की शर्तें चेकपॉइंट के लाइसेंस से अलग लागू होती हैं। मॉडल कार्ड प्रशिक्षण डेटा के सभी समझौतों का इतिहास प्रमाणित नहीं कर सकता।
