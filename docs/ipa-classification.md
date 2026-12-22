# IPA chart and pronunciation recordings

Open the [IPA sound chart](https://lingfern.com/library/ipa) in **Library → Reference**. It has 13 language inventories across 14 interface languages. Both Chinese interfaces use the same Mandarin inventory.

## Comparing languages

Both language menus follow the English alphabetical order used in Settings. Mandarin occupies the Chinese position once for both scripts. The order in which you select languages determines their roles and the order of the detail columns.

Simple shows one variety, grouped by the role of each entry. Detailed locates the same entries on a phonetic chart. Select a second language to compare its analysis with the first. Clear the primary to promote the comparison language, or clear both to see the IPA reference chart. In reference mode the tie-bar examples are [t͡s] and [k͡p]. Selecting a symbol plays its demonstration without opening the details panel. Simple remembers its primary language when Detailed has no selection. Changing that language leaves reference mode and keeps the second choice unless it would duplicate the new primary.

A solid ring marks the primary language and a dashed ring marks the comparison. Two rings indicate that the **same symbol** occurs in both lists. Articulation and phonological status can differ. **Phonemes only** restricts each language’s rings to the vowel and consonant phonemes of the chosen analysis, including loan phonemes. Choose **All symbols** to circle every entry in the selected languages or **None** to hide the rings. The chart, examples and audio remain available in all three modes.

The picker fits the current selection. Its menu stays in place while you check or clear languages. Trying to select a third language briefly shows the limit and leaves both choices intact. The [chart setting](../src/app/useIpaPreferences.ts) is local to a profile in IndexedDB. English with markings enabled is the default. Changing interface language preserves the selection. In Detailed, the chart headings, axes, category names and explanatory notes are always in English. The language controls, roles, sound classifications in the details, and availability messages follow the interface language.

## Reading the inventories

The [inventory adapter](../src/app/ipaInventories.ts) combines the validated [English catalogue](../public/ipa/entries.json) with the other profiles. Both views use the same **Phoneme / /** and **Phone [ ]** key. In Simple, allophones appear under Phones. In Detailed, articulatory classes such as *tap* and *nasal* describe the phone. Whether a contrast is phonemic depends on the language variety. See [Essentials of Linguistics, §4.1](https://ecampusontario.pressbooks.pub/essentialsoflinguistics2/chapter/4-1-phonemes-and-allophones/).

| Notation | What it shows | Example |
| --- | --- | --- |
| / / | A phonological form. In a phoneme section, each entry is one contrastive unit, even if written with several characters. | Mandarin /t͡ɕ/ and /t͡ɕʰ/ in 鸡 and 七 |
| [ ] | A phonetic transcription of a phone, a sequence or a pitch contour. | Mandarin [ɻ̩] in 诗 and [iau] in 小 |
| / / → [ ] | One possible realization in the example. The source can also be a sequence or an abstract unit. | English /t/ → [ɾ] in *butter*, German /əʁ/ → [ɐ] in *besser* |
| T3 → [˧˩˧] | A tone category and a citation contour for that category. Tone can distinguish words independently of the vowel and consonant inventory. | Mandarin 马 *mǎ* |

Select English /t/ to hear the examples *butter* and *button* for two allophones. Compare Spanish /ɾ/ in *pero* with /r/ in *perro*. In English–Spanish comparison, ɾ has two rings by default and only the Spanish ring under **Phonemes only**. [The Open University on Spanish rhotics](https://www.open.edu/openlearn/mod/oucontent/view.php?id=106240&section=_unit5.6.1)

The details link selected contrasts in the recorded examples. Each set varies one segment, including *tea* and *key*, 鸡 and 七, [불, 뿔 and 풀](https://www.korean-linguistics.com/wp-content/uploads/2020/08/0631_AATK_perception-of-three-way-contrast_NaYoung.pdf), *avó* and *avô*, лук and люк, and [डाल and ढाल](https://api.pageplace.de/preview/DT0400.9781317306580_A25638504/preview-9781317306580_A25638504.pdf). The English voicing grid pairs sounds by feature. Its example words need not form minimal pairs. Lookup history stores only the original symbol, so it displays that symbol without inferring a language or adding transcription brackets.

The table counts **teaching entries**. The counts include selected contextual phones, loan sounds and combinations. They do not measure the number of contrastive phonemes. Examples illustrate the indicated sound in one variety. The lists of conditioned realizations, geminates, glide sequences and less common loans are selective. The scope is segmental, plus Mandarin citation tones. Sandhi, connected-speech processes, pitch accent and intonation are outside this comparison.

| Language and model | Simple / Detailed | Analysis and sources |
| --- | ---: | --- |
| English, General American | 43 / 43 | Rhotic, with the LOT–THOUGHT contrast. We adopt the [Yale transcription convention](https://documents.law.yale.edu/sites/default/files/pronunciation_notes_charis_sil_0.pdf) of /əɹ/ for both [stressed [ɝ] and unstressed [ɚ]](https://nascl.rc.nau.edu/gramle-transcription/). Both views supplement the 41 catalogue entries with contextual [ɾ] and [ʔ] for /t/. [American English flapping](https://sites.class.unt.edu/~leubank/chapter.two.pdf) · [Glottal stop in *button*](https://apling.engl.iastate.edu/wp-content/uploads/sites/221/2019/07/10th-Annual-PSLLT-Proceedings-FINAL.pdf#page=429) |
| Mandarin, Beijing | 53 / 53 | We use a [five-vowel analysis](https://researchers.westernsydney.edu.au/files/94853159/uws_71052.pdf#page=119) with /i y u a ə/. The mid vowel has [ɤ] in 鹅. The [ɚ] of 儿 is listed as a phonetic example with no underlying form assigned. Syllabic approximants, glides and complex finals also have phonetic entries. The four citation contours follow [Lee & Zee](https://doi.org/10.1017/S0025100303001208), including dipping [˧˩˧]. The neutral tone depends on context. [Mid-vowel analyses](https://www.sciencedirect.com/science/article/pii/S0024384117302450) · [Mandarin vowels and tones](https://www.phonetik.uni-muenchen.de/studium/skripten/languagedemos/Demos/mandarin.html) |
| Japanese, Tokyo | 37 / 37 | Five qualities with length contrasts. /N/ and /Q/ denote a moraic nasal and the first mora of a geminate. [ɴ] illustrates one possible realization of /N/, which [varies even utterance-finally](https://www.cambridge.org/core/journals/journal-of-the-international-phonetic-association/article/production-of-the-utterancefinal-moraic-nasal-in-japanese-a-realtime-mri-study/560B70DE7334F30F54E18D0486785E66). The affricate analysis follows [Okada](https://doi.org/10.1017/S002510030000445X). [Ito, Kubozono & Mester on gemination](https://people.ucsc.edu/~ito/papers/2017_ito_kubozono_mester_geminate.pdf) |
| Korean, contemporary Seoul | 48 / 48 | Seven monophthongs with ㅐ and ㅔ merged, written broadly /e/. The ten glide sequences are separate. The stops and affricates contrast lenis, aspirated and tense series. In codas several contrasts [neutralize](https://linguistics.berkeley.edu/PhonLab/documents/2015/Kang_dissertation_2015.pdf#page=47). The source shown for [t̚] in 옷 is specific to that word. [Lee, Kim & Chung, §2](https://www.isca-archive.org/interspeech_2022/lee22k_interspeech.pdf) · [Seoul consonants](https://openscholar.uga.edu/record/26936/files/Lee_uga_0077E_16065.pdf) |
| French, Paris | 35 / 35 | Three contrasting nasal vowels. No separate /œ̃/ or /ɑ/ in this model. Final /ŋ/ belongs to loans. [Fougeron & Smith](https://doi.org/10.1017/S0025100300004874) |
| Spanish, central Spain | 46 / 46 | Distinción and urban yeísmo. /θ/ and /s/ contrast. We use /ʝ/ for the merged palatal series. Intervocalic [β̞ ð̞ ɣ̞] illustrate approximant realizations of stops. The tap contrasts with the trill. [Martínez-Celdrán, Fernández-Planas & Carrera-Sabaté](https://doi.org/10.1017/S0025100303001373) |
| German, northern standard | 46 / 46 | Keeps the long /ɛː/ contrast. Length is explicit. [ç] and [χ] are contextual readings of /x/ in this analysis. Vocalized [ɐ] illustrates the ending -er. Affricates are displayed as combinations. [Kohler](https://doi.org/10.1017/S0025100300004084) |
| Portuguese, São Paulo region, Brazil | 49 / 49 | Seven stressed oral vowels. For nasal vowels we follow a vowel plus nasal coda /N/ analysis, using [ɐ̃] for the central vowel. The strong rhotic has velar realizations in this model. [tʃ dʒ] occur before high front vowels. [Barbosa & Albano](https://doi.org/10.1017/S0025100304001756) |
| Italian, central mainstream | 37 / 37 | Seven stressed vowels, separate /j w/, and contrastive consonant duration. Intervocalic [ɾ] illustrates /r/. [Rogers & d’Arcangeli](https://doi.org/10.1017/S0025100304001628) |
| Russian, contemporary standard | 46 / 46 | The St Petersburg illustration uses a six-vowel analysis. We use /ʂ ʐ t͡ɕ ɕː/ for the sibilant series, distinguish palatalized pairs, and show selected vowel reductions as realizations. [Yanushevskaya & Bunčić](https://doi.org/10.1017/S0025100314000395) |
| Arabic, Modern Standard | 38 / 38 | Affricated ج, interdental ظ, uvular خ and غ. The four emphatics keep ˤ. Long vowels contrast with short vowels. Geminates and the two diphthongs have intact entries. [Aljasser & Vitevitch, tables 1–2](https://sll.ku.edu/sites/sll/files/images/PDFs/AljasserVitevitch.pdf) · [Thelwall & Sa’adeddin](https://doi.org/10.1017/S0025100300004266) |
| Hindi, northern standard | 58 / 58 | Dental and retroflex series, aspirated and breathy-voiced stops, flaps, length and nasalization. /æ/ is marginal in English loans. [Ohala](https://sail.usc.edu/~lgoldste/General_Phonetics/Final_Project/Hindi.pdf) · [Pandey, table 6](https://cse.iitk.ac.in/users/cs671/2015/resources/pandey-14_akshara-to-sound-rules-for-hindi.pdf) · [Hindi example spellings](https://docs.aws.amazon.com/polly/latest/dg/ph-table-hindi.html) |
| Indonesian, standard | 36 / 36 | Six vowels, three root-final diphthongs and selected closed-syllable variants. Dental /t̪/ contrasts with alveolar /d/ in the model. [ʔ] illustrates coda /k/. Loan fricatives are labeled. [Soderberg & Olson](https://doi.org/10.1017/S0025100308003320) |

## Chart and recording boundaries

The chart uses two local WOFF2 subsets of [Andika 7.000](https://software.sil.org/downloads/r/andika/Andika-7.000.zip) under the [SIL Open Font License](../public/licenses/fern-phonetic/OFL.txt). To rebuild Fern Phonetic, install `fonttools[woff]==4.69.1` in an isolated Python environment and run `python scripts/subset-ipa-font.py /path/to/Andika-7.000`. Keep base letters and combining marks in the same face so the browser can use the font’s positioning tables.

Each symbol has one comparison target. The existing /tʃ dʒ/ spellings omit the optional tie bar. Sounds without an exact base cell are grouped by category under vowels, pulmonic consonants or tones. Diphthongs and rhotic vowels use the same category rows for all languages. Each row contains the union of the selected inventories. Sounds such as /pʰ/, /ɕː/, /t̪ʰ/ and /ɑ̃/ retain their modifiers. Diacritic specimens such as ẽ remain notation examples even when an inventory contains that sequence. Blank consonant slots are unspecified. Shaded slots mark articulations judged impossible.

The symbol at the top of the details panel is a static heading. Select the symbol in the chart to play its recording. Select the transcription in a language row to hear that language’s demonstration. Selecting the active sound again stops playback. For example, Mandarin and English share the chart symbol ɚ. The primary language plays first. In the Mandarin row, select [ɚ]. In the English row, select [ɚ] after /əɹ/ →. Select the examples to compare 儿 with the unstressed vowel in *father*.

The [sound catalogue](../public/ipa/full-sounds.json) maps 126 symbols to 125 files. Seven mappings use English-specific samples for the five diphthongs and two rhotic vowels. These play only with English selected and are labeled accordingly. The other 119 mappings demonstrate IPA sounds. A carrier vowel may accompany consonants. The [ʜ] and [ʢ] recordings use trilled epiglottal realizations. The English teaching entries link to 39 distinct recorded examples. The [additional recordings](../public/ipa/LANGUAGE_SOURCES.json) are matched by language, resource type and exact example or sound. When a recording is specific to a language, the chart uses it only for that language. When two recordings differ, the details offer separate playback controls. Language names appear in the rows. Accessible button labels and descriptions identify general IPA recordings and language-specific samples. Missing audio remains marked in the panel. The build extracts only paths for the chart. Recording names, authors, licence links, revision IDs, source SHA-1, local SHA-256 and edits remain in the offline credits. Missing recordings have no playback fallback. File integrity and browser playback checks do not certify the accent or accuracy of every recording by ear.

## Audio and offline use

Both small chart catalogues are precached with the application. After the service worker takes control, the charts can open without a connection or an installed IPA audio pack. Install the IPA resource package to play all distributed audio offline. Failed catalogue requests retry when the browser goes online. A manual retry bypasses stale HTTP cache entries. Switching languages stops playback and discards the old audio source. The details panel stays at the bottom when scrolling.

Examples play at their recorded speed. They include readings of individual words and excerpts from phrases. A clip may isolate a stem, a syllable or a sequence. For instance, the Arabic verb عَلَّمَ comes from فعلمه, with the conjunction and object pronoun removed. The reading of خُبْز comes from الخبز in the [Arabic FLEURS test set](https://huggingface.co/datasets/google/fleurs/blob/70bb2e84b976b7e960aa89f1c648e09c59f894dd/data/ar_eg/test.tsv). The Korean pair 세 · 새 plays two credited readings in order.

Some sound demonstrations include a carrier vowel, part of a neighbouring vowel or the closure of a long consonant. The catalogue includes 114 lengthened demonstrations. Some use [Praat overlap-add](https://www.fon.hum.uva.nl/praat/manual/Sound__Lengthen__overlap-add____.html) with a tapered [duration tier](https://www.fon.hum.uva.nl/praat/manual/DurationTier.html). Others use the original pitch contour to interpolate between adjacent cycles in voiced intervals. Each credit gives the method and the maximum duration factor in the selected region. Use examples to judge natural timing.

Mandarin [uə] and [iu] isolate the glide and vowel before the nasal ending in 婚 and 胸. Each uses the same source recording as its example. The lengthened excerpts use pitch-synchronous interpolation and filtering at 175 Hz and 4.8 kHz to reduce rumble and hiss. These settings are specific to the two voiced excerpts. Filtering aspiration and frication in the same way would obscure useful cues.

Six demonstrations use separate, slower copies of their source recordings. These are Mandarin [ua] from 蛙, Japanese /iː/ from いい, Korean [we], [je] and [wa] from 왜, 예 and 와, and Spanish [oi̯] from hoy. Only Korean 위 uses `demonstrates` to share its full example recording with [wi].

Processing can include high-pass and low-pass filters, adaptive spectral noise reduction, attenuation in quiet gaps and short edge fades. The processing notes identify the source interval for excerpts, fades, gain and playback margins. The [browser regression](../tests/browser/ipa-languages.spec.ts) measures audible duration by counting 10 ms frames within 19 dB of each clip’s loudest frame. This excludes silent padding. It also checks the quiet intervals between repeated consonant demonstrations and measures residual low and high frequencies in the decoded [uə] and [iu] demonstrations. These checks complement listening tests.

Mandarin tone samples are separate excerpts of [Wolfdog’s four tones on *ma*](https://commons.wikimedia.org/wiki/File:FourMandarinTones.ogg). For each tone, both the contour and the corresponding example play the same clip in both views. The third tone uses the same speaker as the other three, even though the pack also contains a separate recording of 马. Each cut falls in silence. The credited original is shared under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The excerpts retain that licence.

The documented varieties describe the teaching models. Speaker location and dialect metadata vary by file. Source and acoustic checks cannot independently certify a local accent or contextual realization for every word. Leave conflicting, ambiguous or unlicensed recordings out of the catalogue.

### Recording coverage

Playback covers **542 distinct language and example pairs** across **572 teaching entries**. The entries cover 223 different IPA symbols. Each language works independently. An example used by several entries counts once per language. All 113 interactive symbols on the reference chart also have demonstrations. Notation specimens remain visual aids.

The language catalogue contains 500 example recordings and 172 demonstrations, including the four tone clips. Together with 125 base recordings and 39 English chart examples, these account for 836 MP3s. The offline pack also retains all 39 original English files for saved listening activities, for a total of 875 MP3s. The `playback` fields in the [English credits](../public/ipa/SOURCES.json) link to the processed chart copies.

| Language | Recorded examples / distinct examples | Demonstrations / entries |
| --- | ---: | ---: |
| English | 41 / 41 | 43 / 43 |
| Mandarin | 53 / 53 | 53 / 53 |
| Japanese | 37 / 37 | 37 / 37 |
| Korean | 44 / 44 | 48 / 48 |
| French | 34 / 34 | 35 / 35 |
| Spanish | 41 / 41 | 46 / 46 |
| German | 44 / 44 | 46 / 46 |
| Portuguese | 46 / 46 | 49 / 49 |
| Italian | 35 / 35 | 37 / 37 |
| Russian | 43 / 43 | 46 / 46 |
| Arabic | 36 / 36 | 38 / 38 |
| Hindi | 53 / 53 | 58 / 58 |
| Indonesian | 35 / 35 | 36 / 36 |

Examples of sound-to-word mappings in the recording credits include the following.

| Language | Sound | Recorded example |
| --- | --- | --- |
| Italian | /ɲ/ | [gnomi](https://en.wiktionary.org/wiki/gnomi), the plural of *gnomo* |
| Hindi | /ʈ/ | [टोप](https://en.wiktionary.org/wiki/टोप) |
| Hindi | /ɖʱ/ | [ढाल](https://en.wiktionary.org/wiki/ढाल), paired with डाल from the same speaker |
| Hindi | [kː] | [मक्का](https://en.wiktionary.org/wiki/मक्का) |
| Indonesian | /oj/ | [aboi](https://en.wiktionary.org/wiki/aboi) |

## Data and attribution

To trace a clip, open [About](https://lingfern.com/settings/about). Expand **IPA chart demonstrations** for the reference chart, **English IPA word list** for the English examples or **Additional IPA recordings** for the other inventories. Each entry links to its source and lists the contributor, terms and edits.

- [Classification](../src/app/fullIpa.ts) · [Inventory and recordings](../tests/reference.test.ts) · [Language comparisons](../tests/browser/ipa-languages.spec.ts) · [Playback and layout](../tests/browser/ipa-tables.spec.ts)
- The International Phonetic Association's 2026 chart supplies the adapted classification under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Recordings and application code retain their separate terms. The official chart and its reuse terms are available from the [International Phonetic Association](https://www.internationalphoneticassociation.org/content/ipa-chart).
- Per-file credits, source revisions, hashes and licences are in the [phoneme recording credits](../public/ipa/PHONEME_SOURCES.json) and [example credits](../public/ipa/SOURCES.json). Recordings came from Wikimedia Commons, including material credited to Dvortygirl. The IPA interactive chart is an external reference with separate audio terms.
- The [language recording credits](../public/ipa/LANGUAGE_SOURCES.json) include the source, speaker or project, licence, original hash, local hash and processing for each clip. Where applicable they also specify the archive member, excerpt boundaries and credits for a second source. Source hashes apply to the original audio file inside an archive. The builds serve local audio only.
- Word lists and demonstrations include [Wikimedia Commons and Lingua Libre](https://commons.wikimedia.org/wiki/Help:Lingua_Libre/Download_datasets), [Shtooka and other SWAC collections](https://fsi-languages.yojik.eu/audiocollections/audiocollections.html) and [Tofugu and WaniKani](https://github.com/tofugu/japanese-vocabulary-pronunciation-audio).
- Other readings come from [MLCommons Multilingual Spoken Words Corpus](https://mlcommons.org/datasets/multilingual-spoken-words/), [Google FLEURS](https://huggingface.co/datasets/google/fleurs), [Multilingual LibriSpeech](https://www.openslr.org/94/) and [Digital Green](https://huggingface.co/datasets/DigiGreen/Agri_STT_Benchmarking_Dataset). Mashael Muhanna read [لِنَعُدَّ الحَيَوَانَاتِ](https://storybookscanada.ca/stories/ar/0327/) and [صغير الحمار](https://storybookscanada.ca/stories/ar/0201/) for Storybooks Canada.
- [ipachart.com](https://www.ipachart.com/) is a layout reference. [Cambridge](https://dictionary.cambridge.org/us/help/phonetics) and [Oxford](https://www.oxfordlearnersdictionaries.com/about/english/pronunciation_english) informed English pronunciation and transcription decisions.
