---
title: "अंग्रेज़ी के मूल शब्द, उपसर्ग, प्रत्यय और रूप परिवर्तन"
description: "जानें कि विश्लेषक एक ही परिवार के शब्दों के संबंध कैसे खोजता है और शब्दभेद व वर्तनी के आधार पर संभावित संरचनाओं को कैसे क्रम देता है।"
---

[फ़्रेंच](../../../public/licenses/french-morphology/README.md), [इतालवी, स्पेनी और पुर्तगाली](../../../public/licenses/romance-morphology/README.md) तथा [जर्मन, रूसी, पोलिश, हंगेरियन और फ़िनिश](../../../public/licenses/paradigm-morphology/README.md) के विश्लेषक ग्राफ़ में खोज की एक ही विधि अपनाते हैं। हर लिंक में डेटा के स्रोत, छँटाई के नियम, लाइसेंस और शब्दकोश को दोबारा बनाने की विधि दी गई है।

## एल्गोरिदम {#algorithm}

Lingfern में Avinash Bhojanapalli की [Crosstem की खोज विधि](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs) का अनुकूलित रूप इस्तेमाल होता है। इसके साथ [MIT लाइसेंस की मूल सूचना](../../../public/licenses/english-morphology/Crosstem-MIT.txt) दी गई है। खोज ऊपरी नोडों के लिंक का अनुसरण करते हुए एक बार में एक स्तर पर चलती है। अंग्रेज़ी शब्द-परिवार के आकार का असर परिणामों के क्रम पर पड़ता है। हर पथ पर शब्दभेद और जुड़ने का क्रम दर्ज रहता है। अलग-अलग पथ एक ही आधार तक पहुँच सकते हैं। TypeScript में बीच के घटकों, समास और विभक्ति वाले रूपों का पुनर्निर्माण होता है। ब्राउज़र को Python या Rust की सेवा की ज़रूरत नहीं पड़ती।

## डेटा {#data}

अंग्रेज़ी शब्दरचना के लिए अनुकूलित सूचकांक `content/morphology-en.json` और उससे बनी शब्दकोश की खोज तालिका `src/shared/dictionary-inflections.json`, दोनों [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/) के तहत उपलब्ध हैं। आप [लाइसेंस का पूरा पाठ](../../../public/ipa/CC-BY-SA-3.0.txt) ऑफ़लाइन पढ़ सकते हैं। मूल सामग्री पर उसकी अपनी शर्तें लागू रहती हैं।

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia (2021), [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/)। MorphyNet और Wiktionary के योगदानकर्ताओं का [अंग्रेज़ी डेटा](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/eng) [CC BY-SA 3.0](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license) लाइसेंस के अंतर्गत है। Lingfern वर्तनी में बदलाव छाँटता है, शब्द-श्रेणी में परिवर्तन जाँचता है, मान्य आधारों को प्रत्यय या उपसर्ग के अनुसार समूहों में रखता है और अनियमित शब्दरूप बनाए रखता है।
- Khuyagbaatar Batsuren और [SIGMORPHON 2022 shared task team](https://aclanthology.org/2022.sigmorphon-1.11/), [अंग्रेज़ी के शब्द स्तर पर प्रशिक्षण का डेटा](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.train.tsv), [CC BY-SA 3.0](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license)। इस कार्य में Wiktionary के योगदानकर्ताओं का काम, UniMorph, MorphyNet और Universal Dependencies शामिल हैं। Lingfern समास के घटकों की सीमाएँ पहचानकर शब्दकोश में उनकी जाँच करता है। दूसरे संयुक्त रूपों की पहचान बार-बार आने वाले घटकों और शब्दकोश के प्रमाण से होती है। वृक्ष संरचना और उम्मीदवारों की रैंकिंग Lingfern के अनुकूलन हैं।
- [Open English WordNet](https://github.com/globalwordnet/english-wordnet/releases/tag/2025-edition) और Princeton WordNet। इंडेक्स की जाँच करने और उसे पूरा करने के लिए Lingfern शब्दभेद, शब्दों के रूप और उनके आपसी संबंध निकालता है। [शब्दकोश के स्रोत](../../../public/dictionary/oewn-2025/README.md), [CC BY 4.0](../../../public/dictionary/oewn-2025/LICENSE.md) और [Princeton WordNet का लाइसेंस](../../../public/dictionary/oewn-2025/WNDB_License.txt) देखें।

## बिल्ड दोहराना {#reproduction}

निम्नलिखित चार पब्लिक फाइल को स्रोत ड्रीप से बाहर एक लोकल डायरेक्टरी में जोड़ें। कंपाइलर इनके SHA-256 डिजिटल साइगेचर की जांच करता है ताकि उपयोग के लिए उपलब्ध हो सके।

- [eng.derivational.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/eng/eng.derivational.v1.tsv)
- [eng.inflectional.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/eng/eng.inflectional.v1.tsv)
- [eng.word.train.tsv](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.train.tsv)
- [english-wordnet-2025-json.zip](https://en-word.net/static/english-wordnet-2025-json.zip)

संकलित सूचकांक की बाइट दर बाइट तुलना करने के लिए प्रोजेक्ट की मूल डायरेक्टरी में `node scripts/morphology-lexicon.mjs /path/to/files --check` चलाएँ। सूचकांक दोबारा बनाने के लिए `--check` हटा दें। सामान्य बिल्ड और ऐप रिपॉज़िटरी में मौजूद सूचकांक का उपयोग करते हैं। दोनों इन फ़ाइलों को डाउनलोड किए बिना काम करते हैं।

## मूल्यांकन {#evaluation}

घटकों की संरचना, उनके जुड़ने के तरीके, वर्तनी, शब्दभेद और संपादक की जाँच के लिए `node_modules/.bin/vitest run tests/morphology.test.ts tests/structure-tree.test.ts` चलाएँ। सूचकांक में मौजूद व्युत्पन्न शब्दों, समासों और अनियमित रूपों में मूल वर्तनी के पुनर्निर्माण और घटकों के बीच संबंधों की जाँच के लिए `node scripts/morphology-benchmark.mjs --index` चलाएँ। इसमें एक नोड वाले परिणाम भी शामिल हैं। इस जाँच से भाषाई सटीकता नहीं मापी जाती।

शब्द विभाजन की अलग जाँच के लिए [SIGMORPHON के अंग्रेज़ी परीक्षण लेबल](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.test.gold.tsv) को स्रोत कोड की डायरेक्टरी से बाहर सहेजें और `node scripts/morphology-benchmark.mjs /path/to/eng.word.test.gold.tsv` चलाएँ। कंपाइलर इस फ़ाइल को नहीं पढ़ता। जाँच में छोटे ASCII अक्षरों वाले शब्दों के लिए पत्ती नोडों के लेबल का सटीक क्रम मिलाया जाता है। पहली पसंद और किसी भी उम्मीदवार से हुए मिलान की गिनती अलग-अलग होती है। कुछ स्रोत MorphyNet के समान हैं। ये लेबल घटकों के जुड़ने का क्रम, शब्दभेद या दूसरी संभावित व्याख्याएँ नहीं जाँचते। अनियमित रूप सतह पर एक ही खंड हो सकता है, भले ही उसका मूल शब्द अलग हो।
