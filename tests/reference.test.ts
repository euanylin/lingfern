import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import chart from '../public/ipa/entries.json';
import fullAudio from '../public/ipa/full-sounds.json';
import grammar from '../public/grammar/entries.json';
import languageAudio from '../public/ipa/LANGUAGE_SOURCES.json';
import sources from '../content/ipa-audio-sources.json';
import phonemeSources from '../content/ipa-phoneme-sources.json';
import { ipaChartSchema, ipaSymbols } from '../src/app/ipaTables';
import { fullVowels, fullPlaces, fullConsonants, otherSymbolRows, affricates, nonPulmonic, diacritics, suprasegmentals, toneGroups } from '../src/app/fullIpa';
import { chartSounds, englishSamples, fullIpaAudioSchema, fullIpaSoundSymbols } from '../src/app/ipaFullAudio';
import { ipaComparison, ipaInventory, ipaQuerySymbol, isPhoneme, notation, simpleSection, sourceNotation } from '../src/app/ipaInventories';
import { ipaLanguages, readIpaPreferences, selectLanguages } from '../src/app/useIpaPreferences';

describe('IPA language inventories', () => {
  const english = ipaChartSchema.parse(chart).entries;
  const samples = {
    en: ['ɾ', 'ɝ', 'tʃ'], zh: ['ʈ͡ʂʰ', 'ɹ̩', '˧˩˧'], ja: ['ɴ', 'ɸ', 'ɯː'], ko: ['k͈', 't͡ɕʰ', 'ɰi'],
    fr: ['ɑ̃', 'œ', 'ɥ'], es: ['θ', 'r', 'ɾ'], de: ['p͡f', 'ç', 'yː'], pt: ['ɐ̃', 'ʎ', 'ɾ'],
    it: ['t͡s', 'd͡z', 'ʎ'], ru: ['tʲ', 'ɕː', 'ɨ'], ar: ['tˤ', 'ðˤ', 'ʕ'], hi: ['d̪ʱ', 'ʈʰ', 'ɽʱ'], id: ['ə', 'ɲ', 't̪'],
  };
  it('has one inventory per language and a unique, exact chart cell for each sound in every pairing', () => {
    expect([...ipaLanguages].sort()).toEqual(Object.keys(samples).sort());
    for (const language of ipaLanguages) {
      const { entries: full, index, variants, contrasts } = ipaComparison([language], english).profiles[0];
      expect(full.map(row => row.ipa)).toEqual(expect.arrayContaining(samples[language]));
      expect(full).toEqual(ipaInventory(language, english));
      expect([...index.keys()]).toEqual(full.map(row => row.ipa));
      expect(full.every(row => row.example.trim())).toBe(true);
      expect(new Set(full.map(row => row.ipa.normalize('NFC'))).size).toBe(full.length);
      expect(full.filter(row => row.english)).toHaveLength(language === 'en' ? 41 : 0);
      expect(full.every(row => row.ipa && !/[\s/\[\]]/.test(row.ipa))).toBe(true);
      for (const row of full) {
        const contrastive = ['phoneme', 'loan'].includes(row.kind);
        expect(isPhoneme(row)).toBe(contrastive);
        expect(notation(row)).toBe(contrastive ? `/${row.ipa}/` : `[${row.ipa}]`);
        expect(['vowel', 'consonant', 'loan'].includes(simpleSection(row))).toBe(contrastive);
        expect(!!row.from).toBe(['allophone', 'realization', 'neutralization'].includes(row.kind));
        if (row.kind === 'allophone') {
          expect(index.get(row.from)?.kind, `${language} /${row.from}/ → [${row.ipa}]`).toMatch(/^(phoneme|loan)$/);
          expect(variants.get(row.from)).toContain(row);
        }
        for (const other of contrasts.get(row.ipa) ?? []) {
          expect(contrastive && isPhoneme(other)).toBe(true);
          expect(row.example).not.toEqual(other.example);
          expect(contrasts.get(other.ipa)).toContain(row);
        }
      }
      for (const other of ipaLanguages.filter(other => other !== language)) {
        const { profiles, categories, cells: rendered } = ipaComparison([language, other], english);
        const cells = [...chartSounds, ...[...categories.values()].flat().map(item => item.ipa)];
        expect(new Set(cells)).toEqual(rendered);
        expect(new Set(cells).size).toEqual(cells.length);
        for (const { index, entries } of profiles) expect(cells.filter(s => index.has(s)).sort()).toEqual(entries.map(row => row.ipa).sort());
      }
    }
  });
  it('restores canonical IPA spellings without folding modifiers or full-width letters', () => {
    const symbols = new Set([...ipaComparison(ipaLanguages, english).cells, ...ipaComparison([], english).cells]);
    for (const symbol of symbols) {
      expect(ipaQuerySymbol(symbol.normalize('NFC'))).toBe(symbol);
      expect(ipaQuerySymbol(symbol.normalize('NFD'))).toBe(symbol);
    }
    for (const value of ['ｐ', 'ph', 'pʰ', 'tʲ', 't͡s']) expect(ipaQuerySymbol(value)).toBe(value);
  });
  it('uses the same analysis for cached English transcriptions without altering the catalogue', () => {
    const old = english.map(entry => entry.example === 'father' ? { ...entry, transcription: '/ˈfɑðɚ/' } : entry.example === 'bird' ? { ...entry, transcription: '/bɝd/' } : entry);
    expect(ipaInventory('en', old)).toEqual(ipaInventory('en', english));
    expect(old.find(entry => entry.ipa === 'ɚ')?.transcription).toBe('/ˈfɑðɚ/');
  });
  it('keeps segment status and examples separate even when the same symbol is selected', () => {
    const [american, castilian] = ipaComparison(['en', 'es'], english).profiles;
    expect(american.index.get('ɾ')).toMatchObject({ kind: 'allophone', from: 't', example: 'butter' });
    expect(castilian.index.get('ɾ')).toMatchObject({ kind: 'phoneme', example: 'pero' });
    expect(american.index.has('ɒ')).toBe(false);
    expect(castilian.index.has('β')).toBe(false);
    expect(castilian.index.get('β̞')?.from).toBe('b');
    expect(ipaInventory('fr', english).some(row => row.ipa === 'ɑ')).toBe(false);
    expect(ipaInventory('de', english).some(row => row.ipa === 'i')).toBe(false);
  });
  it('distinguishes examples of one phoneme from realizations of a longer form, quantity and tones', () => {
    const [en, zh, ja, ko, pt, de, it, fr, ar, id] = ipaComparison(['en', 'zh', 'ja', 'ko', 'pt', 'de', 'it', 'fr', 'ar', 'id'], english).profiles;
    expect(en.variants.get('t')?.map(notation)).toEqual(['[ɾ]', '[ʔ]']);
    expect(en.index.get('l')?.category).toBe('lateral');
    expect(en.index.get('ɝ')).toMatchObject({ kind: 'realization', from: 'əɹ', english: { transcription: '/bəɹd/' } });
    expect(en.index.get('ɚ')).toMatchObject({ kind: 'realization', from: 'əɹ', english: { transcription: '/ˈfɑðəɹ/' } });
    expect(en.index.get('ɑ')?.english?.transcription).toBe(en.index.get('ɚ')?.english?.transcription);
    expect(zh.index.get('ɚ')).toMatchObject({ kind: 'phone', example: '儿 ér' });
    expect(zh.index.get('ɚ')?.from).toBeUndefined();
    expect(zh.index.get('ɤ')).toMatchObject({ kind: 'allophone', from: 'ə' });
    expect(zh.index.get('ɻ̩')?.category).toBe('syllabic');
    expect(zh.entries.filter(row => simpleSection(row) === 'vowel').map(notation)).toEqual(['/i/', '/y/', '/u/', '/a/', '/ə/']);
    expect(zh.entries.filter(row => row.kind === 'tone').map(sourceNotation)).toEqual(['T1', 'T2', 'T3', 'T4']);
    expect(zh.index.get('iau')?.kind).toBe('sequence');
    expect(zh.index.get('t͡ɕʰ')?.kind).toBe('phoneme');
    expect(ja.index.get('ɴ')).toMatchObject({ kind: 'realization', from: 'N' });
    expect(ja.index.get('kː')).toMatchObject({ kind: 'realization', from: 'Qk' });
    expect(ko.index.get('t̚')).toMatchObject({ kind: 'neutralization', from: 's' });
    expect(pt.index.get('ɐ̃')).toMatchObject({ kind: 'realization', from: 'aN' });
    expect(de.index.get('ɐ')).toMatchObject({ kind: 'realization', from: 'əʁ' });
    expect(it.index.get('kː')?.kind).toBe('geminate');
    expect(fr.index.get('ŋ')?.kind).toBe('loan');
    expect(notation(ar.index.get('aj')!)).toBe('[aj]');
    expect(notation(id.index.get('aj')!)).toBe('/aj/');
    for (const pair of [['ar', 'id'], ['id', 'ar']] as const) {
      const { categories } = ipaComparison([...pair], english);
      expect(categories.get('diphthong')?.find(row => row.ipa === 'aj')).toEqual({ ipa: 'aj', group: 'vowel' });
    }
  });
  it('ties local recordings to exact words or whole sounds, with hashes and provenance', () => {
    const used = new Set<string>();
    const languages = new Set<string>();
    const inventory = ipaComparison(ipaLanguages, english);
    const reference = ipaComparison([], english);
    const origins = [
      ['https://commons.wikimedia.org/wiki/File:', 'https://upload.wikimedia.org/wikipedia/commons/'],
      ['https://fsi-languages.yojik.eu/audiocollections/detailled/', 'https://fsi-languages.yojik.eu/audiocollections/detailled/'],
      ['https://github.com/tofugu/japanese-vocabulary-pronunciation-audio/blob/', 'https://raw.githubusercontent.com/tofugu/japanese-vocabulary-pronunciation-audio/'],
      ['https://mlcommons.org/datasets/multilingual-spoken-words/', 'https://mswc.mlcommons-storage.org/audio/'],
      ['https://huggingface.co/datasets/google/fleurs/blob/', 'https://huggingface.co/datasets/google/fleurs/resolve/'],
      ['https://huggingface.co/datasets/facebook/multilingual_librispeech/blob/', 'https://huggingface.co/datasets/facebook/multilingual_librispeech/resolve/'],
      ['https://huggingface.co/datasets/DigiGreen/Agri_STT_Benchmarking_Dataset/blob/', 'https://huggingface.co/datasets/DigiGreen/Agri_STT_Benchmarking_Dataset/resolve/'],
      ['https://storybookscanada.ca/stories/ar/', 'https://storybookscanada.ca/audio/ar/'],
    ];
    for (const row of languageAudio) {
      const entries = inventory.profiles.find(p => p.language === row.language)?.entries;
      if (row.kind === 'word') {
        expect(entries?.some(item => item.example === row.label), row.title).toBe(true);
        languages.add(row.language);
      } else {
        expect(row.kind).toBe('sound');
        expect((row.language === 'ipa' ? inventory.cells.has(row.label) || reference.cells.has(row.label) : entries?.some(item => item.ipa === row.label)), row.title).toBe(true);
        if (fullIpaSoundSymbols.includes(row.label)) {
          expect(englishSamples.has(row.label)).toBe(true);
          expect(row.language).toBe('zh');
        }
      }
      const index = __LINGFERN_IPA_AUDIO_INDEX__[row.language];
      expect((row.kind === 'word' ? index?.words : index?.sounds)?.[row.label]).toBe(row.path);
      if (row.demonstrates) {
        expect(row.kind).toBe('word');
        expect(entries?.some(item => item.ipa === row.demonstrates)).toBe(true);
        expect(index?.sounds[row.demonstrates]).toBe(row.path);
      }
      expect(row.path).toBe(`/ipa/languages/${row.language}-${row.sha256.slice(0, 14)}.mp3`);
      expect(used.has(row.path)).toBe(false);
      used.add(row.path);
      expect(createHash('sha256').update(readFileSync('public' + row.path)).digest('hex')).toBe(row.sha256);
      expect(row.duration).toBeGreaterThan(0);
      expect(row.changes).toBeTruthy();
      for (const credit of [row, ...(row.additionalSources ?? [])]) {
        expect(credit.originalSha1).toMatch(/^[a-f0-9]{40}$/);
        expect(origins.some(([page, file]) => credit.source.startsWith(page) && credit.originalUrl.startsWith(file)), credit.title).toBe(true);
        expect(credit.author && credit.license && credit.revision).toBeTruthy();
        expect(credit.licenseUrl).toMatch(/^https:\/\/(creativecommons\.org\/|commons\.wikimedia\.org\/wiki\/Template:PD-)/);
      }
      if (row.originalUrl.endsWith('.tar.gz')) {
        expect(row.member).toMatch(row.originalUrl.includes('/multilingual_librispeech/')
          ? /^\d+_\d+_\d+\.flac$/ : /^[^/]+\/.+\.(wav|opus)$/);
      }
    }
    expect(languages).toEqual(new Set(ipaLanguages));
  });
  it('covers every sound and example without borrowing a comparison language’s recordings', () => {
    const audio = __LINGFERN_IPA_AUDIO_INDEX__;
    for (const symbol of ipaComparison([], english).cells) {
      expect(fullIpaSoundSymbols.includes(symbol) && !englishSamples.has(symbol) || audio.ipa?.sounds[symbol], symbol).toBeTruthy();
    }
    for (const language of ipaLanguages) {
      for (const item of ipaInventory(language, english)) {
        const { ipa } = item;
        const catalogue = (!englishSamples.has(ipa) || language === 'en') && fullIpaSoundSymbols.includes(ipa);
        expect(catalogue || audio[language]?.sounds[ipa] || audio.ipa?.sounds[ipa], `${language} ${ipa}`).toBeTruthy();
        const example = language === 'zh' && item.kind === 'tone'
          ? audio.zh?.sounds[ipa] : item.english?.audio ?? audio[language]?.words[item.example!];
        expect(example, `${language} ${ipa} ${item.example}`).toBeTruthy();
      }
    }
  });
  it('recovers invalid preferences and keeps ordered selections within bounds', () => {
    const fallback = { primary: 'en', marks: true };
    for (const value of [undefined, '', '{', 'null', '{"primary":"constructor"}', '{"primary":"zh-Hant"}']) expect(readIpaPreferences(value)).toEqual(fallback);
    const pair = readIpaPreferences('{"primary":"ar","comparison":"ko","marks":false}');
    expect(selectLanguages(pair, ['ar','ko','zh'], true)).toBe(pair);
    const reference = selectLanguages({ primary: 'ar', marks: false }, [], true);
    expect(readIpaPreferences(JSON.stringify(reference))).toEqual({ primary: 'ar', marks: false, reference: true });
    expect(selectLanguages(reference, ['ar'], true)).toEqual({ primary: 'ar', marks: false });
    expect(selectLanguages(pair, [], false)).toBe(pair);
    expect(selectLanguages(pair, ['ko'], true)).toEqual({ primary: 'ko', marks: false });
    expect(selectLanguages(pair, ['es'], false)).toEqual({ primary: 'es', comparison: 'ko', marks: false });
    expect(selectLanguages(pair, ['ko'], false)).toEqual({ primary: 'ko', marks: false });
    const restricted = readIpaPreferences('{"primary":"en","comparison":"es","phonemesOnly":true}');
    expect(selectLanguages(restricted, ['es'], true)).toEqual({ primary: 'es', marks: true, phonemesOnly: true });
    expect(readIpaPreferences(JSON.stringify(selectLanguages(restricted, [], true)))).toEqual({ ...fallback, phonemesOnly: true, reference: true });
    expect(readIpaPreferences('{"primary":"en","phonemesOnly":"true"}')).toEqual(fallback);
    for (const invalid of ['zz','ja',2]) expect(readIpaPreferences(JSON.stringify({ primary: 'ja', comparison: invalid, marks: 'off' }))).toEqual({ primary: 'ja', marks: true });
  });
});

describe('offline references', () => {
  const tones = toneGroups.flatMap(([, rows]) => [...rows]);
  it('favours one recorder per IPA sound family while keeping exact articulations and word credits', () => {
    for (const symbol of ['f', 'v', 'ɮ']) expect(phonemeSources.find(source => source.ipa.includes(symbol))?.author).toBe('Peter Isotalo');
    const vowels = fullVowels.flatMap(row => row.cells.flatMap(([, left, right]) => [left, right].filter(symbol => symbol != null)));
    expect(vowels.filter(symbol => phonemeSources.find(source => source.ipa.includes(symbol))?.author.includes('Denelson83'))).toHaveLength(27);
    expect(phonemeSources.find(source => source.ipa.includes('ɛ'))?.author).toBe('RoachPeter');
    expect(phonemeSources.find(source => source.ipa.includes('ɹ'))?.author).toBe('Erutuon');
    expect(sources).toHaveLength(39);
    expect(new Set(sources.map(source => source.author))).toEqual(new Set(['Dvortygirl']));
  });
  it('provides a licensed local recording for all 126 independent sounds without changing the English inventory', () => {
    expect(fullIpaSoundSymbols).toHaveLength(126);
    expect(fullIpaAudioSchema.parse(fullAudio)).toEqual(fullAudio);
    expect(fullAudio.entries.map(entry => entry.ipa).sort()).toEqual([...fullIpaSoundSymbols].sort());
    expect(phonemeSources).toHaveLength(125);
    for (const entry of fullAudio.entries) {
      const source = phonemeSources.find(source => source.path === entry.soundAudio);
      expect(source?.ipa).toContain(entry.ipa);
      expect(source?.author.trim()).toBeTruthy();
      expect(source?.source).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
      expect(['CC BY-SA 3.0', 'CC BY-SA 4.0', 'CC0', 'Public domain']).toContain(source?.license);
      expect(createHash('sha256').update(readFileSync('public' + entry.soundAudio)).digest('hex')).toBe(source?.sha256);
    }
    for (const english of chart.entries) expect(fullAudio.entries.find(entry => entry.ipa === english.ipa)?.soundAudio).toBe(english.soundAudio);
    for (const [symbol] of [...diacritics, ...suprasegmentals, ...tones]) expect(fullAudio.entries.some(entry => entry.ipa === symbol)).toBe(false);
    const groups = new Map<string, string[]>();
    for (const entry of fullAudio.entries) {
      const hash = createHash('sha256').update(readFileSync('public' + entry.soundAudio)).digest('hex');
      groups.set(hash, [...(groups.get(hash) ?? []), entry.ipa]);
    }
    expect([...groups.values()].filter(symbols => symbols.length > 1)).toEqual([['ɝ', 'ɚ']]);
  });
  it('rejects incomplete, duplicated, unknown or unsafe full-chart recording catalogues', () => {
    for (const entries of [fullAudio.entries.slice(1), [...fullAudio.entries.slice(1), fullAudio.entries[1]], [{ ...fullAudio.entries[0], ipa: 'not-a-sound' }, ...fullAudio.entries.slice(1)]]) expect(fullIpaAudioSchema.safeParse({ ...fullAudio, entries }).success).toBe(false);
    for (const soundAudio of ['https://example.com/audio.mp3', '/ipa/phonemes/../sound-41.mp3', '/ipa/phonemes/sound-41.mp3?redirect=1']) expect(fullIpaAudioSchema.safeParse({ ...fullAudio, entries: [{ ...fullAudio.entries[0], soundAudio }, ...fullAudio.entries.slice(1)] }).success).toBe(false);
  });
  it('keeps versioned chart words local and the original learning recordings intact', () => {
    for (const source of sources) {
      expect(createHash('sha256').update(readFileSync('public' + source.path)).digest('hex')).toBe(source.sha256);
      if (source.playback) {
        expect(source.playback.path).toBe(`/ipa/audio/v2/${source.word}.mp3`);
        expect(source.playback.duration).toBeGreaterThan(source.duration);
      }
    }
    for (const audio of ['https://example.com/now.mp3', '/ipa/audio/v2/../now.mp3', '/ipa/audio/v3/now.mp3', '/ipa/audio/v2/now.mp3?redirect=1']) expect(ipaChartSchema.safeParse({ ...chart, entries: [{ ...chart.entries[0], audio }, ...chart.entries.slice(1)] }).success).toBe(false);
  });
  it('includes the full chart with exactly one placement for every installed English recording', () => {
    const vowels = fullVowels.flatMap(row => row.cells.flatMap(([, left, right]) => [left, right].filter(Boolean)));
    expect(vowels).toHaveLength(28);
    const consonants = fullConsonants.flatMap(([, ...cells]) => { expect(cells).toHaveLength(fullPlaces.length); return cells.flat().filter(symbol => symbol && symbol !== '—'); });
    expect(consonants).toHaveLength(59);
    expect(fullPlaces).toHaveLength(11);
    const symbols: (string | null)[] = [...vowels, ...consonants, ...otherSymbolRows.flatMap(([symbols]) => [...symbols]), ...affricates.map(([s]) => s), ...englishSamples];
    expect(new Set(symbols).size).toBe(symbols.length);
    expect(symbols.filter(symbol => ipaSymbols.includes(symbol!)).sort()).toEqual([...ipaSymbols].sort());
    expect(nonPulmonic.flatMap(([, rows]) => rows.map(([symbol]) => symbol))).toHaveLength(14);
    expect(nonPulmonic.map(([title, rows]) => [title, ...rows.map(([symbol, place]) => `${symbol} ${place}`)])).toEqual([
      ['Clicks', 'ʘ Bilabial', 'ǀ Dental', 'ǃ (Post)alveolar', 'ǂ Palatoalveolar', 'ǁ Alveolar lateral'],
      ['Voiced implosives', 'ɓ Bilabial', 'ɗ Dental/alveolar', 'ʄ Palatal', 'ɠ Velar', 'ʛ Uvular'],
      ['Ejectives', 'pʼ Bilabial', 'tʼ Dental/alveolar', 'kʼ Velar', 'sʼ Alveolar fricative'],
    ]);
    expect(diacritics).toHaveLength(31); expect(suprasegmentals).toHaveLength(9); expect(tones).toHaveLength(14);
    expect(otherSymbolRows.flatMap(([symbols]) => [...symbols])).toHaveLength(10);
    expect(otherSymbolRows.find(([symbols]) => symbols.length === 2)).toEqual([['ɕ', 'ʑ'], 'Alveolo-palatal fricatives']);
    expect(toneGroups.map(([name, rows]) => [name, rows.length])).toEqual([['Level', 7], ['Contour', 7]]);
  });
  it('places exactly the existing English inventory on the IPA axes with correct pair slots', () => {
    expect(ipaSymbols).toHaveLength(41);
    expect(new Set(ipaSymbols).size).toBe(41);
    expect([...ipaSymbols].sort()).toEqual(chart.entries.map(entry => entry.ipa).sort());
    expect(ipaChartSchema.parse(chart)).toEqual(chart);
    const english = new Map(chart.entries.map(entry => [entry.ipa, entry]));
    for (const [manner, ...cells] of fullConsonants) {
      const category = manner === 'Plosive' ? 'stop' : manner === 'Lateral approximant' ? 'approximant' : manner.toLowerCase();
      for (const cell of cells) for (const [slot, symbol] of cell.entries()) {
        const entry = symbol && english.get(symbol);
        if (!entry) continue;
        expect(entry).toMatchObject({ group: 'consonant', category, voicing: slot ? 'voiced' : 'voiceless' });
        const other = cell[1 - slot];
        if (other && english.has(other)) expect(entry.pair).toBe(other);
      }
    }
    for (const [symbol, label] of affricates) {
      const entry = english.get(symbol);
      if (entry) expect(entry).toMatchObject({ group: 'consonant', category: 'affricate', voicing: label.split(' ')[0].toLowerCase() });
    }
    expect(english.get('tʃ')?.pair).toBe('dʒ');
    expect(english.get('w')).toMatchObject({ group: 'consonant', category: 'approximant', voicing: 'voiced' });
    for (const { cells } of fullVowels) for (const [, left, right] of cells) {
      for (const symbol of [left, right]) {
        if (!symbol || !english.has(symbol)) continue;
        expect(english.get(symbol)?.category).toBe('simple-vowel');
        expect(symbol === right).toBe(['u', 'ʊ', 'ɔ'].includes(symbol));
      }
    }
    expect(fullVowels.find(row => row.height === 'Open-mid')?.cells.at(-1)).toEqual([91, 'ʌ', 'ɔ']);
    expect(fullVowels.find(row => row.height === 'Near-close')?.cells).toEqual([[24, 'ɪ', 'ʏ'], [82, null, 'ʊ']]);
    const lateral = fullConsonants.find(([manner]) => manner === 'Lateral approximant')!;
    expect(lateral[1 + fullPlaces.indexOf('Alveolar')]).toEqual([null, 'l']);
    expect(otherSymbolRows).toContainEqual([['w'], 'Voiced labial-velar approximant']);
    expect([...englishSamples].sort()).toEqual(chart.entries.filter(row => ['rhotic-vowel', 'diphthong'].includes(row.category)).map(row => row.ipa).sort());
  });
  it('rejects missing, duplicate, non-English or unsafe chart data instead of silently omitting sounds', () => {
    for (const entries of [chart.entries.slice(1), [...chart.entries.slice(1), chart.entries[1]], [{ ...chart.entries[0], ipa: 'ɬ' }, ...chart.entries.slice(1)], [{ ...chart.entries[0], soundAudio: 'https://example.com/audio.mp3' }, ...chart.entries.slice(1)]]) expect(ipaChartSchema.safeParse({ ...chart, entries }).success).toBe(false);
  });
  it('provides separate licensed sound and word recordings, categories, and reciprocal voicing pairs', () => {
    expect(chart.entries).toHaveLength(41);
    expect(new Set(chart.entries.map(entry => entry.ipa)).size).toBe(chart.entries.length);
    expect(new Set(chart.entries.map(entry => entry.group))).toEqual(new Set(['vowel', 'consonant']));
    expect(new Set(chart.entries.map(entry => entry.category))).toEqual(new Set(['simple-vowel', 'rhotic-vowel', 'diphthong', 'stop', 'fricative', 'affricate', 'nasal', 'approximant']));
    for (const entry of chart.entries) {
      expect(entry.before + entry.bold + entry.after).toBe(entry.example);
      expect(entry.soundAudio).not.toBe(entry.audio);
      const source = sources.find(item => (item.playback?.path ?? item.path) === entry.audio);
      expect(source?.word).toBe(entry.example);
      expect(source?.license).toBe('CC BY-SA 3.0');
      expect(createHash('sha256').update(readFileSync('public' + entry.audio)).digest('hex')).toBe((source?.playback ?? source)?.sha256);
      const soundSource = phonemeSources.find(item => item.path === entry.soundAudio);
      expect(soundSource?.ipa).toContain(entry.ipa);
      expect(['CC BY-SA 3.0', 'CC BY-SA 4.0', 'CC0', 'Public domain']).toContain(soundSource?.license);
      expect(createHash('sha256').update(readFileSync('public' + entry.soundAudio)).digest('hex')).toBe(soundSource?.sha256);
      if (entry.pair) expect(chart.entries.find(other => other.ipa === entry.pair)?.pair).toBe(entry.ipa);
    }
  });
  it('shares only the documented rhotic demo and identical example words, never different sound contrasts', () => {
    const groups = (kind: 'soundAudio' | 'audio') => {
      const hashes = new Map<string, typeof chart.entries>();
      for (const entry of chart.entries) {
        const hash = createHash('sha256').update(readFileSync('public' + entry[kind])).digest('hex');
        hashes.set(hash, [...(hashes.get(hash) ?? []), entry]);
      }
      return [...hashes.values()].filter(entries => entries.length > 1);
    };
    expect(groups('soundAudio').map(entries => entries.map(entry => entry.ipa))).toEqual([['ɝ', 'ɚ']]);
    const words = groups('audio');
    expect(words.map(entries => entries.map(entry => entry.ipa))).toEqual([['ɑ', 'ɚ'], ['oʊ', 'ɡ']]);
    for (const entries of words) expect(new Set(entries.map(entry => entry.example)).size).toBe(1);
    expect(JSON.parse(readFileSync('public/ipa/PHONEME_SOURCES.json', 'utf8'))).toEqual(phonemeSources);
    expect(JSON.parse(readFileSync('public/ipa/SOURCES.json', 'utf8'))).toEqual(sources);
  });
  it('has searchable multilingual question-led usage entries without unsupported CEFR labels', () => {
    expect(grammar.entries).toHaveLength(191);
    expect(grammar.entries.every(entry => !('level' in entry))).toBe(true);
    expect(new Set(grammar.entries.map(entry => entry.id)).size).toBe(grammar.entries.length);
    for (const entry of grammar.entries) for (const locale of ['zh-Hans', 'zh-Hant', 'en'] as const) {
      expect(entry.title[locale].length).toBeGreaterThan(0);
      expect(entry.question[locale].length).toBeGreaterThan(0);
      expect(entry.summary[locale].length).toBeGreaterThan(0);
      expect(entry.usage[locale].length).toBeGreaterThan(40);
      expect(entry.pitfall[locale].length).toBeGreaterThan(15);
    }
    for (const entry of grammar.entries) {
      expect(entry.contrast.length).toBeGreaterThan(0);
      expect(entry.examples.length).toBeGreaterThanOrEqual(3);
      expect(new Set(entry.examples).size).toBe(entry.examples.length);
      for (const related of entry.related) expect(grammar.entries.some(other => other.id === related)).toBe(true);
    }
    const ids = grammar.entries.map(entry => entry.id).sort();
    for (const locale of ['ja', 'ko', 'fr', 'es', 'de', 'pt', 'it', 'ru', 'ar', 'hi', 'id']) {
      const overlay = JSON.parse(readFileSync(`public/grammar/i18n/${locale}.json`, 'utf8')) as Record<string, { title: string; question: string; summary: string; usage: string; pitfall: string; keywords: string[] }>;
      expect(Object.keys(overlay).sort(), locale).toEqual(ids);
      for (const entry of grammar.entries) {
        const item = overlay[entry.id];
        expect(item.title.length, `${locale} ${entry.id} title`).toBeGreaterThan(0);
        expect(item.question.length, `${locale} ${entry.id} question`).toBeGreaterThan(0);
        expect(item.summary.length, `${locale} ${entry.id} summary`).toBeGreaterThan(0);
        expect(item.usage.length, `${locale} ${entry.id} usage`).toBeGreaterThan(40);
        expect(item.pitfall.length, `${locale} ${entry.id} pitfall`).toBeGreaterThan(15);
        expect(item.keywords.length, `${locale} ${entry.id} keywords`).toBeGreaterThan(0);
        expect(Object.keys(item).sort(), `${locale} ${entry.id}`).toEqual(['keywords', 'pitfall', 'question', 'summary', 'title', 'usage']);
      }
    }
  });
});
