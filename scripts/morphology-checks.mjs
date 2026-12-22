import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

export const tags = {N:'N',V:'V',Adj:'A',Adv:'D'};

export function vocabulary(rows) {
  const words=new Set();
  for (const line of rows.split('\n')) {
    if (!line || line.startsWith('#') || line.startsWith('[')) continue;
    for (const token of line.split(' ')) {
      if (/^[\p{L}-]+(?:\/[NAVD])?$/u.test(token) && !/^-|-$/.test(token)) words.add(token.split('/')[0]);
    }
  }
  return words;
}

export function checkTree(word,tree) {
  assert.equal(tree.nodes[0].morph.form,word,word);
  const byId = new Map(tree.nodes.map(n=>[n.id,n]));
  for (const node of tree.nodes) {
    const children = node.children.map(id=>byId.get(id));
    if (!children.length) continue;
    if (children.length === 1) {
      assert(['zero inflection','stem change','suppletion'].includes(node.morph.operation),word);
      assert(children[0].morph.roles.includes('stem'),word);
      continue;
    }
    if(node.morph.operation==='circumfixation') {
      const [base,affix]=children;
      const [link]=affix.morph.links;
      assert.equal(link.target,base.id,word);
      assert.equal(link.relation,'around',word);
      const [left,body]=link.range.split('|');
      assert.equal(left+body,base.morph.surface,word);
      assert.equal(left+affix.morph.form.replace('-…-',body),node.morph.form,word);
      continue;
    }
    assert.equal(children.map(k=>k.morph.surface ?? k.morph.form).join('').replaceAll('∅',''),node.morph.form,word);
    const links = children.flatMap(k=>k.morph.links ?? []);
    assert(links.length && links.every(link=>node.children.includes(link.target)),word);
    if (node.morph.operation === 'compound') continue;
    const prefix = children[0].morph.roles === 'prefix';
    const [affix,base] = prefix ? children : children.toReversed();
    assert.equal(affix.morph.roles,node.morph.operation==='zero inflection' ? 'zero' : node.morph.operation==='cliticisation' ? 'clitic' : prefix ? 'prefix' : 'suffix',word);
    assert.equal(affix.morph.links[0].target,base.id,word);
    assert(base.morph.roles?.includes('base'),word);
  }
}

export function sweep(analyze,data) {
  const words = new Set();
  for (const pattern of data.patterns) {
    const [key,list] = pattern.split('\t');
    const rules = key.split(' ').slice(1).map(id=>data.rules[parseInt(id,data.language ? 36 : 10)].split('\t'));
    for (const base of list.split(' ')) {
      words.add(base);
      for (const [,drop,add,affix] of rules) {
        assert(affix.endsWith('-')?base.startsWith(drop):base.endsWith(drop),base);
        words.add(affix.endsWith('-') ? add + base.slice(drop.length) : base.slice(0,base.length-drop.length) + add);
      }
    }
  }
  let trees = 0, single = 0;
  for (const word of words) {
    const choices = analyze(word);
    assert(choices.length && choices.length<=6,word);
    assert.equal(new Set(choices.map(t=>t.analysis.reading)).size,choices.length,word);
    if (choices[0].nodes.length === 1) single++;
    for (const tree of choices) {
      checkTree(word,tree);
      trees++;
    }
  }
  console.log('Shape and surface reconstruction only',{words:words.size,trees,single});
}

export function describe(tree) {
  const root = tree.nodes[0], byId = new Map(tree.nodes.map(n=>[n.id,n]));
  const label = node => node.label + '/' + tags[node.morph.pos];
  let stem = root;
  while (stem.morph.features && stem.children.length) stem = stem.children.map(id=>byId.get(id)).find(n=>n.morph.pos)??byId.get(stem.children[0]);
  function path(node) {
    if (!node.children.length) return label(node);
    if (node.morph.operation !== 'derivation') return '?';
    const [left,right] = node.children.map(id=>byId.get(id));
    const [affix,base] = left.morph.roles === 'prefix' ? [left,right] : [right,left];
    return path(base) + ' ' + affix.label + ' ' + label(node);
  }
  return {chain:path(stem),features:root.morph.features?.split(' ') ?? [],pos:root.morph.pos};
}

export async function evaluate(id,analyze,wordLanguage,args) {
  const text=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
  const seen=new Set(),stats={};
  let section;
  const base='tests/fixtures/morphology-'+id;
  const regression=text(base+'.txt');
  const evaluation=args.includes('--evaluation');
  const review=args.includes('--review');
  assert(!(evaluation&&review),'Choose one set of fixtures');
  const rows=review?text(base+'-review.txt'):evaluation?text(base+'-evaluation.txt'):regression;
  if(evaluation||review)assert.deepEqual([...vocabulary(rows).intersection(vocabulary(regression))],[]);
  if(review)assert.deepEqual([...vocabulary(rows).intersection(vocabulary(text(base+'-evaluation.txt')))],[]);
  for(const row of rows.split('\n')){
    if(!row||row.startsWith('#'))continue;
    if(row.startsWith('[')){
      section=row.slice(1,-1);
      stats[section]={count:0,first:0,any:0,auto:0,autoMiss:0,unknown:0,uncertain:0};
      continue;
    }
    const field=stats[section];
    const negative=section==='simple'||section==='unknown';
    const derivation=section==='derivation',ambiguous=section==='ambiguous';
    for(const sample of negative?row.split(' '):[row]){
      const tokens=sample.split(' '), at=tokens.findLastIndex(x=>x.includes('/'));
      const word=derivation ? tokens[at].split('/')[0] : tokens[at+1];
      const chain=tokens.slice(0,at+1).join(' '),features=tokens.slice(at+2);
      assert(word && !seen.has(word),word);
      seen.add(word);
      const choices=analyze(word);
      for(const tree of choices)checkTree(word,tree);
      const readings=choices.map(describe);
      const same=(d,criteria)=>d.chain===chain && criteria.every(feature=>d.features.includes(feature));
      const variants=ambiguous?features.map(f=>f.split(',')):[];
      const complete=variants.every(criteria=>readings.some(d=>same(d,criteria)));
      const matches=readings.map((d,index)=>{
        if(negative)return choices[index].nodes.length===1;
        if(derivation)return d.chain===chain && !d.features.length;
        if(ambiguous)return complete && variants.some(criteria=>same(d,criteria));
        return same(d,features) && tags[d.pos]===chain.at(-1);
      });
      field.count++;
      field.first+=Number(matches[0]);
      field.any+=Number(matches.includes(true));
      const recognized=(await wordLanguage('auto',word,'standard')).language===id;
      field.auto+=Number(recognized);
      field.autoMiss+=Number(matches[0]&&!recognized);
      field.unknown+=Number(!choices[0].analysis.reading);
      field.uncertain+=Number(choices[0].analysis.uncertain);
      if (args.includes('--verbose')&&!matches[0])console.log(id,section,word,matches.includes(true)?'ALT':'MISS',readings[0].chain,...readings[0].features);
    }
  }
  assert.deepEqual(Object.values(stats).map(g=>g.count),[80,60,40,20,50,50]);
  const sum=key=>Object.values(stats).slice(0,4).reduce((n,g)=>n+g[key],0);
  const result={id,evaluation,...(review?{review}:{}),first:sum('first'),any:sum('any'),falseSplits:100-stats.simple.first-stats.unknown.first,
    auto:sum('auto'),autoMiss:sum('autoMiss'),unknown:sum('unknown'),uncertain:sum('uncertain')};
  console.table(stats);
  console.log(JSON.stringify(result));
  if(args.includes('--check')){
    assert(result.first>=170,id+' has fewer than 170/200 matching first choices');
    assert(result.falseSplits<=3,id+' has more than 3/100 false splits');
  }
}
