---
title: "इतालवी, स्पेनी और पुर्तगाली शब्दों की संरचना"
description: "तीनों भाषाओं की व्युत्पत्ति और रूप परिवर्तन के स्रोतों की तुलना करें। वर्तनी, अनियमित रूपों और आश्रित सर्वनामों का विश्लेषण समझें।"
---

Lingfern `content/morphology-{it,es,pt}.json` में दिए गए अनुकूलित शब्दकोशों और `content/morphology-profiles.json` में दी गई वर्णों की गिनती को [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/) के तहत वितरित करता है। आप [लाइसेंस का पूरा पाठ](../../../public/ipa/CC-BY-SA-3.0.txt) ऑफ़लाइन पढ़ सकते हैं। मूल परियोजनाओं, उनके योगदानकर्ताओं और Wiktionary, Wikipedia तथा Lingfern के योगदानकर्ताओं को श्रेय दें और अपने बदलावों का उल्लेख करें। अनुकूलित डेटा पर लागू शेयर-अलाइक (समान शर्तों पर साझाकरण) की शर्तें बनाए रखें।

## स्रोत और बदलाव {#sources-and-changes}

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/)। [इतालवी](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/ita), [स्पेनिश](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/spa) और [पुर्तगाली](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/por) की व्युत्पत्ति और रूपसाधन फ़ाइलों में Wiktionary से प्राप्त मूल और व्युत्पन्न शब्दों के जोड़े, श्रेणियाँ, उपसर्ग, प्रत्यय और शब्दरूप हैं। [स्रोत लाइसेंस](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license)।
- [UniMorph](https://unimorph.github.io/) के योगदानकर्ता। Lingfern [इतालवी](https://github.com/unimorph/ita/blob/fa2cc6ce173643e748bd8f4162709365bdc98805/README.md), [स्पेनिश](https://github.com/unimorph/spa/blob/b9655efb0e5ce0f99809badaa7f4e93017ab8430/README.md) और [पुर्तगाली](https://github.com/unimorph/por/blob/fc2778e08e2da476d9d2f27f15f218b1cbb25ad5/README.md) की क्रिया-रूप तालिकाओं से छूटे हुए रूप भरता है। हर लिंक पर योगदानकर्ताओं का श्रेय और CC BY-SA 3.0 की शर्तें दी गई हैं।
- Khuyagbaatar Batsuren और [SIGMORPHON 2022 के साझा कार्य की टीम](https://aclanthology.org/2022.sigmorphon-1.11/)। [इतालवी](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/ita.word.train.tsv) और [स्पेनिश](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/spa.word.train.tsv) की प्रशिक्षण फ़ाइलों से पूरे शब्दों और रूपिमों की सीमाओं की जानकारी मिलती है। इनमें इतालवी के संभावित समस्त शब्द भी हैं। [मूल स्रोतों का लाइसेंस और श्रेय](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license)। पुर्तगाली के लिए SIGMORPHON डेटा का इस्तेमाल नहीं होता।
- जनक नोड ढूँढने के लिए इस्तेमाल होने वाली साझा चौड़ाई-प्रथम खोज Avinash Bhojanapalli के [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs) से अनुकूलित है। कोड के साथ [MIT लाइसेंस की सूचना](../../../public/licenses/english-morphology/Crosstem-MIT.txt) भी दी गई है।

Lingfern यूनिकोड पाठ को सामान्यीकृत करता है, विशेषताओं के समूहों का मिलान करता है और असंगत श्रेणियों तथा अस्पष्ट शब्द-युग्मों को हटाता है। कुछ वर्तनी विकल्प और अनियमित रूप जोड़ने के बाद उलटे जा सकने वाले नियमों को मूल शब्द के अनुसार बाँटता है। शब्दकोशों में लगातार तीन वर्णों के समूहों की आवृत्ति के स्तर स्थानीय खोज का क्रम तय करते हैं। यह क्रम अनुमान पर आधारित है। एक से अधिक या अनुमानित विश्लेषण मिलने पर सुधार की ज़रूरत पड़ सकती है।

कुछ नियमों के लिए नीचे दिए गए व्याकरण संदर्भ आधार हैं। कोई अतिरिक्त तालिका या रिकॉर्डिंग शामिल नहीं है।

- इतालवी कृदंतों के अन्वय के लिए [Treccani का विवरण](https://www.treccani.it/enciclopedia/participio_%28La-grammatica-italiana%29/) और सहायक क्रियाओं व संयुक्त सर्वनामों के लिए [Zanichelli](https://staticmy.zanichelli.it/catalogo/assets/a03.9788808128300.pdf#page=24), [Collins](https://www.collinsdictionary.com/it/coniugazione/italiano/avere) और [Treccani](https://www.treccani.it/enciclopedia/pronomi-personali_%28La-grammatica-italiana%29/) आधार हैं।
- स्पेनी क्रिया के अंत में सर्वनाम जुड़ने पर बलाघात का चिह्न [RAE की वर्तनी मार्गदर्शिका](https://www.rae.es/diccionario-estudiante/docs/ortografia.pdf#page=16) के अनुसार लगता है।
- पुर्तगाली के अनियमित रूपों का मिलान [Infopédia की morrer प्रविष्टि](https://www.infopedia.pt/dicionarios/verbos-portugueses/morrer) और Priberam की [repor](https://dicionario.priberam.org/conjugar/reposto) तथा [eleger](https://www.dicionario.priberam.org/conjugar/eleger) प्रविष्टियों से होता है।
- पुर्तगाली की वर्तनी और अंत में जुड़ने वाले सर्वनामों के लिए Ciberdúvidas में [भूतकाल के प्रत्यय -ámos](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/a-norma-e-as-terminacoes--amos-e--amos/27730), [सर्वनाम जोड़ने](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/pronomes-pessoais/6149) और [-lo तथा -no रूपों](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/a-origem-de--lo-e--no-pronome-pessoal--o/34400) की व्याख्या आधार है।

## बिल्ड दोहराना {#reproduction}

`scripts/morphology-romance-sources.json` में दिए गए URL और SHA-256 मान इस्तेमाल करें। संकलन के लिए ज़रूरी 12 फ़ाइलें एक ही स्थानीय फ़ोल्डर में मैनिफ़ेस्ट में दिए गए नामों से रखें। इनमें स्पैनिश के रूप परिवर्तन के डेटा के दोनों भाग, पुर्तगाली की फ़ाइल `pt.inflectional.v1.tsv` और UniMorph की बिना एक्सटेंशन वाली फ़ाइलें `ita`, `spa` और `por` शामिल हैं। विकास और परीक्षण की 4 फ़ाइलें वैकल्पिक हैं और संकलन में इस्तेमाल नहीं होतीं।

रिपॉज़िटरी की मूल डायरेक्टरी में प्रोजेक्ट के लिए तय Node.js परिवेश में ये कमांड चलाएँ। सूचकांक दोबारा बनाने के लिए कंपाइलर की कमांड से `--check` हटाएँ। जाँच में स्थानीय सार्वजनिक डेटा और रिग्रेशन परीक्षण के लिए बनाए गए कृत्रिम उदाहरण काम आते हैं।

```sh
node scripts/morphology-romance.mjs /path/to/files --check
node scripts/morphology-romance-benchmark.mjs --check
node scripts/morphology-romance-benchmark.mjs --evaluation --check
node scripts/morphology-romance-benchmark.mjs --index
node scripts/morphology-romance-benchmark.mjs it /path/to/files/ita.word.test.gold.tsv
node scripts/morphology-romance-benchmark.mjs es /path/to/files/spa.word.test.gold.tsv
```

वैकल्पिक SIGMORPHON जाँच में समर्थित छोटे अक्षरों वाले शब्दों के लिए देखा जाता है कि पत्ती नोडों का क्रम ठीक मेल खाता है या नहीं। कुछ स्रोत डेटा दूसरे शब्दकोशों में भी है। इन तुलनाओं से जनक नोडों के क्रम, श्रेणी या व्याकरणिक विशेषताओं की पुष्टि नहीं होती।
