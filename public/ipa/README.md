# IPA pronunciation recordings

[Lingfern](https://lingfern.com)

Simple shows one of 13 language inventories. Detailed compares up to two on the same IPA chart. Clear the last selection for the IPA reference chart. A solid ring marks the primary language and a dashed ring marks the comparison. Two rings mean the symbol occurs in both charts. Select **Phonemes only** to restrict each language’s rings to its phonemes, including loan phonemes. The two Chinese writing systems share one Mandarin inventory.

Select a symbol for its role and example in each language. Write phonemes between slashes / / and phones in brackets [ ]. In Simple, the Phones section groups allophones together. The tap in American English *butter* illustrates /t/ → [ɾ]. In Spanish *pero* and *perro*, /ɾ/ and /r/ distinguish words. Separate sections cover sound sequences, consonant length and tone. The application includes the inventories with its interface. This package supplies the recordings and the [41 General American catalogue entries](entries.json). Both views also include [ɾ] and [ʔ] for a total of 43 English entries.

The [126 sound mappings](full-sounds.json) use 125 recordings. Most illustrate IPA sounds in isolation. Some consonants include a carrier vowel. The [ʜ] and [ʢ] demonstrations use trilled epiglottal realizations. The five English diphthongs and two rhotic targets have English-specific recordings. The chart uses /əɹ/ for both stressed [ɝ] in *bird* and unstressed [ɚ] in *father*. These entries share a demonstration of vowel quality. The chart also has recordings for all 542 distinct language and example pairs and demonstrations for every entry across the 13 inventories. When two selected languages use different recordings for one symbol, select the symbol to hear the primary language first, then play either recording in the details. For example, Mandarin [ɚ] has its own recording.

## Recordings and credits

The [language recording credits](LANGUAGE_SOURCES.json) cover the additional example recordings and phonetic demonstrations in `languages/`. Each entry gives the language or general IPA scope, the exact example or sound, contributor, source link, revision, licence, source SHA-1, MP3 SHA-256 and processing. Sources include Wikimedia Commons, Lingua Libre, Shtooka and SWAC collections, Tofugu and WaniKani, MLCommons, Google FLEURS, Multilingual LibriSpeech, Storybooks Canada and Digital Green. Short excerpts can include surrounding sounds needed to hear the articulation. Archive members, cuts, secondary credits and explicit whole-sound uses of examples are recorded in the same file. The four Mandarin tones are separate excerpts of the syllable *ma*. The sound and example play the same recording for each tone. Source credits and the stated licence travel with each excerpt. The MP3s are independent works with their own terms.

The [English example credits](SOURCES.json) cover all 39 examples in `audio/`, recorded by Dvortygirl and shared on Wikimedia Commons under CC BY-SA 3.0. The [sound credits](PHONEME_SOURCES.json) identify the author, source page, original and local hashes, licence and conversion details for each file in `phonemes/`. Peter Isotalo, also credited as Karmosin, supplies 79 recordings. Denelson83 supplies 28, including 27 of the 28 chart vowels. Preserve the correct articulation and individual source credits when replacing recordings.

The original English example and chart recordings retain their source terms under [CC BY-SA 3.0](CC-BY-SA-3.0.txt), [CC BY-SA 4.0](CC-BY-SA-4.0.txt), CC0 or the public domain. The chart classification carries separate International Phonetic Association attribution.

## Listening to the recordings

Examples play at the recorded speed. Selected demonstrations use overlap-add or interpolation between adjacent pitch cycles to make brief transitions easier to hear. The Mandarin [uə] and [iu] demonstrations come from the same recordings as the examples 婚 and 胸. Listen to the examples for natural timing. The four Mandarin tone examples use the same recordings as their contours.

Processing varies by recording. It includes filtering low rumble, reducing steady background noise, removing stray sounds in pauses and fading excerpt boundaries. Short margins protect the beginning and end of playback. The manifests describe the edits and hashes for each file. For English words, `playback` identifies the chart copy in `audio/v2/`. The original files in `audio/` remain available for saved listening activities.

Install or update the IPA resource package to play all recordings offline. Lingfern serves the audio directly without contacting an external audio service.
