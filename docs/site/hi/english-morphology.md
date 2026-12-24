---
title: "अंग्रेज़ी के मूल शब्द, उपसर्ग, प्रत्यय और रूप परिवर्तन"
description: "जानें कि विश्लेषक एक ही परिवार के शब्दों के संबंध कैसे खोजता है और शब्दभेद व वर्तनी के आधार पर संभावित संरचनाओं को कैसे क्रम देता है।"
---

[फ़्रेंच](../../../public/licenses/french-morphology/README.md), [इटली, स्पेन और पोर्तुगल](../../../public/licenses/romance-morphology/README.md) और [जर्मन, रूसी, पोलैंड, हंगेरियन और फिनिश](../../../public/licenses/paradigm-morphology/README.md) एनालाइजर्स के लिए एक ही ग्राफ ट्रैवर्सल का उपयोग किया जाता है। हर लिंक किए गए नोटिस में डेटा, फिल्टरिंग, लाइसेंस और रीबिल्ड स्टेप्स के बारे में जानकारी दी गई है।

## एल्गोरिदम {#algorithm}

Lingfern, [Crosstem traversal](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs) के द्वारा अविनाश बोजनापली के द्वारा बनाया गया है। इसकी लागत [मूल MIT नोटिस](../../../public/licenses/english-morphology/Crosstem-MIT.txt) के साथ आती है। Lingfern, माता-पुत्र संबंधों के बीच फैंड खोज के बाद अपने अनुकूलन के लिए अंग्रेजी परिवार के आकार को एक रैंकिंग सिग्नल के रूप में उपयोग करता है। प्रत्येक पथ के श्रेणी और अनुलोम इतिहास का निरीक्षण करता है, विपरीत पथों को एक सामान्य आधार तक पहुँचने देता है, और TypeScript में मध्यवर्ती अवयव, संयोजन और विराम के निर्माण करता है। ब्राउज़र में Python या Rust सेवा की आवश्यकता नहीं होती है।

## डेटा {#data}

`content/morphology-en.json` में संशोधित अंग्रेजी मोर्फोलॉजी इंडेक्स [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/) के अधीन उपलब्ध है। पूरा लाइसेंस [ऑफलाइन उपलब्ध](../../../public/ipa/CC-BY-SA-3.0.txt) है। स्रोत सामग्री अपने संबंधित शर्तों के अनुसार बनी रहती है।

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia (2021), [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/). Lingfern, MorphyNet के [English v1](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/eng) और Wiktionary के योगदाताओं, [CC BY-SA 3.0](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license) का उपयोग करता है। Lingfern लिखावट के बदलावों को फ़िल्टर करता है, श्रेणी के बदलाव की जांच करता है, लाइसेंस बेस के अनुसार अपेक्षाकृत अंगों के समूह बनाता है और विराम विशेषाएं बनाए रखता है।
- Khuyagbaatar Batsuren · [SIGMORPHON 2022 shared task team](https://aclanthology.org/2022.sigmorphon-1.11/), [English word-level training data](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.train.tsv), [CC BY-SA 3.0](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license)। इस कार्य को Wiktionary के योगदाताओं का काम, UniMorph, MorphyNet और Universal Dependencies के साथ जोड़ा गया है। Lingfern कंपाउंड सीमाओं की पहचान करता है और उनके सदस्यों को शब्दकोश से जांचा जाता है। अतिरिक्त जुड़े रूप अवधारणाओं और शब्दकोश के सामग्री के आधार पर उपयोग करते हैं। पेड़ की संरचना और उम्मीदवारों की रैंकिंग Lingfern के अनुकूलन हैं।
- [ओपन एंग्लिश वर्डनेट 2025](https://github.com/globalwordnet/english-wordnet/releases/tag/2025-edition) और प्रिंसटन वर्डनेट। Lingfern शब्द श्रेणियाँ, विराम और शब्द बीच के संबंधों का उपयोग करके इंडेक्स की जाँच और बृहत करता है। देखें [शब्दकोश के लाइसेंस](../../../public/dictionary/oewn-2025/README.md), [CC BY 4.0](../../../public/dictionary/oewn-2025/LICENSE.md) और [प्रिंसटन वर्डनेट लाइसेंस](../../../public/dictionary/oewn-2025/WNDB_License.txt)।

## बिल्ड दोहराना {#reproduction}

निम्नलिखित चार पब्लिक फाइल को स्रोत ड्रीप से बाहर एक लोकल डायरेक्टरी में जोड़ें। कंपाइलर इनके SHA-256 डिजिटल साइगेचर की जांच करता है ताकि उपयोग के लिए उपलब्ध हो सके।

- [eng.derivational.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/eng/eng.derivational.v1.tsv)
- [eng.inflectional.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/eng/eng.inflectional.v1.tsv)
- [eng.word.train.tsv](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.train.tsv)
- [english-wordnet-2025-json.zip](https://en-word.net/static/english-wordnet-2025-json.zip)

प्रोजेक्ट के मूल से, `node scripts/morphology-lexicon.mjs /path/to/files --check` के जरिए कंपाइल किए गए इंडेक्स के बाइट द्वारा बाइट तक तुलना करें। `--check` के बिना इंडेक्स के नए बनाने के लिए उपयोग करें। नॉर्मल बिल्ड और एप्लिकेशन दोनों कमिट किए गए इंडेक्स का उपयोग करते हैं। इन डाउनलोड्स के बिना दोनों काम करते हैं।

## मूल्यांकन {#evaluation}

`node_modules/.bin/vitest run tests/morphology.test.ts tests/structure-tree.test.ts` को संरचना, संलग्नता, वर्तनी, श्रेणी एवं संपादकीय जाँचों हेतु चलाएं। `node scripts/morphology-benchmark.mjs --index` का उपयोग वर्तनी संशोधन एवं संलग्नता जाँच हेतु किया जाए। इसमें एकल-नोड परिणाम भी शामिल हैं; लेकिन भाषाई सटीकता की जाँच नहीं की जाती।

एक अलग विभाजन निरीक्षण के लिए, स्रोत ग्राहक से बाहर [SIGMORPHON English test labels](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.test.gold.tsv) बचाएं और `node scripts/morphology-benchmark.mjs /path/to/eng.word.test.gold.tsv` चलाएं। कंपाइलर इस फ़ाइल को कभी नहीं पढ़ता। इस निरीक्षण नीचे लिखे गए छोटे अक्षरों के ASCII शब्दों के अनुक्रम की विशेषताओं की जांच करता है। यह पहला चय और कोई भी उम्मीदवार के मेल के अलग-अलग तरीके से बताता है। स्रोत ओ मोर्फीनेट के साथ लगते हैं। लेबल अनुलग्न क्रम, शब्द श्रेणियों या विकल्पात्मक व्याख्याओं की जांच नहीं करते हैं। विशेष रूप से, एक अनियमित रूप के एक सतही खंड हो सकता है और एक अलग अनुरूप लेमा हो सकता है।
