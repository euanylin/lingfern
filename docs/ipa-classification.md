# IPA chart and pronunciation recordings

The [IPA sound chart](https://lingfern.com/library/ipa) opens in Simple view. Simple groups 41 English phonemes and provides sound recordings and example words. Detailed uses the full IPA classification, with an optional overlay marking General American sounds and selected English variants. Detailed chart content stays English and left-to-right with every interface language.

## Classification and playback

Detailed includes 28 vowels in a schematic trapezoid, 59 pulmonic consonants, non-pulmonic consonants, other symbols, diacritics, suprasegmentals, and tones and word accents. Blank consonant slots are unspecified. Shaded slots mark articulations judged impossible. Affricates and ejectives are examples of productive combinations. English rhotic vowels and diphthongs are supplemental sections.

Detailed provides 126 sound controls backed by 125 local recordings. Diacritics, suprasegmentals, and tone notation serve as reference. With English marking enabled, circles show the original General American entries and dashed circles show /ɒ/, /ɜ/, /ɾ/, /ʔ/ and /ʍ/. The British transcription /ɜː/ uses /ɜ/ with the length mark. /ɝ/ and /ɚ/ share one recording. Some consonant recordings use carrier vowels, and the /ʜ/ and /ʢ/ recordings use trilled epiglottal realizations.

Lookup history reopens and focuses the selected sound. Sounds outside the Simple inventory open Detailed directly. Both views share one audio element and keep independent sound targets at 44px. Install the IPA resource group from [Library](https://lingfern.com/library) for offline playback.

## Data and attribution

- [English inventory](../public/ipa/entries.json) and [schema](../src/app/ipaTables.ts) define the 41 Simple entries. [Full classification](../src/app/fullIpa.ts) and [audio validation](../src/app/ipaFullAudio.ts) check the [Detailed sound index](../public/ipa/full-sounds.json). An older installed English package can still open Simple without the Detailed sound index.
- The International Phonetic Association's 2026 chart supplies the adapted classification under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Recordings and application code retain their separate terms. The official chart and its reuse terms are available from the [International Phonetic Association](https://www.internationalphoneticassociation.org/content/ipa-chart).
- Per-file credits, source revisions, hashes and licences are in the [phoneme recording credits](../public/ipa/PHONEME_SOURCES.json) and [example-word credits](../public/ipa/SOURCES.json). Recordings came from Wikimedia Commons, including material credited to Dvortygirl. The IPA interactive chart is an external reference with separate audio terms.
- [ipachart.com](https://www.ipachart.com/) was a layout reference. [Cambridge](https://dictionary.cambridge.org/help/phonetics.html) and [Oxford](https://www.oxfordlearnersdictionaries.com/about/english/pronunciation_english) informed English pronunciation and transcription decisions.

The local receipt `docs/history/2026-10-18-ipa-full-audio.md` records the October 18 expansion, including source checks, full FFmpeg decoding, retained predecessor bytes and the scope of Codex/AI review. Product layout belongs to the [interface specification](../Interface_Design.md).
