// Require an attested pair, not just a class-like substring.
const classes=[['i','ii','m','wa'],['i','ii','mw','w'],['iii','iv','m','mi'],['iii','iv','mw','mi'],
  ['v','vi','ji','ma'],['v','vi','','ma'],['vii','viii','ki','vi'],['vii','viii','ch','vy'],['ix','x','','']];
const ordinal=['i','ii','iii','iv','v','vi','vii','viii','ix','x'];
const valid=/^[a-z]+(?:'[a-z]+)?$/u;

export function compile({lemma,record}){
  return {
    // Some derived verbs are themselves fully conjugated lemmas. Retain
    // both the lexical stem and the reversible extension as alternatives.
    includeForm:item=>item.head_templates?.some(h=>h.name==='sw-verb'),
    entry({word,senses,forms=[],head_templates=[]},pos) {
    if(!valid.test(word))return false;
    if(pos==='V' && !head_templates.some(h=>h.name==='sw-verb'||h.name==='head'&&h.args['2']==='verb'))return false;
    lemma(word,pos);
    if(pos==='N')for(const {form,tags=[]} of forms){
      if(!valid.test(form) || !tags.includes('plural'))continue;
      for(const [sg,pl,left,right] of classes){
        if(!tags.includes('class-'+pl) || !senses.some(s=>s.tags?.includes('class-'+sg)))continue;
        const base=word.slice(left.length);
        if(!word.startsWith(left) || form!==right+base || !base)continue;
        record(word,'class',base,left,String(ordinal.indexOf(sg)+1),word);
        record(form,'class',base,right,String(ordinal.indexOf(pl)+1),word);
      }
    }
    return true;
  }};
}
