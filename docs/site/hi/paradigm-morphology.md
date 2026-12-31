---
title: "रूपावली की सहायता से शब्दरूपों का विश्लेषण"
description: "जर्मन, रूसी, पोलिश, हंगेरियन और फ़िनिश की रूप तालिकाओं के स्रोत और शब्दरूप से आधार पहचानने की सीमाएँ देखें।"
---

Lingfern `content/morphology-{de,ru,pl,hu,fi}.json` में दिए गए अनुकूलित शब्दकोशों, `content/morphology-paradigm-profiles.json` में दी गई वर्णों की गिनती और मूल स्रोतों से ली गई परीक्षण प्रविष्टियों को [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/) के तहत वितरित करता है। आप [लाइसेंस का पूरा पाठ](../../../public/ipa/CC-BY-SA-3.0.txt) ऑफ़लाइन पढ़ सकते हैं। नीचे दी गई परियोजनाओं, उनके योगदानकर्ताओं और Lingfern के योगदानकर्ताओं को श्रेय दें और अपने बदलावों का उल्लेख करें। अनुकूलित डेटा पर लागू शेयर-अलाइक (समान शर्तों पर साझाकरण) की शर्तें बनाए रखें।

## स्रोत {#sources}

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/)। Lingfern [इन फ़ाइलों](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a) का उपयोग जर्मन, रूसी, पोलिश, हंगेरियाई और फ़िनिश में व्युत्पत्ति के लिए तथा रूसी, हंगेरियाई और फ़िनिश में रूपसाधन के लिए करता है। योगदान देने वाले Wiktionary संपादकों को श्रेय दें।
- Khuyagbaatar Batsuren · [SIGMORPHON 2022 shared task team](https://aclanthology.org/2022.sigmorphon-1.11/)। [रूसी और हंगेरियाई शब्द स्तर के ट्रेनिंग सेट](https://github.com/sigmorphon/2022SegmentationST/tree/ac161e1107e423577e922b05f8c43c6ebad6722a/data) में बिंदु विभाजन के साबित करने और सटीक संयुक्त शब्द जोड़े उपलब्ध हैं। विकास और टेस्ट लेबल केवल वैकल्पिक तुलना कमांड के लिए उपयोग किए जाते हैं।
- [UniMorph परियोजना](https://unimorph.github.io/) और उसके योगदानकर्ता। [जर्मन](https://github.com/unimorph/deu/tree/d226d2112d3490d8f04ece10d4538123d4297a39) और [हंगेरियाई](https://github.com/unimorph/hun/tree/20d5e04211bbab3dd689c99637356a8eab7c5fd7) डेटा के लिए अंग्रेज़ी Wiktionary को श्रेय दिया गया है। हंगेरियाई डेटा का रूपांतरण Christo Kirov, Ryan Cotterell और Khuyagbaatar Batsuren ने किया और सत्यापन Judit Ács और Gábor Bella ने किया। [रूसी](https://github.com/unimorph/rus/tree/50dcabfd0a04bd4d187ffb0d5cdd54af94863dec) और [फ़िनिश](https://github.com/unimorph/fin/tree/fe0a2707244ed2ce2fe5d92a4a57c92271b32e1f) डेटा में Wikipedia के योगदानकर्ताओं को श्रेय दिया गया है।
- [UniMorph Polish](https://github.com/unimorph/pol/tree/021f30fde6529be8433ec2f0e41b062f1c694c4c) · `pol.xz` · [Słownik gramatyczny języka polskiego (SGJP)](https://sgjp.pl/). लेखक · Marcin Woliński, Zygmunt Saloni, Robert Wołosz, Włodzimierz Gruszczyński, Danuta Skowrońska & Zbigniew Bronk. UniMorph में रूपांतरण · Witold Kieraś. Saloni et al., *Słownik gramatyczny języka polskiego*, तीसरा संस्करण (2015). Woliński & Kieraś, *The On-Line Version of Grammatical Dictionary of Polish* (LREC 2016). विक्षनरी की अलग फ़ाइल `pol` सिर्फ़ तुलना के लिए है।
- द्वारा अविनाश बोजनापली के [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs) पर आधारित है। मूल [MIT नोटिस](../../../public/licenses/english-morphology/Crosstem-MIT.txt) का अनुपस्थापन अपनाया गया है।

## बदलाव और सीमाएँ {#modifications-and-limits}

Lingfern वर्तनी को NFC में सामान्यीकृत करता है। इसमें एकल शब्द, प्रकार सहित व्युत्पत्तियाँ, विशेषताओं के समूह और हर मूल शब्द के प्रमाणित बदलाव सुरक्षित रहते हैं। कंपाइलर दोहराई गई पंक्तियाँ और असमर्थित बहुशब्दीय व नकारात्मक रूपावलियाँ हटाता है। समान बदलावों को एक साथ रखकर हर शब्दकोश अलग संपीड़ित करता है। वर्णों की आवृत्ति से केवल लैटिन लिपि के शब्दों में खोज का क्रम तय होता है। अनुमानित समास, उत्पादक नियमों से बने विस्तार और प्रतिस्पर्धी विश्लेषण अनिश्चित चिह्नित होते हैं।

- जर्मन में खोज के दौरान बड़े और छोटे अक्षरों का भेद नहीं होता। कंपाइलर क्रिया के अनंत रूप से अलग हो सकने वाले उपसर्ग वापस जोड़ता है और अधूरे समास हटाता है। -e वाले अब भी प्रचलित संप्रदान कारक के रूपों के साथ आधुनिक प्रत्ययरहित रूप भी शामिल होते हैं। विश्लेषक जोड़ने वाले तत्व को कारक प्रत्यय से अलग पहचानता है और शब्दाधार के दोनों ओर लगने वाले कृदंत चिह्न को भी समझता है।
- रूसी में ё के दो बिंदु छूटने पर е से भी खोज हो सकती है। कंपाइलर शब्द के अंत के कठोरता चिह्न को आधुनिक वर्तनी के अनुरूप करता है। अलग-अलग स्रोतों से कमियाँ भरता है और भूतकालिक कृदंतों को दोहराने वाले अधूरे काल लेबल हटाता है। अलग से प्रमाणित समापिका क्रिया के बाद निजवाचक प्रत्यय लग सकता है। समास बनाने वाली संज्ञाओं के पूरे रूप और जोड़ने वाले о या е के दोनों ओर दिखने वाले शब्दाधार सुरक्षित रहते हैं। जाँचे हुए प्रतिस्थानी रूप अलग दिए जाते हैं।
- पोलिश में मध्यम पुरुष के -sz वाले रूप को एकवचन और -cie वाले को बहुवचन चिह्नित किया जाता है। पूर्ण पक्ष की क्रियाओं के एकशब्दीय अभूतकालिक रूपों को भविष्यत् काल मिलता है। सकारात्मक कृदंत और क्रियार्थक संज्ञाएँ अपनी विभक्तियाँ बनाए रखते हैं। अंत में NEG लेबल के बिना आए नकारात्मक कर्तृवाचक कृदंत हटा दिए जाते हैं।
- हंगेरियन में स्वामित्व चिह्न के बाद कारक चिह्न वाले प्रमाणित रूप इस्तेमाल होते हैं। इनमें ध्वनि-समीकरण से बदले प्रत्यय भी शामिल हैं। फ़िनिश में कारक चिह्न स्वामित्व चिह्न से पहले आ सकता है और आश्रित अव्ययों की शृंखला सीमित होती है। कंपाइलर उन उदाहरणों को हटाता है जिनमें स्वामित्व या कारक चिह्न वाले रूपों को नए मूल शब्द माना गया है। फ़िनिश के चुने हुए रूप-परिवर्तन वर्ग käsi, vuosi, kieli, päivä और sade पर भी लागू होते हैं। -aja/-äjä और -ija/-ijä वाली कर्तृवाचक संज्ञाओं के वर्ग अलग हैं।
- `scripts/morphology-supplements.mjs` में अतिरिक्त रूपावलियाँ, प्रकार के अनुसार सुधार और कम प्राथमिकता वाले संबंध दिए गए हैं। ये विश्लेषण अकेले शब्दों के कुछ संभावित अर्थों और रूपों तक सीमित हैं। रूढ़ अर्थ, बोलियाँ, नाम, दुर्लभ समास और बहुत उत्पादक नियमों से बने रूपों का विश्लेषण ख़ुद करना पड़ सकता है।

## बिल्ड दोहराना {#reproduction}

प्रोजेक्ट के Node.js परिवेश और निर्भरताओं के साथ `xz` कमांड का उपयोग करें। फ़ाइलों के नाम, स्रोत के URL और SHA-256 मान `scripts/morphology-paradigms-sources.json` में दिए गए हैं। कंपाइलर 16 फ़ाइलें पढ़ता है। MorphyNet से पाँच व्युत्पत्ति तालिकाएँ और रूसी, हंगेरियाई और फ़िनिश की तीन रूप-परिवर्तन तालिकाएँ लें। साथ में SIGMORPHON की दो प्रशिक्षण फ़ाइलें और UniMorph की छह फ़ाइलें (`deu`, `rus`, `pol.xz`, `hun`, `fin.1`, `fin.2`) रखें। रूसी ZIP और पोलिश XZ का नाम और संपीड़ित रूप ज्यों का त्यों रखें।

```sh
node --max-old-space-size=4500 scripts/morphology-paradigms.mjs /path/to/files --check
node scripts/morphology-paradigms-benchmark.mjs --check
node scripts/morphology-paradigms-benchmark.mjs --review --check
node scripts/morphology-paradigms-benchmark.mjs --evaluation
node scripts/morphology-paradigms-benchmark.mjs --index
node scripts/morphology-paradigms-benchmark.mjs --projections
node scripts/morphology-paradigms-benchmark.mjs ru /path/to/files/rus.word.test.gold.tsv
node scripts/morphology-paradigms-benchmark.mjs hu /path/to/files/hun.word.test.gold.tsv
node scripts/morphology-paradigms-benchmark.mjs de /path/to/files/deu.inflectional.v1.tsv
node scripts/morphology-paradigms-benchmark.mjs pl /path/to/files/pol
```

शब्दकोश और खोज प्रोफ़ाइल दोबारा बनाने के लिए `--check` हटाएँ। सामान्य बिल्ड और स्थानीय विश्लेषण के लिए स्रोत रिपॉज़िटरी से जुड़ने की ज़रूरत नहीं है।

हर भाषा में प्रतिगमन जाँच, समीक्षा और निदान के लिए अलग-अलग शब्दों को चिह्नित किया गया है। समीक्षा से ऐसे रूप हटाए गए हैं जिनके कई कारक संभव हैं और ऐसे समस्त शब्द भी जिनके घटकों की सीमाएँ चिह्नित नहीं हैं। बिना छाँटे नमूने में ये निदान के लिए रखे गए हैं। SIGMORPHON से केवल पत्ती नोड का क्रम जाँचा जाता है। इससे आंतरिक संबंधों, शब्दवर्ग या रूप-परिवर्तन की पुष्टि नहीं होती। जर्मन के लिए MorphyNet और पोलिश के लिए UniMorph की अलग फ़ाइलों से मूल शब्दरूप, वर्तनी, कारक और वचन के आधार पर संज्ञाओं का मिलान होता है। स्रोतों में कुछ डेटा साझा है।
