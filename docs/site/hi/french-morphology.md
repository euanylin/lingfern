---
title: "फ़्रेंच रूपात्मक सूचकांक का निर्माण और मूल्यांकन"
description: "MorphyNet जैसे स्रोतों की फ़्रेंच प्रविष्टियों के चयन और रूपांतरण का तरीका, लाइसेंस और स्थानीय सूचकांक की दोबारा जाँच के चरण देखें।"
---

## स्रोत और उपयोग की शर्तें {#sources-and-terms}

Lingfern `content/morphology-fr.json` में दिए गए फ़्रेंच के अनुकूलित सूचकांक को [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/) के तहत वितरित करता है। आप [लाइसेंस का पूरा पाठ](../../../public/ipa/CC-BY-SA-3.0.txt) ऑफ़लाइन पढ़ सकते हैं। मूल परियोजनाओं और Wiktionary तथा Lingfern के योगदानकर्ताओं को श्रेय दें और अपने बदलावों का उल्लेख करें। अनुकूलित डेटा पर लागू शेयर-अलाइक (समान शर्तों पर साझाकरण) की शर्तें बनाए रखें।

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/), [फ़्रेंच डेटा](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/fra)। [स्रोत लाइसेंस](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license) Wiktionary से प्राप्त शब्द-युग्मों, श्रेणियों, शब्दरूपों और विभाजन पर लागू होता है।
- Khuyagbaatar Batsuren, [SIGMORPHON 2022 की साझा चुनौती की टीम](https://aclanthology.org/2022.sigmorphon-1.11/), [फ़्रेंच शब्दों के विभाजन के लिए प्रशिक्षण डेटा](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.train.tsv), [CC BY-SA 3.0](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license)। इस काम में Wiktionary, MorphyNet, UniMorph और Universal Dependencies के डेटा का उपयोग हुआ है। Lingfern प्रशिक्षण डेटा से समस्त शब्दों के घटकों की सीमाएँ, पूरे शब्द और बार-बार आने वाले शब्दाधार पहचानता है।
- [UniMorph के योगदानकर्ताओं की फ़्रेंच रूपावलियाँ](https://github.com/unimorph/fra/tree/f672f8cceb2d5f5a1e2241b5622c8845f8274635), [CC BY-SA 3.0](https://github.com/unimorph/fra/blob/f672f8cceb2d5f5a1e2241b5622c8845f8274635/README.md)। Lingfern केवल उन्हीं क्रियाओं के छूटे हुए रूप जोड़ता है जो पहले से रूप-परिवर्तन कोश में दर्ज हैं।
- फ़्रेंच और [अंग्रेज़ी के विश्लेषक](../../../public/licenses/english-morphology/README.md) ऊपरी नोडों के लिंक पर स्तर-दर-स्तर खोज करते हैं। Avinash Bhojanapalli के [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs) से अनुकूलित इस विधि पर [MIT लाइसेंस](../../../public/licenses/english-morphology/Crosstem-MIT.txt) लागू है।

Lingfern यूनिकोड पाठ को सामान्यीकृत करता है, व्याकरणिक विशेषताओं का मिलान करता है और परस्पर विरोधी प्रविष्टियों तथा अस्पष्ट विश्लेषणों को छाँटता है। यह अनियमित रूप जोड़ता है, वर्तनी के बदलाव दर्ज करता है और मान्य परिवर्तन नियमों को रूपावली के अनुसार समूहों में रखता है। विश्लेषक डिवाइस पर वृक्ष बनाता है और विकल्पों का क्रम तय करता है। अनुमानित संबंधों और अस्पष्ट अर्थों की जाँच करनी चाहिए। उपलब्धता मूल शब्द, वर्तनी, भाषा के प्रयोग और विश्लेषण के अनुसार बदलती है।

## बिल्ड दोहराना {#reproduction}

इन चार फ़ाइलों को रिपॉज़िटरी से बाहर एक ही फ़ोल्डर में रखें। इस्तेमाल से पहले कंपाइलर हर फ़ाइल का SHA-256 हैश जाँचता है।

- [fra.derivational.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/fra/fra.derivational.v1.tsv)
- [fra.inflectional.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/fra/fra.inflectional.v1.tsv)
- [fra.word.train.tsv](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.train.tsv)
- [fra](https://raw.githubusercontent.com/unimorph/fra/f672f8cceb2d5f5a1e2241b5622c8845f8274635/fra)

सूचकांक की बाइट दर बाइट तुलना करने के लिए प्रोजेक्ट की मूल डायरेक्टरी में `node scripts/morphology-french.mjs /path/to/files --check` चलाएँ। सूचकांक दोबारा बनाने के लिए `--check` हटा दें। ऐप और सामान्य बिल्ड स्रोतों से संपर्क किए बिना संकलित डेटा का उपयोग करते हैं।

## मूल्यांकन {#evaluation}

स्थानीय रिग्रेशन परीक्षण के लिए `node scripts/morphology-french-benchmark.mjs` चलाएँ। पूरे सूचकांक में संरचना और वर्तनी जाँचने के लिए `--index` जोड़ें। शब्द विभाजन की अलग जाँच के लिए [फ़्रेंच के मूल परीक्षण लेबल](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.test.gold.tsv) वाली फ़ाइल का पथ दें। कंपाइलर यह फ़ाइल नहीं पढ़ता। विभाजन के लेबल केवल पत्ती नोड का क्रम दिखाते हैं। उनके स्रोत सूचकांक के स्रोतों से साझा हैं। उनसे घटकों के जुड़ने के क्रम या सही विश्लेषण के चयन की जाँच नहीं होती।
