import { readFile } from 'node:fs/promises';
import { expect, it, vi } from 'vitest';
import { inflections } from '../src/shared/morphology-rules';
import supplement from '../src/shared/dictionary-inflections.json';
import { lookupDictionary, lookupDictionarySense } from '../src/shared/dictionary';

it('resolves inflections within the loaded dictionary and keeps exact and declared matches first', async () => {
  const base = '/dictionary/oewn-2025/';
  const load = vi.fn(async (url: string) => new Response(await readFile('public' + url, 'utf8')));
  vi.stubGlobal('fetch', load);
  try {
    const exact = await lookupDictionary('writing');
    expect(exact.matched).toBe('writing');
    expect(load.mock.calls).toEqual([[base + 'w.json', { signal: expect.any(AbortSignal) }]]);
    const words = {
      writes: 'write', notes: 'note', miles: 'mile', dates: 'date', cares: 'care', rides: 'ride', hopes: 'hope',
      does: 'do', says: 'say', ties: 'tie', dies: 'die', spies: 'spy', studies: 'study', cookies: 'cookie',
      boxes: 'box', buses: 'bus', dishes: 'dish', classes: 'class', lenses: 'lens', precises: 'precis',
      hoped: 'hope', hoping: 'hope', hopped: 'hop', hopping: 'hop', rated: 'rate', coded: 'code',
      lived: 'live', cared: 'care', phoned: 'phone', walked: 'walk', stopped: 'stopped',
      kiting: 'kite', sliming: 'slime', pared: 'pare', retying: 'retie', congeed: 'congee',
      headscarves: 'headscarf', afterlives: 'afterlife', meatloaves: 'meatloaf', anticking: 'antic',
      women: 'woman', fishermen: 'fisherman', wives: 'wife', lives: 'life', children: 'child', mice: 'mouse',
      singed: 'singe', swinged: 'swinge', sang: 'sang', swung: 'swing', singing: 'singing', dinged: 'ding',
      babysat: 'babysit', overate: 'overeat', dreamed: 'dreamed', smelled: 'smell', bought: 'buy', good: 'good',
      schoolchildren: 'schoolchild', snowmen: 'snowman', freshmen: 'freshman',
      smaller: 'smaller', smallest: 'small', shorter: 'short', tallest: 'tall', nicest: 'nice', oldest: 'old',
      newer: 'new', newest: 'new', safer: 'safe', safest: 'safe', calmer: 'calm', keenest: 'keen',
      likelier: 'likely', noblest: 'noble', subtler: 'subtle', remotest: 'remote',
      rates: 'rates', running: 'running', saw: 'saw', took: 'take', written: 'written',
    };
    for (const [word, lemma] of Object.entries(words)) {
      const { matched, senses } = await lookupDictionary(word);
      expect(matched, word).toBe(lemma);
      expect(senses.length, word).toBeGreaterThan(0);
      expect(await lookupDictionarySense(senses[0].id)).toEqual({ term: lemma, definition: senses[0].definition });
    }
    for (const word of ['humen', 'romen', 'wriites', 'gooder', 'badder', 'weest', 'bookest', 'lissomer']) expect((await lookupDictionary(word)).senses).toEqual([]);
    const files = new Set(['forms.json', ...Object.keys(words).map(word => word[0] + '.json')]);
    expect(load.mock.calls.map(([url]) => url).sort()).toEqual([...files].map(file => base + file).sort());
  } finally { vi.unstubAllGlobals(); }
});

it('keeps ambiguous verb bases separate and leaves exact entries untouched', async () => {
  vi.stubGlobal('fetch', async (url: string) => new Response(await readFile('public' + url, 'utf8')));
  try {
    for (const [term, first, other] of [['routed', 'rout', 'route'], ['routing', 'rout', 'route'], ['tinged', 'ting', 'tinge']]) {
      const entry = await lookupDictionary(term);
      expect(entry).toMatchObject({ matched: first, alternatives: [other] });
      expect(entry.senses).toEqual((await lookupDictionary(first)).senses);
      const alternative = await lookupDictionary(other);
      expect(alternative.alternatives).toBeUndefined();
      expect(await lookupDictionarySense(alternative.senses[0].id)).toMatchObject({ term: other });
    }
    for (const term of ['singed', 'hopping', 'singing', 'hoped', 'children', 'has', 'senses']) {
      expect((await lookupDictionary(term)).alternatives, term).toBeUndefined();
    }
  } finally { vi.unstubAllGlobals(); }
});

it('checks each supplemental form against the English analysis and its installed word senses', async () => {
  vi.stubGlobal('fetch', async (url: string) => new Response(await readFile('public' + url, 'utf8')));
  try {
    const parts = { N: 'noun', V: 'verb', Adj: 'adjective', Adv: 'adverb' } as const;
    for (const [word, base] of Object.entries(supplement.forms)) {
      const { matched, senses } = await lookupDictionary(word);
      expect(matched, word).toBe(base);
      const readings = inflections(word).filter(edge => edge.base === base);
      expect(readings.some(edge => senses.some(sense => sense.pos === parts[edge.from])), word).toBe(true);
    }
    for (const word of ['singed', 'swinged']) {
      expect((await lookupDictionary(word)).senses.some(sense => sense.definition === 'burn superficially or lightly'), word).toBe(true);
    }
  } finally { vi.unstubAllGlobals(); }
});

it('checks the final word of compounds and keeps noun readings distinct from phrasal verbs', async () => {
  vi.stubGlobal('fetch', async (url: string) => new Response(await readFile('public' + url, 'utf8')));
  try {
    const forms = {
      quizzes: 'quiz', fizzes: 'fizz', 'pop quizzes': 'pop quiz', 'hot potatoes': 'hot potato',
      'cherry tomatoes': 'cherry tomato', 'football heroes': 'football hero', 'grand pianos': 'grand piano',
      'upset stomachs': 'upset stomach', 'clock radios': 'clock radio', 'bay leaves': 'bay leaf',
      'still lifes': 'still life', 'red dwarfs': 'red dwarf', 'red dwarves': 'red dwarf',
      'wild mangos': 'wild mango', 'wild mangoes': 'wild mango', 'cloven hoofs': 'cloven hoof', 'cloven hooves': 'cloven hoof',
      'computer mouses': 'computer mouse', 'computer mice': 'computer mouse', 'portuguese men-of-war': 'portuguese man-of-war',
      'take off': 'take off', 'call ups': 'call up', 'test drives': 'test drive', 'ice skated': 'ice skate',
    };
    for (const [term, base] of Object.entries(forms)) {
      const result = await lookupDictionary(term);
      expect(result.matched, term).toBe(base);
      expect(result.senses.length, term).toBeGreaterThan(0);
    }
    for (const [term, suggestion] of [
      ['quizes', 'quiz'], ['pop quizes', 'pop quiz'], ['potatos', 'potato'], ['hot potatos', 'hot potato'],
      ['cherry tomatos', 'cherry tomato'], ['football heros', 'football hero'], ['grand pianoes', 'grand piano'],
      ['upset stomaches', 'upset stomach'], ['clock radioes', 'clock radio'], ['bay leafs', 'bay leaf'],
      ['portuguese man-of-wars', 'portuguese man-of-war'], ['take offs', 'take off'], ['go outing', 'go out'],
      ['stand bies', 'stand by'], ['let goes', 'let go'],
    ]) expect(await lookupDictionary(term), term).toMatchObject({ matched: term, suggestion, senses: [] });
  } finally { vi.unstubAllGlobals(); }
});

it('inflects verbs in phrases without changing the object or particle', async () => {
  vi.stubGlobal('fetch', async (url: string) => new Response(await readFile('public' + url, 'utf8')));
  try {
    for (const [term, base] of Object.entries({
      'took place': 'take place', 'made sense': 'make sense', 'looked up': 'look up', 'gave up': 'give up',
      'taking off': 'take off', 'went on': 'go on', 'getting rid of': 'get rid of', 'had a look': 'have a look',
      'lies down': 'lie down', 'lying down': 'lie down', 'stood up': 'stand up', 'saw through': 'see through',
      'ice skated': 'ice skate', 'dry cleaned': 'dry clean', 'test drove': 'test drive', 'bar hopping': 'bar hop',
      'fixt up': 'fix up',
    })) {
      const result = await lookupDictionary(term);
      expect(result.matched, term).toBe(base);
      expect(result.senses.some(sense => sense.pos === 'verb'), term).toBe(true);
    }
    for (const [term, suggestion] of Object.entries({
      'take places': 'take place', 'make senses': 'make sense', 'have a looks': 'have a look',
      'go to beds': 'go to bed', 'take cares': 'take care', 'test drived': 'test drive',
    })) expect(await lookupDictionary(term), term).toMatchObject({ matched: term, suggestion, senses: [] });
    for (const term of ['goed on', 'lookked up', 'wolves down', 'lice up', 'ices skate', 'dried clean', 'warmer up', 'went apples']) {
      expect((await lookupDictionary(term)).senses, term).toEqual([]);
    }
    expect((await lookupDictionary('tied up')).matched).toBe('tied up');
    expect((await lookupDictionary('call ups')).matched).toBe('call up');
  } finally { vi.unstubAllGlobals(); }
});

it('uses attested doubling for inferred verbs and preserves single-consonant variants', async () => {
  vi.stubGlobal('fetch', async (url: string) => new Response(await readFile('public' + url, 'utf8')));
  try {
    for (const suffix of ['ed', 'ing']) {
      for (const base of ['deter', 'debug', 'format', 'overlap', 'abhor', 'aver', 'inter', 'demur', 'ad-lib', 'window-shop']) {
        const single = base + suffix, doubled = base + base.at(-1) + suffix;
        expect(await lookupDictionary(single), single).toMatchObject({ matched: single, suggestion: base, senses: [] });
        expect(inflections(single).some(edge => edge.base === base), single).toBe(false);
        expect((await lookupDictionary(doubled)).senses.length, doubled).toBeGreaterThan(0);
        expect(inflections(doubled).some(edge => edge.base === base), doubled).toBe(true);
      }
      for (const base of ['travel', 'cancel', 'label', 'benefit', 'worship', 'combat', 'bias', 'program', 'soft-pedal']) {
        for (const word of [base + suffix, base + base.at(-1) + suffix]) {
          expect((await lookupDictionary(word)).senses.length, word).toBeGreaterThan(0);
          expect(inflections(word).some(edge => edge.base === base), word).toBe(true);
        }
      }
    }
    for (const word of ['formatting', 'overlapping', 'interred', 'programing']) {
      expect((await lookupDictionary(word)).matched, word).toBe(word);
    }
  } finally { vi.unstubAllGlobals(); }
});

it('checks the part of speech and spelling of inferred stems without suppressing regional variants', async () => {
  vi.stubGlobal('fetch', async (url: string) => new Response(await readFile('public' + url, 'utf8')));
  try {
    for (const word of [
      'childed', 'happys', 'applees', 'bookes', 'citys', 'watchs', 'searchs', 'writeing', 'manageing', 'studyed', 'stoped',
      'goed', 'runned', 'swimmed', 'eated', 'buyed', 'maked', 'wifes', 'childs', 'sheeps', 'oxes', 'schoolchilds',
      'grandchilds', 'firemans', 'snowmans', 'postmans', 'milkmans', 'spokesmans', 'spokeswomans', 'best mans',
      'penknifes', 'thiefs', 'werewolfs', 'fieldmouses', 'dormouses', 'forefoots', 'walkmen', 'staymen',
      'broth of a men', 'fall of men', 'worship of men', 'to a men',
      'tufted titmouses', 'field mouses', 'square foots', 'snow gooses', 'wild oxes', 'assistant foremans',
    ]) expect((await lookupDictionary(word)).senses, word).toEqual([]);
    expect((await lookupDictionary('fly-bys')).matched).toBe('fly-by');
    for (const [term, suggestion] of [
      ['scoped', 'scope'], ['presets', 'preset'], ['curated', 'curate'], ['costed', 'cost'],
      ['admited', 'admit'], ['occuring', 'occur'], ['prefered', 'prefer'], ['refering', 'refer'],
      ['begining', 'begin'], ['forgeting', 'forget'], ['openned', 'open'], ['happenning', 'happen'],
      ['rememberred', 'remember'], ['considerring', 'consider'], ['discoverred', 'discover'], ['coverring', 'cover'],
      ['sufferred', 'suffer'], ['wonderring', 'wonder'], ['editted', 'edit'], ['editting', 'edit'],
      ['gardenned', 'garden'], ['questionned', 'question'], ['monitorring', 'monitor'],
      ['cookked', 'cook'], ['lieing', 'lie'], ['vieing', 'vie'],
      ['plaied', 'play'], ['staied', 'stay'], ['enjoied', 'enjoy'], ['obeied', 'obey'],
      ['waitted', 'wait'], ['repeatting', 'repeat'], ['seemmed', 'seem'], ['floatted', 'float'], ['lookked', 'look'],
      ['knowed', 'know'], ['doed', 'do'], ['goed', 'go'], ['setted', 'set'],
    ]) {
      expect(await lookupDictionary(term)).toMatchObject({ term, suggestion, matched: term, senses: [] });
    }
    const forms = {
      firemen: 'fireman', snowmen: 'snowman', spokesmen: 'spokesman', spokeswomen: 'spokeswoman', 'best men': 'best man',
      'tufted titmice': 'tufted titmouse', 'field mice': 'field mouse', 'square feet': 'square foot',
      'wisdom teeth': 'wisdom tooth', 'snow geese': 'snow goose', 'wild oxen': 'wild ox', 'assistant foremen': 'assistant foreman',
      humans: 'humans', romans: 'roman', germans: 'german', shamans: 'shaman', walkmans: 'walkman', staymans: 'stayman',
      mans: 'man', chairmans: 'chairman', knifes: 'knife', wolfs: 'wolf', leafs: 'leaf', mouses: 'mouse', foots: 'foot',
      others: 'other', standbys: 'standby', lowlifes: 'lowlife', bused: 'bus',
      admitted: 'admit', occurring: 'occur', preferred: 'preferred', referring: 'refer', beginning: 'beginning',
      forgetting: 'forget', opened: 'opened', happening: 'happening', cooking: 'cooking', lying: 'lying', tying: 'tying', tieing: 'tie',
      differed: 'differ', offered: 'offer', remembered: 'remember', worshiping: 'worship', worshipping: 'worship',
      considering: 'consider', gardened: 'garden', monitored: 'monitor', editing: 'editing', crediting: 'credit',
      referred: 'refer', deterring: 'deter', interring: 'inter', averred: 'aver', abhorring: 'abhor', transferred: 'transfer',
      walked: 'walk', watched: 'watch', danced: 'dance', applies: 'apply', buses: 'bus', died: 'die',
      stayed: 'stay', enjoyed: 'enjoy', obeyed: 'obey', cried: 'cry', relied: 'rely',
      waited: 'wait', repeating: 'repeating', brailled: 'braille', seemed: 'seem', floated: 'float', looked: 'look',
      teared: 'tear', broadcasted: 'broadcast', rebroadcasted: 'rebroadcast', telecasted: 'telecast',
      outshined: 'outshine', greenlighted: 'greenlight', interweaved: 'interweave',
      cueing: 'cue', triptychs: 'triptych', sumachs: 'sumach', chilies: 'chili', caryatides: 'caryatid', aphides: 'aphid',
      stories: 'story', houses: 'house', foxes: 'fox', heroes: 'hero', cookies: 'cookie', stomachs: 'stomach',
      canceled: 'cancel', cancelling: 'cancel', labeling: 'label', labelling: 'label', benefitting: 'benefit', benefiting: 'benefit',
      whys: 'why', cyphered: 'cypher', soliloquies: 'soliloquy', belied: 'belie', strived: 'strive',
      hanged: 'hang', forecasted: 'forecast', singeing: 'singe', toeing: 'toe', queueing: 'queue', queuing: 'queue',
    };
    for (const [word, base] of Object.entries(forms)) {
      const result = await lookupDictionary(word);
      expect(result.matched, word).toBe(base);
      expect(result.senses.length, word).toBeGreaterThan(0);
    }
  } finally { vi.unstubAllGlobals(); }
});
