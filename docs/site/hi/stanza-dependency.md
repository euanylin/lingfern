---
title: "अंग्रेज़ी निर्भरता विश्लेषण के लिए Stanza संसाधन"
description: "देखें कि Stanza हर शब्द का प्रधान शब्द कैसे चुनता है और शब्द सदिशों पर कौन सी शर्तें लागू होती हैं।"
---

अंग्रेज़ी निर्भरता वृक्षों के लिए स्वचालित चयन पहले Stanza आज़माता है। [UDPipe](../../../public/resources/tree-parser-v1/README.md) शब्दों की सीमाएँ और मूल रूप देता है। EWT टैगर और ग्राफ़ विश्लेषक डिवाइस पर संभावित संबंधों को अंक देते हैं। संपादक एक ही मूल वाले वृक्ष का मूल वाक्य से मिलान करता है।

- [Stanford NLP](https://huggingface.co/stanfordnlp/stanza-en/tree/03960e981a2e7e86151a898a8e675d2026cecc73/models) · [Stanza](https://huggingface.co/stanfordnlp/stanza-en) · [सूचनाएँ](../../../public/licenses/stanza/LICENSE) · [Apache-2.0](https://www.apache.org/licenses/LICENSE-2.0) · [ONNX Runtime Web](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE)

## शब्द सदिश और गैर-व्यावसायिक उपयोग {#word-vectors-and-noncommercial-use}

Stanza के दोनों विश्लेषक CoNLL के अंग्रेज़ी शब्द सदिशों का उपयोग करते हैं। हर 100-आयामी पंक्ति में चिह्न सहित 8-बिट मान और अपना पैमाना है। रूपांतरित सदिशों पर भी [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) लागू है। स्रोत को श्रेय दें, बदलाव बताएँ, केवल गैर-व्यावसायिक उपयोग करें और रूपांतरण इन्हीं शर्तों पर साझा करें।

Filip Ginter, Jan Hajič, Juhani Luotolahti, Milan Straka & Daniel Zeman (2017). [CoNLL 2017 Shared Task – Automatically Annotated Raw Texts and Word Embeddings](https://hdl.handle.net/11234/1-1989). [LINDAT/CLARIN](https://lindat.mff.cuni.cz/repository/xmlui/handle/11234/1-1989) · [Stanza](https://stanfordnlp.github.io/stanza/word_vectors.html)
