---
title: "UDPipe से अंग्रेज़ी शब्दभेद और निर्भरता का विश्लेषण"
description: "अंग्रेज़ी UD मॉडल का संस्करण, प्रशिक्षण सामग्री और फ़ाइल की जाँच का तरीका देखें। मॉडल और WebAssembly रनटाइम की लाइसेंस शर्तें जानें।"
---

`english.udpipe` अनुवादित बिना बदलाव के BNOSAC अंग्रेजी UD 2.1 मॉडल `english-ud-2.1-20180111.udpipe` है, जो [bnosac/udpipe.models.ud](https://github.com/bnosac/udpipe.models.ud/tree/1fe8235746b37af642c906c2fb6080cf65013306) से लिया गया है। इसका मॉडल-विशिष्ट लाइसेंस [CC BY-SA 4.0](../../../public/resources/tree-parser-v1/LICENSE-model.txt) है। SHA-256: `20432a6f87b1f258927207b8fbd2dc21ebff9722b381b7a36cef34c8c9a380dc`.

प्रशिक्षण में [Universal Dependencies English](https://github.com/UniversalDependencies/UD_English-EWT) अनुमान (CC BY-SA 4.0) और [fastText Wikipedia शब्द वेक्टर](https://fasttext.cc/docs/en/pretrained-vectors.html) (CC BY-SA 3.0) का उपयोग किया गया है। [मूल प्रशिक्षण योजना](https://github.com/bnosac/udpipe.models.ud/blob/1fe8235746b37af642c906c2fb6080cf65013306/src/english/train.R) के बारे में देखें।

संलग्न वेबएसेम्बली एक्सेक्यूटेबल [UDPipe v1.3.1](https://github.com/ufal/udpipe/tree/v1.3.1), [MPL-2.0](../../../public/resources/tree-parser-v1/LICENSE-engine.txt). [संगत स्रोत और बिल्ड](../../../public/tree-parser/README.md).
