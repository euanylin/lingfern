---
title: "Charniak विश्लेषक और अंग्रेज़ी WSJ मॉडल"
description: "हल्के विश्लेषक का उपयोग कब करें और संपादक उसके बनाए वृक्ष की जाँच कैसे करता है।"
---

Charniak डिवाइस पर UDPipe के बिना चलता है। यह BLLIP के पहले चरण और अंग्रेज़ी WSJ मॉडल का उपयोग करता है। पैकेज में दोबारा क्रम तय करने वाला मॉड्यूल या दूसरे मॉडल शामिल नहीं हैं।

संपादक मूल वाक्य से शब्दों का मिलान करता है और सहायक क्रियाओं के पहचाने गए टैग को Penn Treebank के टैग में बदलता है। जहाँ स्थानांतरण का संकेत मिलता है, वहाँ वह मॉडल के वृक्ष में ही उसके चिह्न जोड़ता है। शब्दों का मिलान न हो, वृक्ष की संरचना गलत हो या सहायक क्रिया का टैग तय न हो पाए तो संपादक अंतर्निहित नियमों का इस्तेमाल करता है।

- [BLLIP](https://github.com/BLLIP/bllip-parser/tree/0eb1ed848a7be0f222e23d451d786a6a0ac24e08) · [Kevin Kwok](https://github.com/antimatter15/charniak-emscripten/tree/786e47c7ffdffd67ddaaea43d698f535f39c245c) · [C++](../../../public/tree-parser/charniak-binding.cpp) · [Apache-2.0](../../../public/resources/tree-constituency-v1/LICENSE.txt) · [NOTICE](../../../public/resources/tree-constituency-v1/NOTICE.txt)
- [Emscripten](../../../public/resources/tree-constituency-v1/LICENSE-emscripten.txt) · [musl](../../../public/resources/tree-constituency-v1/LICENSE-musl.txt) · [libc++](../../../public/resources/tree-constituency-v1/LICENSE-libcxx.txt) · [libc++abi](../../../public/resources/tree-constituency-v1/LICENSE-libcxxabi.txt)

`model.bin` · SHA-256 `f4e5a31887832b735dde42c927f0c2163a3cb5f4bcbcacba715c7847e91b739e`
