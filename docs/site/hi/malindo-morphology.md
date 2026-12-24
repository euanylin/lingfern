---
title: "मलय और इंडोनेशियाई के रूपात्मक शब्दकोश"
description: "MALINDO Morph और Wordnet Bahasa का डेटा मिलाने की विधि और प्रत्यय, पुनरुक्ति व एक से अधिक अर्थ वाले शब्दरूपों के विश्लेषण की सीमाएँ समझें।"
---

Lingfern के योगदानवाले ने `content/morphology-malindo.json` में साझा किए गए शब्दकोश को नीचे दिए गए स्रोतों से समायोजित किया है। समायोजित डेटा [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) में उपलब्ध है, जिसके लिए [पूरा शर्तें](../../../public/licenses/lingfern/CC-BY-4.0.txt) और जोड़े गए बाहुल शब्दकोश के कॉपीराइट और अनुमति दिए गए हैं। इन क्रेडिट्स को बचाए रखें, संशोधनों की पहचान करें और वितरण के समय लागू नोटिस जोड़ें।

## स्रोत और बदलाव {#sources-and-changes}

- [MALINDO Morph · 2024](https://github.com/matbahasa/MALINDO_Morph/tree/e3ab07c435343d39d6ab3cb87cd9ba57c27f49d3), Hiroki Nomoto, Hannah Choi, David Moeljadi & Francis Bond. [परियोजना के दस्तावेज़ और लाइसेंस का विवरण · CC BY 4.0](https://github.com/matbahasa/MALINDO_Morph/blob/e3ab07c435343d39d6ab3cb87cd9ba57c27f49d3/readme.md). Nomoto et al. (2018), *MALINDO Morph*. Nomoto (2020), [Towards genuine stemming and lemmatization in Malay/Indonesian](https://www.anlp.jp/proceedings/annual_meeting/2020/pdf_dir/F4-3.pdf).
- [Wordnet बाहासा](https://github.com/omwn/omw-data/tree/406bf83b3c507a3d1f26e88252d5d66893fd36bf/wns/msa) Open Multilingual Wordnet से। Copyright 2011–2015 Francis Bond और उपलब्धकर्ताओं के द्वारा। [मूल MIT नोटिस](../../../public/licenses/malindo-morphology/Wordnet-Bahasa-MIT.txt) में सभी कॉपीराइट होल्डर्स की सूची दी गई है। इंडोनेशियाई और स्टैंडर्ड मलेय लेमा फील्ड्स, भाषा सदस्यता और भाषा के भाग के लिए अलग-अलग सबूत प्रदान करते हैं। परिभाषाएँ निकाल दी गई हैं।
- Lingfern Kamus, Leipzig, Frogstory-David और Melayu-Standard-Lisan से चेक किए गए MALINDO श्रृंखलाओं (`cc` और `ec`) का चयन करता है। यह विराम और समर्थित विश्लेषणों को फिल्टर करता है, दो शब्दकोशों के साथ रूप और परिवारों के मेल करता है, लिखावट और श्रेणी नियमों का उपयोग करता है, हर पथ की सतह पर वापस बनाया जाता है, एक ही पथ के लिए जोड़े जाते हैं और फिर नतीजा संक्षिप्त किया जाता है। स्रोत ID, पथ के लिए सबूत की पहचान करते हैं। एक आइडी किसी बनाए गए रूप के सक्रिय रूप या उसके अधिकारी घर के लिए संदर्भ दे सकता है।
- एक अनुपस्थापन शब्द को एक बेस रूप और एक पासिव के लिए लाइसेंस दिया जा सकता है। कुछ उत्पादक अंतों को दो भाषाओं में लिस्ट के बाद निम्न विश्वास के साथ बनाया जाता है। जाने वाले शब्दों और लगाए गए विशेष विचार या विशेषक के नियमित दोहराव ज्ञात अपने लाइसेंस वाले होस्ट के साथ जांच के समय पर जांचे जाते हैं। Lingfern निकाले गए पेड़, क्रम, लिखावट के बदलाव, भाषा प्रीफरेंस और व्याख्याएं प्रदान करता है। अधिकांश लिखावट, शब्दार्थ बनाए गए रूप, बोली भाषा, अपूर्ण शब्दकोश और अनिश्चित जोड़ के लिए हाथ से चयन करना आवश्यक हो सकता है।

## ऑफ़लाइन दोबारा बिल्ड करना {#offline-rebuild}

प्रोजेक्ट में तय किए गए Node.js के संस्करण का इस्तेमाल करें। `scripts/morphology-malindo-sources.json` में दिए गए यूआरएल से `malindo_dic_2024.tsv`, `wn-data-ind.tab` और `wn-data-zsm.tab` डाउनलोड करें। नाम और सामग्री बदले बिना तीनों फ़ाइलें एक ही फ़ोल्डर में रखें। रिपॉज़िटरी की मूल डायरेक्टरी में `node scripts/morphology-malindo.mjs /path/to/files --check` चलाएँ। कमांड में उस फ़ोल्डर का पथ दें। इससे हैश की जाँच होती है और दोबारा बनी फ़ाइल का बाइट दर बाइट मिलान रिपॉज़िटरी की फ़ाइल से होता है। पैकेज दोबारा बनाने के लिए `--check` हटा दें। संकलन और विश्लेषण दोनों ऑफ़लाइन होते हैं।

वैकल्पिक बाहरी मूल्यांकन के लिए एनोटेट किया गया डेटा · [UniMorph Indonesian](https://github.com/unimorph/ind) · Clara Vania, Totok Suhardijanto & Zahroh Nuriah. इस डेटा का इस्तेमाल बिल्ड में नहीं होता और यह वितरित शब्दकोश का हिस्सा नहीं है।
