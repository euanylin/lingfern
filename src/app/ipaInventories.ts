// Sources, varieties and transcription choices: docs/ipa-classification.md.
// Keys are whole chart symbols. Never split a tie, strip a diacritic or infer membership from spelling.
import type { Locale } from '../shared/locale';
import { ipaSymbols, type EnglishEntry } from './ipaTables';
import { chartSounds } from './ipaFullAudio';
import { affricates, tieBarExamples } from './fullIpa';

export type IpaLanguage = Exclude<Locale, 'zh-Hans' | 'zh-Hant'> | 'zh';
type Category = EnglishEntry['category'] | 'nasalVowel' | 'triphthong' | 'trill' | 'tap' | 'lateral' | 'syllabic' | 'length' | 'tone';
type Reading = 'allophone' | 'realization' | 'neutralization';
type Independent = 'phoneme' | 'loan' | 'sequence' | 'phone' | 'geminate';
export type IpaEntry = {
  ipa: string;
  group: EnglishEntry['group'] | 'tone';
  category: Category;
  example: string;
  english?: EnglishEntry;
} & (
  | { kind: Independent; from?: never }
  | { kind: Reading; from: string }
  | { kind: 'tone'; tone: 1 | 2 | 3 | 4; from?: never }
);

// A tuple describes the source of this example. Only a single phoneme can have an allophone.
type Example = string | [example: string, from: string, reading?: Reading];
function series(category: Exclude<Category, 'tone'>, words: Record<string, Example>, kind: Independent = 'phoneme'): IpaEntry[] {
  const group = ['simple-vowel', 'nasalVowel', 'rhotic-vowel', 'diphthong', 'triphthong'].includes(category) ? 'vowel' : 'consonant';
  return Object.entries(words).map(([ipa, word]): IpaEntry => typeof word === 'string'
    ? { ipa, category, group, kind, example: word }
    : { ipa, category, group, kind: word[2] ?? 'allophone', example: word[0], from: word[1] });
}

function citationTone(tone: 1 | 2 | 3 | 4, ipa: string, example: string): IpaEntry {
  return { group: 'tone', category: 'tone', kind: 'tone', tone, ipa, example };
}

// General American. These contextual /t/ realizations supplement the 41-entry teaching chart.
const americanPhones = [
  ...series('tap', { 'ɾ': ['butter', 't'] }),
  ...series('stop', { 'ʔ': ['button', 't'] }),
];

const inventories: Record<Exclude<IpaLanguage, 'en'>, IpaEntry[]> = {
  // Five-vowel analysis. The independent syllable ér does not establish an allophone of /ə/.
  zh: [
    ...series('simple-vowel', { i: '一 yī', y: '鱼 yú', u: '屋 wū', a: '八 bā', ə: '门 mén', ɤ: ['鹅 é', 'ə'] }),
    ...series('rhotic-vowel', { 'ɚ': '儿 ér' }, 'phone'),
    ...series('diphthong', { ai: '爱 ài', ei: '黑 hēi', au: '高 gāo', ou: '口 kǒu', ia: '加 jiā', ie: '写 xiě', ua: '花 huā', uo: '多 duō', ye: '月 yuè', uə: '婚 hūn', iu: '胸 xiōng' }, 'sequence'),
    ...series('triphthong', { iau: '小 xiǎo', iou: '六 liù', uai: '快 kuài', uei: '水 shuǐ' }, 'sequence'),
    ...series('stop', { p: '包 bāo', pʰ: '跑 pǎo', t: '大 dà', tʰ: '她 tā', k: '哥 gē', kʰ: '渴 kě' }),
    ...series('affricate', { 't͡s': '早 zǎo', 't͡sʰ': '草 cǎo', 'ʈ͡ʂ': '找 zhǎo', 'ʈ͡ʂʰ': '车 chē', 't͡ɕ': '鸡 jī', 't͡ɕʰ': '七 qī' }),
    ...series('fricative', { f: '封 fēng', s: '三 sān', ʂ: '山 shān', ɕ: '西 xī', x: '好 hǎo' }),
    ...series('nasal', { m: '米 mǐ', n: '你 nǐ', ŋ: '忙 máng' }),
    ...series('lateral', { l: '来 lái' }),
    ...series('approximant', { ɻ: '人 rén' }),
    ...series('approximant', { j: '呀 yā', w: '蛙 wā', ɥ: '元 yuán' }, 'phone'),
    ...series('syllabic', { 'ɹ̩': '四 sì', 'ɻ̩': '诗 shī' }, 'phone'),
    citationTone(1, '˥', '妈 mā'), citationTone(2, '˧˥', '麻 má'),
    citationTone(3, '˧˩˧', '马 mǎ'), citationTone(4, '˥˩', '骂 mà'),
  ],
  // Tokyo. N/Q are mora symbols, not invariant IPA phones.
  ja: [
    ...series('simple-vowel', { a: 'あさ', i: 'いぬ', ɯ: 'うみ', e: 'えき', o: 'おと', 'aː': 'おばあさん', 'iː': 'いい', 'ɯː': 'くうき', 'eː': 'せんせい', 'oː': 'おおきい' }),
    ...series('stop', { p: 'パン', b: 'ばら', t: 'たこ', d: 'だれ', k: 'かさ', ɡ: 'ごま' }),
    ...series('affricate', { 't͡s': 'つき', 't͡ɕ': ['ちず', 't͡s'], 'd͡ʑ': ['じかん', 'z'], 'd͡z': ['ぞう', 'z'] }),
    ...series('fricative', { s: 'さけ', z: 'かぜ', h: 'はな', ɕ: ['しお', 's'], ʑ: ['あじ', 'z'], ç: ['ひと', 'h'], ɸ: ['ふね', 'h'] }),
    ...series('nasal', { m: 'まめ', n: 'なつ', ɴ: ['ほん', 'N', 'realization'], ŋ: ['げんき', 'N', 'realization'] }),
    ...series('tap', { ɾ: 'そら' }),
    ...series('approximant', { j: 'やま', w: 'わたし' }),
    ...series('length', { 'kː': ['がっこう', 'Qk', 'realization'], 'tː': ['きって', 'Qt', 'realization'], 'sː': ['まっすぐ', 'Qs', 'realization'] }),
  ],
  // Contemporary Seoul. ㅐ/ㅔ merged, no lexical vowel length.
  ko: [
    ...series('simple-vowel', { i: '이', e: '세 · 새', ɯ: '금', ʌ: '어머니', a: '아기', u: '우산', o: '오이' }),
    ...series('diphthong', { ja: '야구', jʌ: '여름', jo: '요리', ju: '유리', je: '예', wa: '와', wʌ: '원', we: '왜', wi: '위', ɰi: '의사' }, 'sequence'),
    ...series('stop', { p: '불', 'p͈': '뿔', pʰ: '풀', t: '달', 't͈': '딸', tʰ: '탈', k: '굴', 'k͈': '꿀', kʰ: '칼', b: ['아버지', 'p'], d: ['바다', 't'], ɡ: ['아기', 'k'] }),
    ...series('stop', { 'p̚': ['밥', 'p', 'neutralization'], 't̚': ['옷', 's', 'neutralization'], 'k̚': ['국', 'k', 'neutralization'] }),
    ...series('affricate', { 't͡ɕ': '자다', 't͡ɕ͈': '짜다', 't͡ɕʰ': '차', 'd͡ʑ': ['바지', 't͡ɕ'] }),
    ...series('fricative', { s: '살', 's͈': '쌀', h: '하늘', ɕ: ['시', 's'] }),
    ...series('nasal', { m: '물', n: '눈', ŋ: '방' }),
    ...series('tap', { ɾ: '나라' }),
    ...series('lateral', { l: ['말', 'ɾ'] }),
    ...series('approximant', { j: '야구', w: '와', ɰ: '의사' }, 'phone'),
  ],
  // Paris. Three nasal vowels, no separate back /ɑ/.
  fr: [
    ...series('simple-vowel', { i: 'lit', y: 'lune', u: 'roue', e: 'été', ø: 'feu', o: 'eau', ə: 'le', ɛ: 'sel', œ: 'peur', ɔ: 'porte', a: 'chat' }),
    ...series('nasalVowel', { 'ɛ̃': 'pain', 'ɑ̃': 'vent', 'ɔ̃': 'pont' }),
    ...series('stop', { p: 'père', b: 'beau', t: 'tout', d: 'deux', k: 'cou', ɡ: 'gare' }),
    ...series('fricative', { f: 'fleur', v: 'vie', s: 'sac', z: 'zéro', ʃ: 'chat', ʒ: 'jour', ʁ: 'rue' }),
    ...series('nasal', { m: 'main', n: 'nez', ɲ: 'agneau' }),
    ...series('nasal', { ŋ: 'parking' }, 'loan'),
    ...series('lateral', { l: 'lait' }),
    ...series('approximant', { j: 'pied', ɥ: 'huit', w: 'oui' }),
  ],
  // Central Spain, distinción and yeísmo. The weakened stops are approximants.
  es: [
    ...series('simple-vowel', { i: 'isla', e: 'mesa', a: 'casa', o: 'sol', u: 'luna' }),
    ...series('diphthong', { ja: 'viaje', je: 'pie', jo: 'radio', ju: 'ciudad', wa: 'agua', we: 'puerta', wi: 'cuidado', wo: 'cuota', 'ai̯': 'aire', 'ei̯': 'ley', 'oi̯': 'hoy', 'au̯': 'aula', 'eu̯': 'deuda' }, 'sequence'),
    ...series('triphthong', { 'wei̯': 'buey' }, 'sequence'),
    ...series('stop', { p: 'pan', b: 'boca', t: 'taza', d: 'dos', k: 'casa', ɡ: 'gato', 't̪': ['taza', 't', 'realization'], 'd̪': ['dos', 'd', 'realization'] }),
    ...series('affricate', { tʃ: 'chico', 'ɟ͡ʝ': ['yo', 'ʝ'] }),
    ...series('fricative', { f: 'faro', θ: 'cielo', s: 'sopa', x: 'jota', ʝ: 'mayo' }),
    ...series('nasal', { m: 'mano', n: 'nube', ɲ: 'niño', ŋ: ['banco', 'n'] }),
    ...series('tap', { ɾ: 'pero' }),
    ...series('trill', { r: 'perro' }),
    ...series('lateral', { l: 'luz' }),
    ...series('approximant', { 'β̞': ['lobo', 'b'], 'ð̞': ['nada', 'd'], 'ɣ̞': ['lago', 'ɡ'], j: ['pie', 'i'], w: ['agua', 'u'] }),
  ],
  // Northern Standard German. Length belongs to the vowel, not to the unmodified chart cell.
  de: [
    ...series('simple-vowel', { 'iː': 'Liebe', ɪ: 'mit', 'yː': 'Tür', ʏ: 'Glück', 'uː': 'gut', ʊ: 'Hund', 'eː': 'See', 'ɛː': 'Käse', ɛ: 'Bett', 'øː': 'schön', œ: 'zwölf', 'oː': 'Brot', ɔ: 'offen', 'aː': 'Tag', a: 'Mann', ə: 'bitte', ɐ: ['besser', 'əʁ', 'realization'] }),
    ...series('diphthong', { 'aɪ̯': 'Eis', 'aʊ̯': 'Haus', 'ɔʏ̯': 'neu' }),
    ...series('stop', { p: 'Post', b: 'Ball', t: 'Tee', d: 'Dach', k: 'Kind', ɡ: 'Gast' }),
    ...series('stop', { 'ʔ': 'Apfel' }, 'phone'),
    ...series('affricate', { 'p͡f': 'Pferd', 't͡s': 'Zeit', tʃ: 'Deutsch' }, 'sequence'),
    ...series('fricative', { f: 'Fisch', v: 'Wasser', s: 'Eis', z: 'Sonne', ʃ: 'Schuh', x: 'Buch', ç: ['ich', 'x'], χ: ['Bach', 'x'], ʁ: 'rot', h: 'Haus' }),
    ...series('fricative', { ʒ: 'Genie' }, 'loan'),
    ...series('nasal', { m: 'Maus', n: 'Nase', ŋ: 'lang' }),
    ...series('lateral', { l: 'Licht' }),
    ...series('approximant', { j: 'ja' }),
  ],
  // São Paulo. Nasalization here is analyzed as V + N. /ɣ/ denotes the strong rhotic.
  pt: [
    ...series('simple-vowel', { i: 'vida', e: 'medo', ɛ: 'pé', a: 'pá', ɔ: 'avó', o: 'avô', u: 'lua', ɐ: ['casa', 'a'], ɪ: ['nome', 'e'], ʊ: ['gato', 'o'] }),
    ...series('nasalVowel', { 'ĩ': ['cinto', 'iN', 'realization'], 'ẽ': ['tempo', 'eN', 'realization'], 'ɐ̃': ['canto', 'aN', 'realization'], 'õ': ['ponte', 'oN', 'realization'], 'ũ': ['mundo', 'uN', 'realization'] }),
    ...series('diphthong', { 'ai̯': 'pai', 'ei̯': 'lei', 'ɔi̯': 'dói', 'oi̯': 'foi', 'au̯': 'pau', 'eu̯': 'meu', 'ɛu̯': 'céu', 'iu̯': 'viu', 'ɐ̃w̃': 'pão', 'ɐ̃j̃': 'mãe', 'õj̃': 'põe' }, 'sequence'),
    ...series('stop', { p: 'pato', b: 'bola', t: 'tapa', d: 'dado', k: 'casa', ɡ: 'gato' }),
    ...series('affricate', { tʃ: ['tia', 't'], dʒ: ['dia', 'd'] }),
    ...series('fricative', { f: 'faca', v: 'vela', s: 'sapo', z: 'casa', ʃ: 'chá', ʒ: 'janela', ɣ: 'carro', x: ['rua', 'ɣ'] }),
    ...series('nasal', { m: 'mala', n: 'nada', ɲ: 'ninho' }),
    ...series('tap', { ɾ: 'caro' }),
    ...series('lateral', { l: 'lado', ʎ: 'filho' }),
    ...series('approximant', { w: ['sol', 'l'] }),
  ],
  // Mainstream Italian (central model). Doubles illustrate duration contrasts.
  it: [
    ...series('simple-vowel', { i: 'vino', e: 'sera', ɛ: 'bello', a: 'casa', ɔ: 'porta', o: 'sole', u: 'luna' }),
    ...series('stop', { p: 'pane', b: 'bene', t: 'tè', d: 'dado', k: 'cane', ɡ: 'gatto' }),
    ...series('affricate', { 't͡s': 'forza', 'd͡z': 'zero', tʃ: 'cena', dʒ: 'giro' }),
    ...series('fricative', { f: 'fame', v: 'vino', s: 'sale', z: 'rosa', ʃ: 'scena' }),
    ...series('nasal', { m: 'mano', n: 'nave', ɲ: 'gnomi', ŋ: ['banca', 'n'] }),
    ...series('trill', { r: 'rana' }),
    ...series('tap', { ɾ: ['caro', 'r'] }),
    ...series('lateral', { l: 'luna', ʎ: 'gli' }),
    ...series('approximant', { j: 'ieri', w: 'uomo' }),
    ...series('length', { 'pː': 'coppia', 'tː': 'fatto', 'kː': 'bocca', 'lː': 'palla', 'rː': 'carro' }, 'geminate'),
  ],
  // Standard Russian. Six-vowel analysis with hard/soft pairs and a long soft sibilant.
  ru: [
    ...series('simple-vowel', { i: 'мир', ɨ: 'сыр', e: 'лес', a: 'мак', o: 'дом', u: 'лук', ɐ: ['вода́', 'o'], ə: ['молоко́', 'o'], ɪ: ['леса́', 'e'] }),
    ...series('stop', { p: 'парк', pʲ: 'петь', b: 'банк', bʲ: 'бить', t: 'там', tʲ: 'тень', d: 'дом', dʲ: 'день', k: 'кот', kʲ: 'кит', ɡ: 'год', ɡʲ: 'гид' }),
    ...series('affricate', { 't͡s': 'цирк', 't͡ɕ': 'чай' }),
    ...series('fricative', { f: 'факт', fʲ: 'фильм', v: 'вот', vʲ: 'вес', s: 'сад', sʲ: 'сеть', z: 'зал', zʲ: 'зима́', ʂ: 'шар', ʐ: 'жар', 'ɕː': 'щу́ка', x: 'ход', xʲ: 'хи́трый' }),
    ...series('nasal', { m: 'мать', mʲ: 'мяч', n: 'нос', nʲ: 'нет' }),
    ...series('trill', { r: 'рак', rʲ: 'ряд' }),
    ...series('lateral', { l: 'лук', lʲ: 'люк', ɫ: ['лук', 'l'] }),
    ...series('approximant', { j: 'я́ма' }),
  ],
  // Modern Standard Arabic with affricated ج and emphatic interdental ظ.
  ar: [
    ...series('simple-vowel', { i: 'بِنْت', 'iː': 'فِيل', a: 'قَلَم', 'aː': 'بَاب', u: 'كُتُب', 'uː': 'نُور' }),
    ...series('diphthong', { aj: 'بَيْت', aw: 'يَوْم' }, 'sequence'),
    ...series('stop', { b: 'بَاب', t: 'تُوت', d: 'دَار', 'tˤ': 'طِين', 'dˤ': 'ضَوْء', k: 'كِتَاب', q: 'قَلَم', ʔ: 'أَسَد' }),
    ...series('affricate', { dʒ: 'جَمَل' }),
    ...series('fricative', { f: 'فَم', θ: 'ثَوْب', ð: 'ذَهَب', 'ðˤ': 'ظِلّ', s: 'سَمَك', 'sˤ': 'صَوْت', z: 'زَيْت', ʃ: 'شَمْس', χ: 'خُبْز', ʁ: 'غَيْم', ħ: 'حُوت', ʕ: 'عَيْن', h: 'هَوَاء' }),
    ...series('nasal', { m: 'مَاء', n: 'نَار' }),
    ...series('trill', { r: 'رَأْس' }),
    ...series('lateral', { l: 'لَيْل' }),
    ...series('approximant', { j: 'يَد', w: 'وَرْد' }),
    ...series('length', { 'lː': 'عَلَّمَ', 'rː': 'مَرَّ' }, 'geminate'),
  ],
  // Educated northern Standard Hindi. The voiced aspirates carry ʱ, not ʰ.
  hi: [
    ...series('simple-vowel', { 'iː': 'तीन', ɪ: 'दिन', 'eː': 'सेब', 'ɛː': 'पैर', ə: 'कल', 'ɑː': 'नाम', 'ɔː': 'और', 'oː': 'दो', ʊ: 'पुल', 'uː': 'फूल' }),
    ...series('simple-vowel', { æ: 'बैट' }, 'loan'),
    ...series('nasalVowel', { 'ĩː': 'नहीं', 'ɪ̃': 'सिंचाई', 'ẽː': 'में', 'ɛ̃ː': 'मैं', 'ə̃': 'हँस', 'ɑ̃ː': 'माँ', 'ɔ̃ː': 'भौं', 'õː': 'हों', 'ʊ̃': 'मुँह', 'ũː': 'हूँ' }),
    ...series('stop', { p: 'पल', pʰ: 'फल', b: 'बस', bʱ: 'भालू', 't̪': 'तीन', 't̪ʰ': 'थाली', 'd̪': 'दिन', 'd̪ʱ': 'धन', ʈ: 'टोप', ʈʰ: 'ठंड', ɖ: 'डाल', ɖʱ: 'ढाल', k: 'कम', kʰ: 'खाना', ɡ: 'गाय', ɡʱ: 'घर' }),
    ...series('affricate', { tʃ: 'चाय', tʃʰ: 'छाता', dʒ: 'जल', dʒʱ: 'झील' }),
    ...series('fricative', { s: 'सात', ʃ: 'शाम', ɦ: 'हाथ' }),
    ...series('fricative', { f: 'फ़ोन', z: 'ज़मीन' }, 'loan'),
    ...series('nasal', { m: 'माँ', n: 'नाम', ŋ: 'अंग', ɳ: ['ठंड', 'n'] }),
    ...series('tap', { ɾ: 'रात', ɽ: 'बड़ा', ɽʱ: 'पढ़ना' }),
    ...series('approximant', { ʋ: 'वह', j: 'याद' }),
    ...series('lateral', { l: 'लाल' }),
    ...series('length', { 'kː': 'मक्का', 't̪ː': 'पत्ता' }, 'geminate'),
  ],
  // Standard Indonesian, including the productive loan stratum.
  id: [
    ...series('simple-vowel', { i: 'ikan', e: 'meja', ə: 'besar', a: 'anak', o: 'toko', u: 'buku', ɪ: ['kirim', 'i'], ʊ: ['burung', 'u'], ɛ: ['bebek', 'e'], ɔ: ['botol', 'o'] }),
    ...series('diphthong', { aj: 'pantai', aw: 'pulau', oj: 'aboi' }),
    ...series('stop', { p: 'padi', b: 'batu', 't̪': 'tali', d: 'dua', k: 'kaki', ɡ: 'gula', ʔ: ['anak', 'k'] }),
    ...series('affricate', { tʃ: 'cari', dʒ: 'jalan' }),
    ...series('fricative', { s: 'satu', h: 'hari' }),
    ...series('fricative', { f: 'foto', z: 'zaman', ʃ: 'syarat', x: 'akhir' }, 'loan'),
    ...series('nasal', { m: 'mata', n: 'nasi', ɲ: 'nyanyi', ŋ: 'bunga' }),
    ...series('trill', { r: 'rumah' }),
    ...series('lateral', { l: 'laut' }),
    ...series('approximant', { j: 'yakin', w: 'waktu' }),
  ],
};

export function ipaInventory(language: IpaLanguage, english: readonly EnglishEntry[]): IpaEntry[] {
  if (language !== 'en') return inventories[language];
  const rows = english.map((entry): IpaEntry => {
    const { ipa, group, example } = entry;
    const category = ipa === 'l' ? 'lateral' : entry.category;
    // Older offline catalogues use the stress-specific symbols even in broad word transcriptions.
    const transcription = entry.transcription.replace(/[ɝɚ]/g, 'əɹ');
    const target = { ipa, group, category, example, english: { ...entry, transcription } } as const;
    return category === 'rhotic-vowel' ? { ...target, kind: 'realization', from: 'əɹ' } : { ...target, kind: 'phoneme' };
  });
  return rows.concat(americanPhones);
}

// Articulatory coordinates belong to the symbol. Phonological status belongs to a language.
export function isPhoneme(entry: IpaEntry) {
  return entry.kind === 'phoneme' || entry.kind === 'loan';
}

export function notation(entry: IpaEntry) {
  return isPhoneme(entry) ? `/${entry.ipa}/` : `[${entry.ipa}]`;
}

export function sourceNotation(entry: IpaEntry) {
  if (entry.kind === 'tone') return 'T' + entry.tone;
  return entry.from && `/${entry.from}/`;
}

export const simpleSections = ['vowel', 'consonant', 'loan', 'phone', 'sequence', 'length', 'tone'] as const;

export function simpleSection(entry: IpaEntry): typeof simpleSections[number] {
  if (entry.category === 'length') return 'length';
  switch (entry.kind) {
    case 'phoneme': return entry.group;
    case 'phone': case 'allophone': case 'realization': case 'neutralization': return 'phone';
    case 'geminate': return 'length';
    default: return entry.kind;
  }
}

// Group allophones together under Phones so realizations of one phoneme stay side by side.
export function simpleCategory(entry: IpaEntry) {
  return entry.kind === 'allophone' ? 'allophone' : entry.category;
}

// Selected minimal sets among the recorded examples. Only the target segment changes.
// Voicing pairs in the English grid describe sounds and need not form minimal word pairs.
const minimalSets: Partial<Record<IpaLanguage, string[][]>> = {
  en: [['t', 'k']], zh: [['t͡ɕ', 't͡ɕʰ']], es: [['ɾ', 'r']], ko: [['p', 'p͈', 'pʰ']],
  pt: [['ɔ', 'o']], ru: [['l', 'lʲ']], hi: [['ɖ', 'ɖʱ']],
};

export const englishSamples = new Set(ipaSymbols.filter(ipa => !chartSounds.includes(ipa)));
const referenceSounds = [
  ...chartSounds.filter(ipa => !affricates.some(([symbol]) => ipa === symbol)),
  ...tieBarExamples.map(([ipa]) => ipa),
];

export function ipaComparison(languages: IpaLanguage[], english: readonly EnglishEntry[], detailed: boolean) {
  const profiles = languages.map(language => {
    const entries = ipaInventory(language, english);
    const index = new Map(entries.map(entry => [entry.ipa, entry]));
    // Only index single-phoneme allophones here. A source like /əɹ/ is a whole form.
    const variants = new Map<string, IpaEntry[]>();
    for (const entry of entries) {
      if (entry.kind !== 'allophone') continue;
      const group = variants.get(entry.from) ?? [];
      group.push(entry);
      variants.set(entry.from, group);
    }
    const contrasts = new Map<string, IpaEntry[]>();
    for (const set of minimalSets[language] ?? []) {
      const members = entries.filter(entry => set.includes(entry.ipa) && isPhoneme(entry));
      if (members.length !== set.length) continue;
      for (const entry of members) contrasts.set(entry.ipa, members.filter(other => other !== entry));
    }
    return { language, entries, variants, contrasts, index };
  });
  const base = languages.length ? chartSounds : referenceSounds;
  const cells = new Set<string>(detailed ? base : []);
  // A comparison cell must not inherit either language's analysis, example or recording.
  const categories = new Map<Category, Pick<IpaEntry, 'ipa' | 'group'>[]>();
  for (const { entries } of profiles) for (const entry of entries) {
    if (cells.has(entry.ipa)) continue;
    cells.add(entry.ipa);
    const rows = categories.get(entry.category) ?? [];
    rows.push({ ipa: entry.ipa, group: entry.group });
    categories.set(entry.category, rows);
  }
  return { profiles, cells, categories };
}
