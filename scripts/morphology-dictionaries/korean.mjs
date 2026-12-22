const hangul=/^[가-힣]+$/;
export function compile({lemma,record}){
  return {entry({word,forms=[]},pos){
    if(!hangul.test(word)||word.length>20)return false;
    if(pos==='V'||pos==='Adj'){
      if(!word.endsWith('다')||word.length<2)return false;
      for(const {form,tags=[]} of forms){
        if(!hangul.test(form)||form.length>24 || !tags.includes('infinitive'))continue;
        // The connective in -아/어 encodes the lexical alternation even
        // for ㄷ, ㅂ, 르 irregular verbs. Keep contracted spellings too.
        record(form,'connective',word,pos);
        record(word,'conjugation',form);
      }
    }
    lemma(word,pos);
    return true;
  }};
}
