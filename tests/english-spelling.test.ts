import { readFile } from 'node:fs/promises';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { lookupDictionary } from '../src/shared/dictionary';
import { analyzeEnglishWord } from '../src/shared/morphology-en';
import { internalPlurals } from '../src/shared/english-spelling';

beforeEach(() => {
  vi.stubGlobal('fetch', async (url: string) => new Response(await readFile('public' + url, 'utf8')));
});

afterEach(() => { vi.unstubAllGlobals(); });

const analyze = (word: string, pos?: string) => analyzeEnglishWord(word, { language: 'en', convention: 'standard', pos });
const spellings = [
  ['stomach','stomachs','stomaches'], ['monarch','monarchs','monarches'], ['patriarch','patriarchs','patriarches'],
  ['matriarch','matriarchs','matriarches'], ['epoch','epochs','epoches'], ['loch','lochs','loches'],
  ['tech','techs','teches'], ['biotech','biotechs','bioteches'], ['triptych','triptychs','triptyches'],
  ['quiz','quizzes','quizes'], ['whiz','whizzes','whizes'],
  ['why','whys','whies'], ['standby','standbys','standbies'], ['fly-by','fly-bys','fly-bies'],
  ['soliloquy','soliloquies','soliloquys'], ['colloquy','colloquies','colloquys'],
  ['to-do','to-dos','to-does'], ['logo','logos','logoes'], ['condo','condos','condoes'], ['hairdo','hairdos','hairdoes'],
  ['veto','vetoes','vetos'], ['superhero','superheroes','superheros'], ['potato','potatoes','potatos'],
  ['elf','elves','elfs'], ['calf','calves','calfs'], ['sheaf','sheaves','sheafs'],
];

it('uses the same spelling for segmented input, reverse analysis and inferred dictionary forms', async () => {
  for (const [base,form,bad] of spellings) {
    const plural = (word: string) => analyze(word,'N').some(tree =>
      tree.nodes[0].morph?.features === 'Number=Plur' && tree.nodes[1]?.label === base);
    expect(analyze(base + ' + -s','N')[0].analysis?.original,base).toBe(form);
    expect(plural(form),form).toBe(true);
    expect(plural(bad),bad).toBe(false);
    expect((await lookupDictionary(form)).senses.length,form).toBeGreaterThan(0);
    expect((await lookupDictionary(bad)).senses,bad).toEqual([]);
  }
});

it('respects the requested category before choosing the surface spelling', () => {
  for (const [base,noun,verb] of [
    ['leaf','leaves','leafs'], ['loaf','loaves','loafs'], ['knife','knives','knifes'], ['wolf','wolves','wolfs'],
    ['jackknife','jackknives','jackknifes'], ['quiz','quizzes','quizzes'], ['stomach','stomachs','stomachs'],
  ]) {
    for (const [pos,form] of [['noun',noun],['verb',verb]]) {
      const tree = analyze(base + ' + -s',pos)[0];
      expect(tree.analysis?.original,base).toBe(form);
      expect(tree.nodes[0].morph?.pos,base).toBe(pos === 'noun' ? 'N' : 'V');
      expect(tree.nodes[1].label,base).toBe(base);
    }
  }
  for (const [base,form] of [['watch','watches'],['march','marches'],['do','does'],['undergo','undergoes'],
    ['undo','undoes'],['tango','tangos'],['echo','echoes'],['whiz','whizzes']]) {
    const tree = analyze(base + ' + -s','V')[0];
    expect(tree.analysis?.original,base).toBe(form);
    expect(tree.nodes[0].morph?.pos,base).toBe('V');
  }
});

it('keeps non-final compound plurals separate from suffixes at the end of the word', async () => {
  for (const [base,form] of internalPlurals) {
    expect((await lookupDictionary(form)).matched,form).toBe(form === 'chevaux-de-frise' ? form : base);
    expect((await lookupDictionary(base + 's')).senses,base).toEqual([]);
    expect(analyze(base + ' + -s','N')[0].analysis?.original,base).toBe(form);
    expect(analyze(form)[0].nodes[1]?.label,form).toBe(base);
    expect(analyze(base + 's').some(t => t.nodes[0].morph?.features === 'Number=Plur'),base).toBe(false);
  }
});

it('keeps alternative plurals available for lookup and analysis', async () => {
  for (const [base, first, second] of [
    ['cloverleaf','cloverleaves','cloverleafs'], ['fez','fezzes','fezes'],
    ['jack-in-the-box','jacks-in-the-box','jack-in-the-boxes'], ['weirdo','weirdos','weirdoes'],
  ]) {
    for (const form of [first,second]) {
      expect((await lookupDictionary(form)).matched,form).toBe(base);
      expect(analyze(form,'N').some(tree =>
        tree.nodes[0].morph?.features === 'Number=Plur' && tree.nodes[1]?.label === base),form).toBe(true);
    }
  }
});

const hasVerb = (word: string, base: string, feature: string) => analyze(word,'V').some(tree =>
  tree.nodes[0].morph?.features === feature && tree.nodes[1]?.label === base);

it('recovers verb stems before -ed and -ing in both directions', async () => {
  for (const base of ['bivouac','shellac','panic','traffic','frolic','mimic','picnic','sic']) {
    for (const suffix of ['ed','ing']) {
      const form = base + 'k' + suffix;
      expect(hasVerb(form,base,suffix === 'ed' ? 'Tense=Past' : 'VerbForm=Part Aspect=Prog'),form).toBe(true);
      expect(analyze(base + ' + -' + suffix,'V')[0].analysis?.original,base).toBe(form);
      expect((await lookupDictionary(base + suffix)).senses,base + suffix).toEqual([]);
    }
  }
  for (const base of ['arc','talc']) {
    for (const insert of ['','k']) {
      expect(hasVerb(base + insert + 'ed',base,'Tense=Past'),base).toBe(true);
      expect(hasVerb(base + insert + 'ing',base,'VerbForm=Part Aspect=Prog'),base).toBe(true);
    }
  }
  for (const base of ['up','bet','wet','quit','output']) {
    const form = base + base.at(-1) + 'ed';
    expect(hasVerb(form,base,'Tense=Past'),form).toBe(true);
    expect(hasVerb(form,base,'VerbForm=Part Tense=Past'),form).toBe(true);
    expect(analyze(base + ' + -ed','V')[0].analysis?.original,base).toBe(form);
  }
  expect(hasVerb('upping','up','VerbForm=Part Aspect=Prog')).toBe(true);
});

it('distinguishes obligatory final l doubling from regional variants', async () => {
  for (const [suffix,feature] of [['ed','Tense=Past'],['ing','VerbForm=Part Aspect=Prog']]) {
    for (const base of ['control','patrol','compel','dispel','excel','expel','impel','propel','repel','rebel']) {
      const form = base + 'l' + suffix;
      expect(analyze(base + ' + -' + suffix,'V')[0].analysis?.original,base).toBe(form);
      expect(hasVerb(form,base,feature),form).toBe(true);
      expect(hasVerb(base + suffix,base,feature),base + suffix).toBe(false);
      expect((await lookupDictionary(form)).senses.length,form).toBeGreaterThan(0);
      expect((await lookupDictionary(base + suffix)).senses,base + suffix).toEqual([]);
    }
    for (const base of ['travel','cancel','label']) {
      expect(hasVerb(base + suffix,base,feature),base).toBe(true);
      expect(hasVerb(base + 'l' + suffix,base,feature),base).toBe(true);
    }
  }
});

it('accepts retained e without discarding established alternative readings', () => {
  for (const base of ['age','binge','queue','singe','swinge','tinge']) {
    expect(hasVerb(base + 'ing',base,'VerbForm=Part Aspect=Prog'),base).toBe(true);
    expect(analyze(base + ' + -ing','V')[0].nodes[0].morph?.pos,base).toBe('V');
  }
  for (const [form,base] of [['aging','age'],['binging','binge'],['queuing','queue'],['singing','sing'],['swinging','swing']]) {
    expect(hasVerb(form,base,'VerbForm=Part Aspect=Prog'),form).toBe(true);
  }
});

it('retains irregular verbs alongside regular variants and independent lexical entries', () => {
  for (const [form,base] of [['bade','bid'],['dove','dive'],['hove','heave'],['pled','plead'],['snuck','sneak'],['stuck','stick'],
    ['dived','dive'],['pleaded','plead'],['sneaked','sneak'],['mowed','mow'],['sawed','saw']]) {
    expect(hasVerb(form,base,'Tense=Past'),form).toBe(true);
  }
  for (const [form,base] of [['bidden','bid'],['stuck','stick'],['mown','mow'],['proven','prove'],['sawn','saw'],
    ['shaven','shave'],['trodden','tread']]) {
    expect(hasVerb(form,base,'VerbForm=Part Tense=Past'),form).toBe(true);
  }
  for (const [form,pos] of [['dove','N'],['stuck','Adj'],['mown','Adj'],['proven','Adj'],['shaven','Adj']]) {
    expect(analyze(form,pos)[0].nodes[0].morph?.pos,form).toBe(pos);
  }
});

it('keeps the supplied English stem when a literal join would change it', () => {
  for (const [base,suffix,word] of [
    ['hop','ing','hopping'], ['hope','ing','hoping'], ['grip','ing','gripping'], ['gripe','ing','griping'],
    ['plan','ing','planning'], ['plane','ing','planing'], ['stop','ed','stopped'], ['win','er','winner'],
    ['singe','ing','singeing'], ['dye','ing','dyeing'], ['travel','er','traveler'],
  ]) {
    const input = base + ' + -' + suffix;
    for (const language of ['en','auto']) {
      const result = analyzeEnglishWord(input,{language,convention:'standard'})[0];
      expect(result.analysis?.original,input).toBe(word);
      expect(result.nodes[1].label,input).toBe(base);
    }
    expect(analyze(word).some(tree => tree.nodes[1]?.label === base),word).toBe(true);
  }
});

it('prefers dictionary spellings for overlapping and rewritten English suffixes', async () => {
  for (const [base,suffix,word] of [
    ['full','ly','fully'], ['dull','ly','dully'], ['shrill','ly','shrilly'],
    ['true','ly','truly'], ['whole','ly','wholly'], ['subtle','ly','subtly'],
    ['tiny','ness','tininess'], ['value','able','valuable'], ['feasible','ity','feasibility'],
    ['actor','ess','actress'], ['awe','ful','awful'], ['dry','ly','dryly'], ['shy','ly','shyly'],
  ]) {
    const segmented = analyze(base + ' + -' + suffix)[0];
    expect(segmented.analysis?.original,base).toBe(word);
    expect(segmented.nodes[1].label,base).toBe(base);
    expect(analyze(word).some(tree => tree.nodes[1]?.label === base),word).toBe(true);
    expect((await lookupDictionary(word)).senses.length,word).toBeGreaterThan(0);
  }
  for (const word of ['fullly','dullly','shrillly']) expect(analyze(word)[0].nodes,word).toHaveLength(1);
  for (const word of ['dryly','drily','shyly','slyly','loveable','lovable']) {
    expect(analyze(word)[0].analysis?.original,word).toBe(word);
    expect(analyze(word)[0].nodes.length,word).toBeGreaterThan(1);
  }
});
