---
title: "Charniak विश्लेषक और अंग्रेज़ी WSJ मॉडल"
description: "BLLIP के पहले चरण के विश्लेषक, शामिल मॉडल के पैरामीटर, ब्राउज़र के लिए किए गए बदलाव और उपयोग की शर्तें देखें।"
---

Lingfern, पहले चरण के चार्नियाक पार्सर का उपयोग करता है; साथ ही, [अपाचे-2.0 बीएलआईपी वितरण](https://github.com/BLLIP/bllip-parser/tree/0eb1ed848a7be0f222e23d451d786a6a0ac24e08) में शामिल अंग्रेजी WSJ मॉडल का भी उपयोग किया जाता है। `first-stage/DATA/EN` में दिए गए मॉडल फाइलें, [ब्राउज़र पोर्ट](https://github.com/antimatter15/charniak-emscripten/tree/786e47c7ffdffd67ddaaea43d698f535f39c245c) में दी गई फाइलों के समान ही हैं। विस्तार से जानने हेतु [Apache-2.0](../../../public/resources/tree-constituency-v1/LICENSE.txt) एवं [NOTICE](../../../public/resources/tree-constituency-v1/NOTICE.txt) देखें। इस पैकेज में बंद बूट स्ट्रीम शामिल है और रीरैंकर या अलग रूप से जारी किए गए मॉडल के बिना है।

ब्राउज़र पोर्ट की ओर से कीविन क्वोक ने बनाया गया है। [संशोधित बंदिंग](../../../public/tree-parser/charniak-binding.cpp) पुराने सैंपल में नुल डिरीफरेंस की समस्या को ठीक करता है और इनपुट ऑब्जेक्ट्स को फ्री कर देता है। जीपीजी कंप्रेस किए गए `model.bin` में अंग्रेजी मॉडल फाइल्स एमस्क्रिप्टन के प्रीलोड लेआउट में मौजूद हैं। शेया-256: `f4e5a31887832b735dde42c927f0c2163a3cb5f4bcbcacba715c7847e91b739e`। चलने वाले सूचनाएं: [Emscripten](../../../public/resources/tree-constituency-v1/LICENSE-emscripten.txt), [musl](../../../public/resources/tree-constituency-v1/LICENSE-musl.txt), [libc++](../../../public/resources/tree-constituency-v1/LICENSE-libcxx.txt), [libc++abi](../../../public/resources/tree-constituency-v1/LICENSE-libcxxabi.txt).

विकल्पात्मक पैकेज एक समान-ओरिजिन वेब वर्कर में चलता है। एडिटर मूल शब्दों को मॉडल टीयर से जांचता है और पहचाने गए सहायक टैग्स को पेन-स्टाइल POS लेबल में बदल देता है। अस्पष्ट सहायक टैग्स या गलत या बदले गए टेक्स्ट के लिए नियम का उपयोग किया जाता है। जब नियम गति के निशान पाते हैं, तो संपादक उस विश्लेषण को बनता रहता है। अन्य पेड़ के प्रस्तुत करने वाले अपने निर्माण रूट होते हैं।

Emscripten 6.0.1, से बंधित ब्राउज़र पोर्ट को अनपैक करें और `port` को उसके अवमूल रूप में सेट करें। Lingfern के मूल डायरेक्टरी से:

```sh
src="$port/first-stage/PARSE"
printf '%s\n' 'extern "C" void progress_indicator(int, int) {}' > /tmp/charniak-progress.cpp
sources=$(sed -n '/^COMMON_OBJS =/,/^PARSEANDEVAL_OBJS/p' "$src/Makefile" |
  sed -nE 's/^[[:space:]]*([A-Za-z]+)\.o.*/\1.C/p')
(
  cd "$src"
  em++ -std=c++14 -O2 $sources "$OLDPWD/public/tree-parser/charniak-binding.cpp" /tmp/charniak-progress.cpp -I. --no-entry \
    -s DYNAMIC_EXECUTION=0 -s MODULARIZE=1 -s EXPORT_ES6=1 -s ENVIRONMENT=web,worker,node \
    -s INITIAL_MEMORY=134217728 -s ALLOW_MEMORY_GROWTH=1 -s MAXIMUM_MEMORY=201326592 \
    -s 'EXPORTED_FUNCTIONS=["_load_model","_parse_sentence","_set_nth"]' -s 'EXPORTED_RUNTIME_METHODS=["cwrap","HEAPU8"]' \
    --preload-file '../DATA/EN@/model' -o /tmp/parser.mjs
)
gzip -n -c /tmp/parser.data > model.bin
```

`parser.mjs` को `/tree-parser/charniak-v1.js` के रूप में इंस्टॉल करें और `parser.wasm` और `model.bin` को इस रिसोर्स डायरेक्टरी में रखें।
