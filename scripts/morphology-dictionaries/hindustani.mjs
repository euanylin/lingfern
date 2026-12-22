const hindi=/^[\p{Script=Devanagari}\u0901-\u0903\u093a-\u094f\u0951-\u0957]+$/u;
const urdu=/^[\u0621-\u063a\u0641-\u064a\u0671-\u06d3]+$/u;
const unmark=s=>s.replace(/[\u064b-\u0652\u0670]/gu,'').replace(/ي/g,'ی').replace(/ك/g,'ک');
const valid=(s,alphabet)=>s && alphabet.test(s) && /^[\p{L}\p{M}]+$/u.test(s) && s.length<=36;
const gender=item=>{
  const g=item.head_templates?.find(t=>t.name.endsWith('-noun'))?.args?.['1'];
  return /^f(?:-|$)/.test(g)?'Fem':/^m(?:-|$)/.test(g)?'Masc':'';
};

export function compile({code,lemma,record}){
  const hi=code==='hi';
  const norm=hi?s=>s:unmark;
  const alphabet=hi?hindi:urdu;
  function index(word,pos,item){
    if(!valid(word,alphabet))return false;
    if(pos==='V' && (!word.endsWith(hi?'ना':'نا')||word.length<3))return false;
    lemma(word,pos);
    if(pos==='N'&&gender(item))record(word,'gender',gender(item));
    return true;
  }
  return {
    // Entries with an explicit Urdu headword are cross-script evidence for
    // that lemma only. Never transliterate or copy over the Hindi inflections.
    extra(line){
      if(hi)return false;
      const item=JSON.parse(line);
      const pos=({noun:'N',adj:'Adj',verb:'V'})[item.pos];
      if(!pos || !item.senses?.some(s=>!s.tags?.some(t=>t==='form-of'||t==='alt-of')))return false;
      let used=false;
      for(const f of item.forms??[])if(f.tags?.includes('Urdu') && index(norm(f.form),pos,item))used=true;
      return used;
    },
    entry(item,pos){
      const word=norm(item.word);
      if(!index(word,pos,item))return false;
      for(const {form:text,tags=[]} of item.forms??[]){
        const form=norm(text);
        if(!valid(form,alphabet)||form===word||tags.includes('error-unrecognized-form'))continue;
        const number=tags.includes('plural')?'Plur':tags.includes('singular')?'Sing':'';
        const sex=tags.includes('feminine')?'Fem':tags.includes('masculine')?'Masc':'';
        const c=tags.includes('oblique')?'Obl':tags.includes('vocative')?'Voc':tags.includes('direct')?'Dir':'';
        if(pos==='N' && number && c)record(form,'nom',word,gender(item),number,c);
        if(pos==='Adj' && number && sex && c)record(form,'adj',word,sex,number,c);
        if(pos==='V' && hi && number && sex){
          if(tags.includes('perfective'))record(form,'pfv',word,sex,number,c);
          if(tags.includes('future')&&tags.includes('indicative'))record(form,'fut',word,sex,number);
        }
      }
      return true;
    },
  };
}
