---
title: "मलय और इंडोनेशियाई के रूपात्मक शब्दकोश"
description: "MALINDO Morph और Wordnet Bahasa का डेटा मिलाने की विधि और प्रत्यय, पुनरुक्ति व एक से अधिक अर्थ वाले शब्दरूपों के विश्लेषण की सीमाएँ समझें।"
---

Lingfern के योगदानकर्ताओं ने नीचे दिए गए स्रोतों से `content/morphology-malindo.json` में साझा शब्दकोश तैयार किया है। अनुकूलित डेटा [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) के तहत उपलब्ध है। इसके साथ [लाइसेंस की पूरी शर्तें](../../../public/licenses/lingfern/CC-BY-4.0.txt) और Wordnet Bahasa के कॉपीराइट और अनुमति की सूचना दी गई है। दोबारा बाँटते समय श्रेय बनाए रखें, किए गए बदलाव बताएँ और लागू सूचनाएँ शामिल करें।

## स्रोत और बदलाव {#sources-and-changes}

- [MALINDO Morph · 2024](https://github.com/matbahasa/MALINDO_Morph/tree/e3ab07c435343d39d6ab3cb87cd9ba57c27f49d3), Hiroki Nomoto, Hannah Choi, David Moeljadi & Francis Bond. [परियोजना के दस्तावेज़ और लाइसेंस का विवरण · CC BY 4.0](https://github.com/matbahasa/MALINDO_Morph/blob/e3ab07c435343d39d6ab3cb87cd9ba57c27f49d3/readme.md). Nomoto et al. (2018), *MALINDO Morph*. Nomoto (2020), [Towards genuine stemming and lemmatization in Malay/Indonesian](https://www.anlp.jp/proceedings/annual_meeting/2020/pdf_dir/F4-3.pdf).
- [Wordnet बाहासा](https://github.com/omwn/omw-data/tree/406bf83b3c507a3d1f26e88252d5d66893fd36bf/wns/msa) Open Multilingual Wordnet से। Copyright 2011–2015 Francis Bond और उपलब्धकर्ताओं के द्वारा। [मूल MIT नोटिस](../../../public/licenses/malindo-morphology/Wordnet-Bahasa-MIT.txt) में सभी कॉपीराइट होल्डर्स की सूची दी गई है। इंडोनेशियाई और स्टैंडर्ड मलेय लेमा फील्ड्स, भाषा सदस्यता और भाषा के भाग के लिए अलग-अलग सबूत प्रदान करते हैं। परिभाषाएँ निकाल दी गई हैं।
- Lingfern में Kamus, Leipzig, Frogstory-David और Melayu-Standard-Lisan से MALINDO की जाँची हुई पंक्तियाँ (`cc` और `ec`) चुनी जाती हैं। वर्तनी और समर्थित विश्लेषण छाँटकर शब्दरूपों और शब्द-परिवारों का मिलान दोनों शब्दकोशों से करता है। फिर वर्तनी और शब्दभेद के नियम लागू होते हैं। हर पथ से लिखित रूप दोबारा बनाकर उसकी जाँच होती है। एक जैसे पथ मिलाकर डेटा संपीड़ित होता है। स्रोत की पहचान कर्तृवाच्य रूप या नए रूप के आधार की ओर संकेत कर सकती है।
- सकर्मक क्रिया के आधार से प्रत्ययरहित रूप और कर्मवाच्य दोनों बन सकते हैं। दोनों भाषाओं के कुछ उत्पादक प्रत्यय कम विश्वास के साथ रखे जाते हैं। खोज के समय परिचित संज्ञाओं की नियमित पुनरुक्ति और सर्वनाम या निपात के जुड़ने की जाँच मान्य आधार से की जाती है। Lingfern वृक्ष, क्रम, वर्तनी के बदलाव, भाषा की प्राथमिकता और व्याख्या तय करता है। समान वर्तनी, रूढ़ रूप, बोलचाल, अधूरी शब्दसूची या अस्पष्ट जुड़ाव के कारण ख़ुद चयन करना पड़ सकता है।

## ऑफ़लाइन दोबारा बिल्ड करना {#offline-rebuild}

प्रोजेक्ट में तय किए गए Node.js के संस्करण का इस्तेमाल करें। `scripts/morphology-malindo-sources.json` में दिए गए यूआरएल से `malindo_dic_2024.tsv`, `wn-data-ind.tab` और `wn-data-zsm.tab` डाउनलोड करें। नाम और सामग्री बदले बिना तीनों फ़ाइलें एक ही फ़ोल्डर में रखें। रिपॉज़िटरी की मूल डायरेक्टरी में `node scripts/morphology-malindo.mjs /path/to/files --check` चलाएँ। कमांड में उस फ़ोल्डर का पथ दें। इससे हैश की जाँच होती है और दोबारा बनी फ़ाइल का बाइट दर बाइट मिलान रिपॉज़िटरी की फ़ाइल से होता है। पैकेज दोबारा बनाने के लिए `--check` हटा दें। संकलन और विश्लेषण दोनों ऑफ़लाइन होते हैं।

वैकल्पिक बाहरी मूल्यांकन के लिए एनोटेट किया गया डेटा · [UniMorph Indonesian](https://github.com/unimorph/ind) · Clara Vania, Totok Suhardijanto & Zahroh Nuriah. इस डेटा का इस्तेमाल बिल्ड में नहीं होता और यह वितरित शब्दकोश का हिस्सा नहीं है।
