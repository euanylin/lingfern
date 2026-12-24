---
title: "फ़्रेंच रूपात्मक सूचकांक का निर्माण और मूल्यांकन"
description: "MorphyNet जैसे स्रोतों की फ़्रेंच प्रविष्टियों के चयन और रूपांतरण का तरीका, लाइसेंस और स्थानीय सूचकांक की दोबारा जाँच के चरण देखें।"
---

## स्रोत और उपयोग की शर्तें {#sources-and-terms}

Lingfern अपना संशोधित फ्रांसीसी सूची `content/morphology-fr.json` में [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/) के तहत वितरित करता है। [लाइसेंस का टेक्स्ट](../../../public/ipa/CC-BY-SA-3.0.txt) ऑफलाइन उपलब्ध है। स्रोत परियोजनाओं, Wiktionary योगदाताओं और Lingfern योगदाताओं को सम्मानित करें, बदलावों की पहचान करें और संशोधित डेटा के लिए लागू शेयर-एलाइक शर्तें बनाए रखें।

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/), [French v1](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/fra). [स्रोत लाइसेंस](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license) विक्शनरी से उत्पन्न जोड़े, श्रेणियां, विराम और अनुच्छेद के लिए लागू है।
- Khuyagbaatar Batsuren · [SIGMORPHON 2022 साझा टास्क टीम](https://aclanthology.org/2022.sigmorphon-1.11/)… [फ्रांसीसी शब्दों का प्रशिक्षण](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.train.tsv)… [CC BY-SA 3.0](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license). इस टास्क में विक्सियोनरी, मॉर्फीनेट, यूनिमॉर्फ एवं यूनिवर्सल डिपेंडेंसी जैसे टूलों का उपयोग किया गया है। Lingfern, यौगिक शब्दों की सीमाओं, पूरे शब्दों, एवं बार-बार आने वाले शब्दों के संकेतों के लिए इसी विधि का उपयोग करता है।
- [UniMorph के योगदानकर्ता, फ़्रांसीसी रूपावली](https://github.com/unimorph/fra/tree/f672f8cceb2d5f5a1e2241b5622c8845f8274635), [CC BY-SA 3.0](https://github.com/unimorph/fra/blob/f672f8cceb2d5f5a1e2241b5622c8845f8274635/README.md)। Lingfern रूप-परिवर्तन कोश में दर्ज क्रियाओं के लिए अनुपस्थित रूपों की जगह खाली छोड़ता है।
- Lingfern, [English analyzer](../../../public/licenses/english-morphology/README.md) के साथ ब्रेडथ-फर्स्ट त्रिपेल लिंक्स के साझा करता है, जो Avinash Bhojanapalli द्वारा [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs) से अनुवादित किया गया है। उस अनुवाद के लिए [MIT notice](../../../public/licenses/english-morphology/Crosstem-MIT.txt) लागू है।

Lingfern Unicode के निर्माण करता है, व्याकरणिक विशेषताओं के अनुकूलन करता है, विरोधाभासी आवाज़ों और अनुच्छेदात्मक विश्लेषणों को फ़िल्टर करता है, अनियमित रूपों को बढ़ावा देता है, सतही लिखावट में परिवर्तन को नोट करता है और लाइसेंस दिए गए लिखावटों को विधि के अनुसार ग्रुप करता है। विश्लेषक प्रायोगिक ग्राम्य वृक्षों का निर्माण करता है और उपकरण पर विकल्पों को रैंक करता है। प्रतिस्थापन विविधता और अस्पष्ट विवेचन की जांच की आवश्यकता है। विस्तार शब्द, लिखावट, निर्देश और विश्लेषण के अनुसार अलग-अलग होता है।

## बिल्ड दोहराना {#reproduction}

इन चार फाइल को रिपॉजिटर से बाहर एक साथ रखें। कंपाइलर उपयोग से पहले हर SHA-256 की जांच करता है।

- [fra.derivational.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/fra/fra.derivational.v1.tsv)
- [fra.inflectional.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/fra/fra.inflectional.v1.tsv)
- [fra.word.train.tsv](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.train.tsv)
- [fra](https://raw.githubusercontent.com/unimorph/fra/f672f8cceb2d5f5a1e2241b5622c8845f8274635/fra)

प्रोजेक्ट के मूल से `node scripts/morphology-french.mjs /path/to/files --check` को चलाएं ताकि इंडेक्स के हर बाइट के लिए तुलना करें। `--check` के बिना इसे नया बनाएं। एप्लिकेशन और सामान्य बिल्ड्स के लिए कंपाइल किए गए डेटा का उपयोग किया जाता है, जिससे स्रोत से संपर्क नहीं होता।

## मूल्यांकन {#evaluation}

स्थानीय रीग्रेशन सेट के लिए `node scripts/morphology-french-benchmark.mjs` चलाएं, या `--index` के साथ संरचनात्मक और लिखावटी जांच के लिए बंडल के सूची में जोड़ें। अलग रूप से अनुच्छेद जांच के लिए, मूल [फ्रेंच टेस्ट लेबल्स](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.test.gold.tsv) के पथ को दें। कंपाइलर उस फाइल को कभी नहीं पढ़ता। अनुच्छेद चिह्न केवल पत्तियों के अनुक्रम को शामिल करते हैं। उनके नीचे वाले स्रोत सूची के साथ साझा करते हैं और प्रतिदर्शन के क्रम या पढ़ने के चयन की जांच नहीं करते हैं।
