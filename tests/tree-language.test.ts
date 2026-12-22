import { expect, it } from 'vitest';
import { editableTree } from '../src/app/StructureTools';
import { analyzeWord } from '../src/shared/morphology';
import { convertTheory } from '../src/shared/theory-conversion';
import { drawTree, treeDiagramSchema, treeText } from '../src/shared/tree';
import { treePlan } from '../src/shared/tree-agent';
import { detectTreeLanguage, selectedLanguage } from '../src/shared/tree-language';
import { theoryPresets } from '../src/shared/tree-theory';
import { treeConfiguration } from '../src/shared/treePreset';

it.each([
  ['A dog runs.', 'en'], ['Kim left.', 'en'], ['The student read a book.', 'en'],
  ['She met 小明 at school.', 'en'], ['∅', 'en'], ['我 爱 你', 'zh'], ['學生正在讀書。', 'zh'],
  ['私 本 読む', 'ja'], ['학생이 책을 읽는다.', 'ko'], ['Je lis un livre.', 'fr'],
  ['Der Hund bellt.', 'de'], ['El gato duerme.', 'es'], ['Il gatto dorme.', 'it'],
  ['Hola mundo', 'es'], ['Je lis.', 'fr'], ['Bonjour', 'fr'],
  ['Εγώ διαβάζω ένα βιβλίο', 'el'], ['আমি বই পড়ি','bn'], ['Ik lees een boek.', 'nl'],
  ['O gato dorme.', 'pt'], ['Я читаю книгу.', 'ru'], ['Ben kitap okuyorum.', 'tr'],
  ['मैं किताब पढ़ता हूँ।', 'hi'], ['الطفل يقرأ الكتاب', 'ar'], ['من کتاب می‌خوانم', 'fa'],
  ['Saya sedang membaca buku.', 'id'], ['Tôi thích đọc sách.', 'vi'], ['Ninapenda kusoma vitabu.', 'sw'],
  ['אני קורא ספר', 'he'], ['நான் புத்தகம் படிக்கிறேன்', 'ta'], ['ฉันอ่านหนังสือ', 'th'],
  ['میں کتاب پڑھتا ہوں', 'ur'], ['Czytam ciekawą książkę.', 'pl'], ['Minä luen kirjaa.', 'fi'],
  ['A gyerek könyvet olvas.', 'hu'], ['Saya membaca sebuah buku.', 'ms'], ['Nagbabasa ako ng libro.', 'tl'],
])('detects %s from the input alone', (text,language) => {
  expect(detectTreeLanguage(text)).toBe(language);
});

it('uses pronounced words for the analysis and keeps auto separate from language tags',()=>{
  const text = '[S [NP [N 私]] [VP [NP [N 本]] [V 読む]]]';
  const tree = editableTree(drawTree(text),text);
  expect(tree.analysis).toMatchObject({language:'ja',autoLanguage:true});
  const next = convertTheory(tree,theoryPresets['xbar-full']);
  expect(treeText(next)).toMatch(/私.*本.*読む.*T ∅.*C ∅/u);
  expect(selectedLanguage(treeDiagramSchema.parse(JSON.parse(JSON.stringify(next))).analysis!)).toBe('auto');
  expect(treeDiagramSchema.safeParse({...tree,analysis:{...tree.analysis,language:'auto'}}).success).toBe(false);
  expect(treeConfiguration.shape.language.safeParse('auto').success).toBe(true);
  expect(selectedLanguage({...tree.analysis,autoLanguage:undefined})).toBe('ja');
});

it('preserves the English lexicon, respects manual selection and reads morphological steps',()=>{
  expect(analyzeWord('happiness')[0].analysis).toMatchObject({language:'en',autoLanguage:true});
  const [manual] = analyzeWord('happiness',{convention:'standard',language:'fr'});
  expect(manual.nodes).toHaveLength(1);
  expect(selectedLanguage(manual.analysis!)).toBe('fr');
  expect(analyzeWord('[N [Root 读] [Suffix 者]]')[0].analysis?.language).toBe('zh');
  const [tagalog] = analyzeWord('sulat → sumulat');
  expect(tagalog.analysis?.language).toBe('tl');
  expect(tagalog.nodes.some(node=>node.morph?.roles==='infix')).toBe(true);
});

it('redetects a new assistant tree before projection when no language was supplied',()=>{
  const text = 'The dog barked.';
  const source = editableTree(drawTree(text),text);
  const {root,nodes} = drawTree('[S [NP [N 私]] [VP [NP [N 本]] [V 読む]]]');
  const plan = treePlan(JSON.stringify({intent:'generate',original:'私 本 読む',preset:'xbar',diagram:{root,nodes}}),'auto',source);
  if (plan.kind !== 'generate') throw Error('Expected new tree');
  expect(plan.next.analysis).toMatchObject({language:'ja',autoLanguage:true});
});
