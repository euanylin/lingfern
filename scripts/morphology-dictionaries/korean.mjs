const hangul=/^[가-힣]+$/;
export function compile({lemma,record}){
  return {entry({word,forms=[]},pos){
    if(!hangul.test(word)||word.length>20)return false;
    if(pos==='V'||pos==='Adj'){
      if(!word.endsWith('다')||word.length<2)return false;
      for(const {form,tags=[]} of forms){
        if(!hangul.test(form)||form.length>24 || !tags.includes('infinitive'))continue;
        // Keep contracted and full connective forms so irregular Korean stems retain their
        // alternations.
        record(form,'connective',word,pos);
        record(word,'conjugation',form);
      }
    }
    lemma(word,pos);
    return true;
  }};
}
