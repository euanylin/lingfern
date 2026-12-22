import { expect, it } from 'vitest';
import { analyzeWrittenWord, createTreeAnalyzerSession, treeAnalyzers, wordLanguage, type TreeAnalyzers } from '../src/data/treeAnalyzers';
import { createTreeAnalysis } from '../src/data/treeAnalysis';
import { analyzeWord } from '../src/shared/morphology';
import { analyzeFrenchWord } from '../src/shared/morphology-fr';
import { convertTheory } from '../src/shared/theory-conversion';
import { treeDiagramSchema, treeSource, type TreeDiagram } from '../src/shared/tree';
import { candidateChoices } from '../src/shared/tree-candidates';
import { morphologyFrameworks, theoryPresets } from '../src/shared/tree-theory';
import { diagnose } from '../src/shared/tree-validation';

const options = {language:'fr',convention:'standard'};
const first = (word:string,context?:string,pos?:string) => analyzeWord(word,{...options,context,pos})[0];
const signal = new AbortController().signal;

function path(tree: TreeDiagram,id=tree.root): string {
  const node = tree.nodes.find(n=>n.id===id)!;
  const word = node.label + '/' + node.morph?.pos;
  if (!node.children.length) return word;
  if (node.children.length === 1) return path(tree,node.children[0]) + ' → ' + word;
  const children = node.children.map(child=>tree.nodes.find(n=>n.id===child)!);
  const [affix,stem] = children[0].morph?.roles === 'prefix' ? children : children.toReversed();
  expect(affix.morph?.links).toContainEqual(expect.objectContaining({target:stem.id,relation:'attaches'}));
  expect(stem.morph?.roles).toContain('base');
  expect(children.map(c=>c.morph?.surface ?? c.morph?.form).join('').replace('∅','')).toEqual(node.morph?.form);
  return path(tree,stem.id) + ' ' + affix.label + ' ' + word;
}

it.each([
  ['inutilement','utile/Adj in- inutile/Adj -ment inutilement/Adv'],
  ['impossibilités','possible/Adj im- impossible/Adj -ité impossibilité/N -s impossibilités/N'],
  ['internationalisation','nation/N -al national/Adj inter- international/Adj -iser internationaliser/V -ation internationalisation/N'],
  ['malheureusement','heureux/Adj mal- malheureux/Adj -ment malheureusement/Adv'],
  ['illégalement','légal/Adj il- illégal/Adj -ment illégalement/Adv'],
  ['irresponsabilité','responsable/Adj ir- irresponsable/Adj -ité irresponsabilité/N'],
  ['relire','lire/V re- relire/V'],
  ['campais','camp/N -er camper/V -ais campais/V'],
  ['souffrances','souffrir/V -ance souffrance/N -s souffrances/N'],
  ['improbabilité','probable/Adj im- improbable/Adj -ité improbabilité/N'],
  ['gracieusement','grâce/N -ieux gracieux/Adj -ment gracieusement/Adv'],
  ['inséparable','séparer/V -able séparable/Adj in- inséparable/Adj'],
  ['réécrire','écrire/V ré- réécrire/V'],
  ['lecteurs','lire/V -eur lecteur/N -s lecteurs/N'],
  ['développement','développer/V -ment développement/N'],
  ['enseignement','enseigner/V -ment enseignement/N'],
  ['chanteuses','chanter/V -euse chanteuse/N -s chanteuses/N'],
  ['heureuses','heureux/Adj -e heureuse/Adj -s heureuses/Adj'],
  ['belles','beau/Adj -e belle/Adj -s belles/Adj'],
  ['mangées','manger/V -é mangé/V -e mangée/V -s mangées/V'],
  ['chevaux','cheval/N → chevaux/N'],
  ['yeux','œil/N → yeux/N'],
  ['sommes','être/V → sommes/V'],
])('checks every constituent, category and spelling of %s',(word,expected)=>{
  expect(path(first(word))).toBe(expected);
});

it('keeps citation forms distinct from surface alternations and competing paths independent',()=>{
  const t = first('impossibilité');
  expect(t.nodes[1].morph).toMatchObject({form:'impossible',surface:'impossibil'});
  expect(t.nodes[2].morph).toMatchObject({form:'in',surface:'im'});
  expect(first('heureusement').nodes[1].morph).toMatchObject({form:'heureux',surface:'heureuse'});
  const choices = analyzeFrenchWord('malheureusement');
  expect(choices.map(t=>path(t))).toEqual([
    'heureux/Adj mal- malheureux/Adj -ment malheureusement/Adv',
    'malheur/N -eux malheureux/Adj -ment malheureusement/Adv',
  ]);
  expect(choices.every(t=>t.analysis?.uncertain)).toBe(true);
  const other = structuredClone(choices[1]);
  choices[0].nodes[1].label='edited';
  expect(choices[1]).toEqual(other);
});

it('keeps all five readings of désengage and uses mood and person cues',()=>{
  const choices = analyzeFrenchWord('désengage');
  expect(choices).toHaveLength(5);
  expect(new Set(candidateChoices(choices.map(diagram=>({diagram}))).map(c=>c.detail)).size).toBe(5);
  for (const choice of choices) {
    expect(path(choice)).toEqual('engager/V dés- désengager/V -e désengage/V');
    expect(choice.nodes.at(-1)?.morph?.features).toEqual(choice.nodes[0].morph?.features);
  }
  for (const [context,mood,person] of [
    ['Je désengage','Ind','1'],['Elle désengage','Ind','3'],['Il faut que je désengage','Sub','1'],
    ["Il faut qu’il désengage",'Sub','3'],['Désengage !','Imp','2'],
  ]) expect(first('désengage',context).nodes[0].morph?.features).toBe(
    'Mood='+mood+' Tense=Pres Person='+person+' Number=Sing');
});

it('ranks homographs and handles irregular verbs and null inflection locally',()=>{
  expect(analyzeFrenchWord('lançons').map(t=>path(t))).toContain('lance/N -er lancer/V -ons lançons/V');
  expect(path(first('lançons'))).toBe('lancer/V -ons lançons/V');
  expect(first('improbabilité').analysis?.uncertain).toBe(true);
  expect(path(first('avions','les avions'))).toBe('avion/N -s avions/N');
  expect(path(first('avions','nous avions'))).toBe('avoir/V → avions/V');
  expect(first('avions',undefined,'nom').nodes[0].morph?.pos).toBe('N');
  expect(first('suis','tu suis').nodes[1].label).toBe('suivre');
  expect(first('suis','je suis').nodes[1].label).toBe('être');
  expect(first('parlant').analysis?.reading).toBe('V · Part.Pres · parler');
  for (const [lemma,forms] of [['être','suis es est sommes êtes sont'],['avoir','ai as a avons avez ont'],
    ['aller','vais vas va allons allez vont'],['faire','fais fais fait faisons faites font']]) {
    forms.split(' ').forEach((form,i)=>{
      const items=analyzeFrenchWord(form);
      expect(items.some(t=>t.nodes[1]?.label===lemma && t.nodes[0].morph?.features===
        'Mood=Ind Tense=Pres Person='+(i%3+1)+' Number='+(i<3?'Sing':'Plur')),form).toBe(true);
      expect(items.some(t=>t.nodes[1]?.label==='bienvenir')).toBe(false);
    });
  }
  const zero = analyzeFrenchWord('prix',{...options,convention:'zero',context:'les prix'})[0];
  expect(path(zero)).toBe('prix/N ∅ prix/N');
  expect(first('prix','le prix').nodes).toHaveLength(1);
});

it('does not guess arbitrary boundaries, invent unknown roots or split opaque headwords',()=>{
  for (const word of ['soleil','bonheur','couleur','maison','avion','papillon','vieux','diable','famille']) {
    expect(first(word).nodes,word).toHaveLength(1);
  }
  for (const word of ['xyzment','plûrvissaient','faux-mot-inconnu']) {
    const tree = first(word);
    expect(tree.nodes).toHaveLength(1);
    expect(tree.nodes[0].morph?.roles).toBeUndefined();
    expect(tree.analysis).toMatchObject({original:word,language:'fr',uncertain:true});
  }
  for (const word of ['deux mots','a + + b','123','-','a'.repeat(201)]) expect(()=>first(word)).toThrow('MORPH_INPUT');
  for (const [word,base,surface] of [['porte-monnaie','porter','porte-'],['gratte-ciel','gratter','gratte-'],['portefeuille','porter','porte']]) {
    const tree = first(word);
    expect(tree.nodes[0].morph?.operation).toBe('compound');
    expect(tree.nodes[1].morph).toMatchObject({form:base,surface,pos:'V'});
    expect(tree.nodes[1].morph?.surface + tree.nodes[2].label).toBe(word);
  }
});

it('uses the same licensed alternations for steps and marked segments, retaining supplied boundaries',async()=>{
  for (const text of ['in- + possible + -ité','im- + possible + -ité','impossible + -ité','possible → impossible → impossibilité']) {
    const [tree]=await analyzeWrittenWord(text,{...options,language:'auto'});
    expect(tree.analysis).toMatchObject({language:'fr',original:'impossibilité',autoLanguage:true});
    expect(path(tree)).toEqual(path(first('impossibilité')));
  }
  for (const [input,word] of [['mal- + heureux + -ment','malheureusement'],['heureux + -e + -s','heureuses'],
    ['in- + utile + -ment','inutilement'],['in- + possible + -ity','impossibility'],['un- + happy + -ness','unhappiness']]) {
    const [result] = await analyzeWrittenWord(input,{...options,language:'auto'});
    expect(path(result)).toBe(path(analyzeWord(word)[0]));
    expect(result).toEqual(analyzeWord(input)[0]);
  }
  expect(path(first('heureux + -e + -s'))).toBe(path(first('heureuses')));
  expect(first('-in + utile + -ment').nodes[0].children).toHaveLength(3);
  expect(first('xob + flon + ment').analysis?.uncertain).toBe(true);
  const text = treeSource(first('inutilement'));
  expect(text).toBe('[Adv [Adj [Prefix in-] [Adj utile]] [Suffix -ment]]');
  expect(treeSource((await analyzeWrittenWord(text,options))[0])).toBe(text);
});

it('keeps handwritten input usable without dictionaries and respects the registered writing adapter',async()=>{
  const registry = new Map<string,TreeAnalyzers>();
  const manual = (text:string,language='auto')=>analyzeWrittenWord(text,{convention:'standard',language},registry);
  expect((await manual('读 + 者'))[0].nodes.map(n=>n.label)).toEqual(['读者','读','者']);
  expect((await manual('sulat → sumulat','tl'))[0].nodes[0].morph?.operation).toBe('infixation');
  const written = async()=>[first('inutilement')];
  registry.set('fr',{...treeAnalyzers('fr'),written});
  expect((await manual('in- + utile + -ment','fr-CA'))[0]).toEqual(first('inutilement'));
  expect((await manual('[N [Root test]]','fr'))[0].nodes[0].label).toBe('N');
});

it.each(['impossibilité','désengage','heureuses','mangées','sommes','porte-monnaie'])(
  'projects %s through all six models and restores the editable graph',word=>{
    const tree = first(word);
    for (const framework of morphologyFrameworks) {
      const next = convertTheory(tree,{mode:'morphology',framework});
      expect(diagnose(next).filter(x=>x.kind==='constraint' || x.kind==='data')).toEqual([]);
      expect(next.nodes[0].morph?.form).toBe(word);
      if (framework==='distributed' && word==='désengage') expect(next.nodes[0].label).toBe('InflP');
      if (framework==='paradigm' && word==='mangées') expect(next.nodes[1].label).toBe('MANGER');
      expect(convertTheory(treeDiagramSchema.parse(JSON.parse(JSON.stringify(next))),theoryPresets.traditional).nodes)
        .toEqual(tree.nodes);
    }
  });

it('selects French only for morphology, preserves regional tags and lets explicit choices win',async()=>{
  const session=createTreeAnalyzerSession(createTreeAnalysis());
  expect(treeAnalyzers('fr-FR','dependency').syntax).toBeUndefined();
  expect(session.syntax('fr','Je lis.','constituency').run).toBeUndefined();
  for (const word of ['relecture','refaire','rapidement','chevaux','impossibilité','malheureusement','heureuses']) {
    const plan=await session.morphology('auto',word,options);
    expect(plan.resolved).toEqual({language:'fr',autoLanguage:true});
    expect((await plan.run!(signal))[0].nodes.length).toBeGreaterThan(1);
  }
  for (const word of ['internationalisation','ex-spouse','non-buoyant','unlockable','nationalisation','affordability',
    'rebat','recense','recolonise','referment','remobilise','repique','requit','resocialise','nonane','reformate','retour']) {
    expect((await wordLanguage('auto',word,'standard')).language).toBe('en');
    expect(analyzeWord(word)[0].analysis?.language).toBe('en');
  }
  const reading=await session.morphology('auto','internationalisation',{convention:'standard',context:"L’internationalisation des entreprises françaises est en cours."});
  expect(reading.resolved.language).toBe('fr');
  expect((await session.morphology('en','impossibilité',options)).resolved.language).toBe('en');
  const word = 'Impossibilite\u0301';
  const plan = await session.morphology('fr-CA',word,options);
  const [tree] = await plan.run!(signal);
  expect(tree.analysis).toMatchObject({original:word,language:'fr-CA',autoLanguage:false});
  expect(path(tree)).toBe(path(first('impossibilité')));
  const cancel = new AbortController();
  const stale = plan.run!(cancel.signal);
  cancel.abort();
  await expect(stale).rejects.toMatchObject({name:'AbortError'});
  const english = await session.morphology('en','unlockable',options);
  expect(await english.run!(signal)).toHaveLength(2);
  session.dispose();
});
