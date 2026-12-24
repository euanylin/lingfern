---
title: "इतालवी, स्पेनी और पुर्तगाली शब्दों की संरचना"
description: "तीनों भाषाओं की व्युत्पत्ति और रूप परिवर्तन के स्रोतों की तुलना करें। वर्तनी, अनियमित रूपों और आश्रित सर्वनामों का विश्लेषण समझें।"
---

Lingfern `content/morphology-{it,es,pt}.json` और अक्षर संख्या `content/morphology-profiles.json` को [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/) के तहत वितरित करता है। [पूरा लाइसेंस](../../../public/ipa/CC-BY-SA-3.0.txt) ऑफलाइन उपलब्ध है। स्रोत प्रोजेक्ट, उनके योगदाताओं, Wiktionary और Wikipedia के योगदाताओं और Lingfern के योगदाताओं को सम्मानित करें, बदलावों की पहचान करें और संशोधित डेटा के लिए लागू करने योग्य शेयर-एलाइक शर्तें बनाए रखें।

## स्रोत और बदलाव {#sources-and-changes}

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/)। [इतालवी](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/ita), [स्पेनिश](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/spa) और [पुर्तगाली](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/por) के व1 विकास और विराम फ़ाइलें, विक्शनरी से उत्पन्न माता-पुत्र जोड़े, श्रेणियां, अनुपस्थापन और विराम रूप प्रदान करती हैं। [स्रोत लाइसेंस](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license)।
- [UniMorph](https://unimorph.github.io/) के योगदाताओं। Lingfern [इतालवी](https://github.com/unimorph/ita/blob/fa2cc6ce173643e748bd8f4162709365bdc98805/README.md), [स्पेनिश](https://github.com/unimorph/spa/blob/b9655efb0e5ce0f99809badaa7f4e93017ab8430/README.md) और [पुर्तगाली](https://github.com/unimorph/por/blob/fc2778e08e2da476d9d2f27f15f218b1cbb25ad5/README.md) के विराम के लिए अनुपस्थित विराम सेल को भरत है। हर जोड़े के रिलीज़ में उनका अनुमति और CC BY-SA 3.0 शर्तें दिखाई देती हैं।
- Khuyagbaatar Batsuren · [SIGMORPHON 2022 शेयर टास्क टीम](https://aclanthology.org/2022.sigmorphon-1.11/)। [इतालवी](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/ita.word.train.tsv) एवं [स्पेनिश](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/spa.word.train.tsv) शब्दों के प्रशिक्षण से पूरे शब्दों के साथ-साथ सीमाओं संबंधी जानकारियाँ भी प्राप्त होती हैं; इनमें इतालवी भाषा में बने संयुक्त शब्द भी शामिल हैं। [स्रोत लाइसेंस एवं अन्य जानकारियाँ](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license)। पुर्तगाली भाषा में SIGMORPHON विधि का उपयोग नहीं किया जाता।
- साझा किए गए चौड़ाई-पहलु बच्चे खोजने वाला अनुप्रयोग [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs) के द्वारा अविनाश बोजनापली द्वारा बनाया गया है। इसके लिए [MIT नोटिस](../../../public/licenses/english-morphology/Crosstem-MIT.txt) के साथ उपलब्ध है।

Lingfern Unicode के निर्माण करता है, विशेषताओं के बंडल के अनुमान लगाता है, विरोधाभासी श्रेणियों और अपारदर्शी जोड़े के लिए फ़िल्टर करता है, चयनित लिखावट के विकल्प और अनियमित रूप जोड़ता है, और लेमा के अनुसार विलोपन योग्य लिखावट बनाता है। इन शब्दकों से गिनती के चरों के त्रिग्राम गिनतियों का उत्पादन करता है ताकि स्थानीय खोज के लिए क्रम निर्धारित किया जा सके। अनुमानित या प्रतिस्पर्धी पाठ के लिए सही करना आवश्यक हो सकता है। पाठ क्रम एक अनुमानित विधि है।

निम्नलिखित व्याकरण के निर्देश व्यक्तिगत नियमों के आधार पर हैं। कोई अतिरिक्त तालिकाएँ या रेकॉर्ड जोड़े गए नहीं हैं।

- इटालियन भाषा में क्रियाओं का वर्णन “[ट्रेकानी” के वर्णन के अनुसार किया जाता है](https://www.treccani.it/enciclopedia/participio_%28La-grammatica-italiana%29/)। सहायक रूप एवं संयुक्त सर्वनामों का वर्णन “[ज़ानिचेली”](https://staticmy.zanichelli.it/catalogo/assets/a03.9788808128300.pdf#page=24), “[कॉलिन्स”](https://www.collinsdictionary.com/it/coniugazione/italiano/avere) एवं “[ट्रेकानी”](https://www.treccani.it/enciclopedia/pronomi-personali_%28La-grammatica-italiana%29/) द्वारा किया गया है।
- स्पेनिश भाषा में, विशेष अक्षरों पर दिया गया जोर, [RAE स्पेलिंग गाइड](https://www.rae.es/diccionario-estudiante/docs/ortografia.pdf#page=16) के अनुसार ही दिया जाता है।
- पोर्तुगीज़ अनियमित रूप इन्फोपेडिया के लिए [मोरर](https://www.infopedia.pt/dicionarios/verbos-portugueses/morrer) और प्रिबेराम के लिए [रेपोर](https://dicionario.priberam.org/conjugar/reposto) और [एलीजर](https://www.dicionario.priberam.org/conjugar/eleger) के बाद जांच के लिए जांच करलिए गए थे।
- पोर्तुगीज़ वर्तनी और अनुप्रासिक अवयव डेटा के आधार पर बनाए गए हैं, जो [पिछले अंत -ámos](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/a-norma-e-as-terminacoes--amos-e--amos/27730), [प्रत्यय अनुलोम](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/pronomes-pessoais/6149) और [रूप -lo और -no](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/a-origem-de--lo-e--no-pronome-pessoal--o/34400) के बारे में Ciberdúvidas के चर्चा के आधार पर हैं।

## बिल्ड दोहराना {#reproduction}

`scripts/morphology-romance-sources.json` में SHA-256 मान और पिन किए गए URL का उपयोग करें। बिल्ड के लिए बार-बार इनपुट को एक लोकल डायरेक्टरी में अपने मैनिफेस्ट नामों के अनुसार रखें। स्पैनिश विचार भागों के साथ, पोर्तुगीज़ फाइल `pt.inflectional.v1.tsv` और अतिरिक्त अनुपस्थिति वाली यूनीमोर्फ फाइलें `ita`, `spa` और `por` को शामिल करें। चार विकास और परीक्षण फाइलें वैकल्पिक हैं और बिल्कुल निर्माण से बाहर हैं।

Node 24, के साथ रिपोजिटरी के मूल बिंदु से निम्नलिखित कमांड चलाएं। कॉम्पाइलर कमांड में `--check` को छोड़कर इंडेक्स फिर से बनाएं। वैलिडेशन पब्लिक डेटा और सिंथेटिक रीग्रेशन केस के लिए स्थानीय रूप से पढ़ता है।

```sh
node scripts/morphology-romance.mjs /path/to/files --check
node scripts/morphology-romance-benchmark.mjs --check
node scripts/morphology-romance-benchmark.mjs --evaluation --check
node scripts/morphology-romance-benchmark.mjs --index
node scripts/morphology-romance-benchmark.mjs it /path/to/files/ita.word.test.gold.tsv
node scripts/morphology-romance-benchmark.mjs es /path/to/files/spa.word.test.gold.tsv
```

विकल्पी एसीएमरोफॉन चेक्स, समर्थित लोअर कैसे अक्षरों के लिए सटीक पत्तियों की श्रृंखला की जांच करते हैं। स्रोत डेटा अन्य शब्दकोशों के साथ ओवरलैप करता है। इन तुलनाओं के द्वारा मात्र अभिभावी क्रम, श्रेणी या व्याकरणीय विशेषताओं की जांच नहीं की जा सकती है।
