const clean=s=>s.replace(/[\u064b-\u0652\u0670]/gu,'').replace(/ي/g,'ی').replace(/ك/g,'ک');
const valid=s=>s.length<=36 && /^[\p{Script=Arabic}]+(?:\u200c[\p{Script=Arabic}]+)*$/u.test(s) &&
  /^[\p{L}]+(?:\u200c[\p{L}]+)*$/u.test(s);
export function compile({lemma,record}){
  return {entry(item,pos){
    const word=clean(item.word);
    if(!valid(word))return false;
    if(pos==='V'){
      if(!/[دت]ن$/u.test(word) || word.length<3)return false;
      record(word.slice(0,-1),'past',word);
      for(const {form,tags=[]} of item.forms??[]){
        if(!tags.includes('stem')||!tags.includes('present'))continue;
        for(const spelling of clean(form).split(/[,،] */u))if(valid(spelling))record(spelling,'present',word);
      }
    }
    if(pos==='N'){
      for(const {form,tags=[]} of item.forms??[]){
        const plural=clean(form);
        if(!tags.includes('plural')||!valid(plural)||plural===word)continue;
        record(plural,'plural',word);
      }
    }
    lemma(word,pos);
    return true;
  }};
}
