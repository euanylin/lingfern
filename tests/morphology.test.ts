import { it, expect, vi } from 'vitest';
import { analyzeWord, exampleWord } from '../src/shared/morphology';
import { treeDiagramSchema, type TreeDiagram } from '../src/shared/tree-diagram';
import { treeSource } from '../src/shared/tree';

const first = (word: string) => analyzeWord(word)[0];
const labels = (tree: TreeDiagram) => tree.nodes.map(n => n.label);

// Read base-to-word order through the actual attachment links. Checking a
// flat list of leaves cannot detect a reversed prefix/suffix scope.
function chain(tree: TreeDiagram, id = tree.root): string {
  const node = tree.nodes.find(n => n.id === id)!;
  const current = node.label + '/' + node.morph?.pos;
  if (!node.children.length) return current;
  const children = node.children.map(child => tree.nodes.find(n => n.id === child)!);
  const index = children.findIndex(child => child.morph?.links?.[0]?.relation === 'attaches');
  expect(children).toHaveLength(2);
  expect(index).not.toBe(-1);
  const affix = children[index], base = children[1-index];
  expect(affix.morph?.links?.[0].target).toBe(base.id);
  expect(base.morph?.roles).toContain('base');
  if (node.morph?.operation === 'inflection') expect(base.morph?.roles).toContain('stem');
  expect(affix.morph?.roles).toBe(index ? 'suffix' : 'prefix');
  return chain(tree,base.id) + ' ' + affix.label + ' ' + current;
}

it('builds the default word through all three derivations', () => {
  expect(exampleWord).toBe('ungrammatically');
  expect(chain(first(exampleWord))).toBe('grammar/N -ical grammatical/Adj un- ungrammatical/Adj -ly ungrammatically/Adv');
});

it.each([
  ['unemployment','employ/V -ment employment/N un- unemployment/N'],
  ['misunderstandings','understand/V mis- misunderstand/V -ing misunderstanding/N -s misunderstandings/N'],
  ['unpredictability','predict/V -able predictable/Adj un- unpredictable/Adj -ity unpredictability/N'],
  ['reusability','use/V re- reuse/V -able reusable/Adj -ity reusability/N'],
  ['unreliability','rely/V -able reliable/Adj un- unreliable/Adj -ity unreliability/N'],
  ['unbelievably','believe/V -able believable/Adj un- unbelievable/Adj -ly unbelievably/Adv'],
  ['mismanagement','manage/V mis- mismanage/V -ment mismanagement/N'],
  ['dehumidifier','humid/Adj -ify humidify/V de- dehumidify/V -er dehumidifier/N'],
  ['denationalization','nation/N -al national/Adj -ize nationalize/V de- denationalize/V -ation denationalization/N'],
  ['internationalisation','nation/N -al national/Adj inter- international/Adj -ise internationalise/V -ation internationalisation/N'],
  ['industrializations','industry/N -al industrial/Adj -ize industrialize/V -ation industrialization/N -s industrializations/N'],
  ['misclassification','class/N -ify classify/V mis- misclassify/V -ation misclassification/N'],
  ['ungrammaticality','grammar/N -ical grammatical/Adj un- ungrammatical/Adj -ity ungrammaticality/N'],
  ['misinterpretations','interpret/V mis- misinterpret/V -ation misinterpretation/N -s misinterpretations/N'],
  ['unhappiest','happy/Adj un- unhappy/Adj -est unhappiest/Adj'],
  ['unforgettable','forget/V -able forgettable/Adj un- unforgettable/Adj'],
  ['impossibilities','possible/Adj im- impossible/Adj -ity impossibility/N -s impossibilities/N'],
  ['uncharacteristically','character/N -istic characteristic/Adj un- uncharacteristic/Adj -ly uncharacteristically/Adv'],
  ['creativity','create/V -ive creative/Adj -ity creativity/N'],
  ['unfairly','fair/Adj un- unfair/Adj -ly unfairly/Adv'],
  ['reorganization','organize/V re- reorganize/V -ation reorganization/N'],
  ['overcooked','cook/V over- overcook/V -ed overcooked/V'],
  ['discontinuation','continue/V dis- discontinue/V -ation discontinuation/N'],
  ['disappointments','disappoint/V -ment disappointment/N -s disappointments/N'],
  ['ownership','own/V -er owner/N -ship ownership/N'],
  ['decision','decide/V -ion decision/N'],
  ['extension','extend/V -ion extension/N'],
  ['admission','admit/V -ion admission/N'],
  ['actor','act/V -or actor/N'],
  ['leadership','lead/V -er leader/N -ship leadership/N'],
  ['mistrust','trust/V mis- mistrust/V'],
  ['antidisestablishmentarianism','establish/V dis- disestablish/V -ment disestablishment/N -arian disestablishmentarian/N -ism disestablishmentarianism/N anti- antidisestablishmentarianism/N'],
])('builds the constituent chain for %s with local typed evidence', (word,expected) => {
  expect(chain(first(word))).toBe(expected);
});

it.each([
  ['greenhouses','[N [N [Adj green] [N house]] [Suffix -s]]'],
  ['headphones','[N [N [N head] [N phone]] [Suffix -s]]'],
  ['grandparents','[N [N [Adj grand] [N parent]] [Suffix -s]]'],
  ['snowflakes','[N [N [N snow] [N flake]] [Suffix -s]]'],
  ['babysitters','[N [N [N baby] [N [V sit] [Suffix -er]]] [Suffix -s]]'],
  ['watchmakers','[N [N [N watch] [N [V make] [Suffix -er]]] [Suffix -s]]'],
  ['well-known','[Adj [Adv well] [Adj known]]'],
  ['user-friendly','[Adj [N [V use] [Suffix -er]] [Adj [N friend] [Suffix -ly]]]'],
])('branches inside %s and exports a re-readable tree', (word,expected) => {
  const tree = first(word);
  expect(treeSource(tree)).toBe(expected);
  expect(treeSource(first(expected))).toBe(expected);
  const compound = tree.nodes.find(n => n.morph?.operation === 'compound')!;
  const [left,right] = compound.children.map(id => tree.nodes.find(n => n.id === id)!);
  expect(left.morph?.links).toContainEqual(expect.objectContaining({target:right.id,relation:'modifies'}));
  expect(right.morph?.roles).toContain('head');
});

it('keeps convergent paths separate without creating duplicate editor choices', () => {
  const readings = analyzeWord('unrepaintable');
  expect(readings.map(t => chain(t)).sort()).toEqual([
    'paint/V re- repaint/V -able repaintable/Adj un- unrepaintable/Adj',
    'paint/V re- repaint/V un- unrepaint/V -able unrepaintable/Adj',
  ]);
  const options = analyzeWord('reorganization');
  expect(options.map(t => chain(t))).toEqual([
    'organize/V re- reorganize/V -ation reorganization/N',
    'organize/V -ation organization/N re- reorganization/N',
  ]);
  for (const candidates of [readings,options,analyzeWord('misunderstandings')]) {
    expect(new Set(candidates.map(t => t.analysis?.reading)).size).toBe(candidates.length);
    expect(candidates.every(t => t.analysis?.uncertain)).toBe(true);
    const snapshot = structuredClone(candidates[1]);
    candidates[0].nodes[1].label = 'local edit';
    expect(candidates[1]).toEqual(snapshot);
  }
  expect(analyzeWord('unhappiness')).toHaveLength(1);
  expect(analyzeWord('impossibly')).toHaveLength(1);
});

it('validates each intermediate spelling and accepts a supplied subtree boundary', () => {
  for (const [text,word] of [
    ['un- + happy + -ness','unhappiness'], ['unhappy + -ness','unhappiness'],
    ['in- + possible + -ity','impossibility'], ['im- + possible + -ity','impossibility'],
    ['nation + al + ize + ation','nationalization'], ['un + predict + able + ity','unpredictability'],
    ['re + write + ing','rewriting'], ['un + believe + able + ly','unbelievably'],
    ['decide + -ion','decision'], ['extend + -ion','extension'], ['admit + -ion','admission'],
    ['un + happi + ness','unhappiness'], ['in + accurate + cy','inaccuracy'],
    ['rely → reliable → unreliable → unreliability','unreliability'],
  ]) expect(chain(first(text)),text).toBe(chain(first(word)));
  const flat = first('xyl + foo + ble');
  expect(flat.nodes[0].children).toHaveLength(3);
  expect(flat.nodes[0].morph?.operation).toBeUndefined();
  expect(flat.analysis?.uncertain).toBe(true);
  const conflicting = first('-un + happy');
  expect(conflicting.nodes[0].morph?.operation).toBeUndefined();
  expect(conflicting.nodes[1]).toMatchObject({label:'-un',morph:{roles:'suffix'}});
  for (const [word,base,surface] of [
    ['unpredictability','unpredictable','unpredictabil'], ['runner','run','runn'],
    ['unhappiest','unhappy','unhappi'], ['scientist','science','scient'],
    ['decision','decide','decis'], ['creativity','creative','creativ'],
  ]) expect(first(word).nodes[1].morph).toMatchObject({form:base,surface});
});

it('keeps paradigms, POS, tense, spelling variants and clitic scope distinct', () => {
  for (const [word,base,features] of [
    ['ran','run','Tense=Past'],['forgotten','forget','VerbForm=Part Tense=Past'],
    ['began','begin','Tense=Past'],['spoken','speak','VerbForm=Part Tense=Past'],
    ['froze','freeze','Tense=Past'],['women','woman','Number=Plur'],
    ['criteria','criterion','Number=Plur'],['analyses','analysis','Number=Plur'],
    ['wolves','wolf','Number=Plur'],['cities','city','Number=Plur'],
    ['thought','think','Tense=Past'],['fixed','fix','Tense=Past'],['worked','work','Tense=Past'],
    ['travelled','travel','Tense=Past'],['traveled','travel','Tense=Past'],
    ['busiest','busy','Degree=Sup'],['thinner','thin','Degree=Cmp'],
  ]) {
    const tree = first(word);
    expect(tree.nodes[0].morph?.features,word).toBe(features);
    expect(tree.nodes[1].label,word).toBe(base);
  }
  expect(labels(first('misunderstood'))).toEqual(['misunderstood','misunderstand','mis-','understand']);
  expect(labels(first('reread'))).toEqual(['reread','re-','read']);
  expect(analyzeWord('reread',{convention:'standard',context:'I have reread it'})[0].nodes[0].morph?.features).toBe('VerbForm=Part Tense=Past');
  expect(analyzeWord('running',{convention:'standard',pos:'noun'})[0].nodes[0].morph?.pos).toBe('N');
  expect(labels(first("teachers'"))).toEqual(["teachers'",'teachers','teacher','teach','-er','-s',"'"]);
  expect(first('children’s').nodes[0].morph?.operation).toBe('possessive');
  expect(first("it's").nodes).toHaveLength(1);
  for (const word of ['fixed','thinking']) expect(analyzeWord(word).flatMap(labels)).not.toContain(word === 'fixed' ? 'fixe' : 'thinke');
});

it('handles irregular compound heads, spelling variants and real hyphens', () => {
  expect(labels(first('snowmen'))).toEqual(['snowmen','snowman','snow','man']);
  expect(labels(first('policewomen'))).toEqual(['policewomen','policewoman','police','woman']);
  expect(labels(first('grandchildren'))).toEqual(['grandchildren','grandchild','grand','child','-en']);
  expect(labels(first('co-worker'))).toEqual(['co-worker','co-','worker','work','-er']);
  expect(first('re-enter').nodes[1].morph).toMatchObject({roles:'prefix',form:'re',surface:'re-'});
  expect(first('open-mindedness').nodes[1].morph).toMatchObject({operation:'compound',pos:'Adj'});
  expect(first('volcanoes').nodes[2].morph).toMatchObject({form:'s',surface:'es',features:'Number=Plur'});
  expect(first('non-replicable').nodes[1].label).toBe('non-');
  expect(first('non-replicable').analysis?.uncertain).toBe(true);
});

it('distinguishes irregular compound plurals from regular nouns and homographic verbs', () => {
  const readings = (word: string) => analyzeWord(word, { language: 'en', convention: 'standard' });
  for (const word of ['schoolchilds','grandchilds','stepchilds','ex-servicemans','ex-servicewomans','spokesmans','spokeswomans','dormouses','forefoots','walkmen','staymen']) {
    expect(readings(word).some(tree => tree.nodes[0].morph?.features === 'Number=Plur'),word).toBe(false);
  }
  for (const [word,base] of [['spokesmen','spokesman'],['spokeswomen','spokeswoman'],['schoolchildren','schoolchild'],
    ['ex-servicewomen','ex-servicewoman'],['g-men','g-man'],['t-women','t-woman'],['fieldmice','fieldmouse'],
    ['walkmans','walkman'],['staymans','stayman'],['humans','human'],['lowlifes','lowlife'],
    ['lowlives','lowlife'],['scarves','scarf'],['scarfs','scarf'],['hooves','hoof'],['hoofs','hoof']]) {
    const plurals = readings(word).filter(tree => tree.nodes[0].morph?.features === 'Number=Plur');
    expect(plurals.map(tree => tree.nodes[1].label),word).toEqual([base]);
  }
  for (const word of ['mans','chairmans','knifes','wolfs','leafs','loafs']) {
    expect(readings(word)[0].nodes[0].morph,word).toMatchObject({ pos:'V', features:'Person=3 Number=Sing Tense=Pres' });
  }
});

it('uses the category of a compound head and distinguishes homographic suffixes', () => {
  expect(treeSource(first('hardworking'))).toBe('[Adj [Adv hard] [Adj [V work] [Suffix -ing]]]');
  expect(first('backslide').nodes[0].morph).toMatchObject({operation:'compound',pos:'V'});
  expect(chain(first('inaccuracy'))).toBe('accurate/Adj in- inaccurate/Adj -cy inaccuracy/N');
  expect(chain(first('disloyalty'))).toBe('loyal/Adj dis- disloyal/Adj -ty disloyalty/N');
  expect(chain(first('abnormal'))).toBe('norm/N -al normal/Adj ab- abnormal/Adj');
  expect(chain(first('greenish'))).toBe('green/Adj -ish greenish/Adj');
  expect(chain(first('childish'))).toBe('child/N -ish childish/Adj');
  expect(chain(first('faster'))).toBe('fast/Adj -er faster/Adj');
  expect(analyzeWord('thinner').map(tree => tree.nodes[0].morph?.pos)).toEqual(['Adj','N']);
});

it('leaves opaque, malformed and unsupported forms unsegmented', () => {
  const words = 'news butter corner business department only summer winter dinner river animal letter university naked cunning trigger antic intense electricityxyz strangeqment xyzment catment singsed wroteing runned swimmed goed walkedness XYZish'.split(' ');
  for (const word of words) {
    const tree = first(word);
    expect(labels(tree),word).toEqual([word]);
    expect(tree.analysis?.uncertain,word).toBe(true);
  }
  for (const word of ['',' ','govern ++ ment','one two','abc→','x'.repeat(201)]) expect(() => first(word)).toThrow();
});

it('bounds search, needs no network and produces stable schema-valid editable diagrams', () => {
  const network = vi.fn(() => { throw Error('No network'); });
  vi.stubGlobal('fetch',network);
  try {
    for (const word of ['un'.repeat(90) + 'happy','un'.repeat(24) + 'kind','antidisestablishmentarianism','unpredictability','deindustrialization','misinterpretations','user-friendly','anti-war']) {
      const candidates = analyzeWord(word);
      expect(candidates.length).toBeLessThanOrEqual(6);
      expect(candidates).toEqual(analyzeWord(word));
      for (const tree of candidates) {
        expect(treeDiagramSchema.parse(tree)).toEqual(tree);
        expect(tree.nodes[0].label).toBe(word);
        for (const node of tree.nodes) if (node.morph?.links) {
          const owner = tree.nodes.find(p => p.children.includes(node.id))!;
          for (const link of node.morph.links) expect(owner.children).toContain(link.target);
        }
      }
    }
    expect(network).not.toHaveBeenCalled();
  } finally { vi.unstubAllGlobals(); }
});
