const valid=s=>s.length<=42&&/^[\p{Script=Tamil}]+$/u.test(s)&&/^[\p{L}\p{M}]+$/u.test(s);
const cases={accusative:'Acc',dative:'Dat',benefactive:'Ben',instrumental:'Ins',vocative:'Voc',ablative:'Abl'};
const otherCases=[['ில்','Loc'],['ிடம்','Loc'],['ுடன்','Com'],['ோடு','Com'],['ின்','Gen'],['ுடைய','Gen']];
const tense={past:'Past',future:'Fut',present:'Pres'};
export function compile({lemma,record}){
  const bare=new Set(),restricted=new Set();
  return {entry({word,forms=[],senses=[]},pos){
    if(!valid(word))return false;
    lemma(word,pos);
    if(pos==='N'){
      // Keep only a class marker for -am nouns without a paradigm.
      // An explicit restriction or table on any homograph wins.
      if(word.length>=4 && /[க-ஹ]ம்$/u.test(word)){
        if(forms.some(f=>f.source==='declension'||valid(f.form))||
          senses.some(s=>s.tags?.some(t=>['uncountable','singular','plural'].includes(t))))restricted.add(word);
        else bare.add(word);
      }
      const plural=forms.find(f=>valid(f.form)&&f.tags?.includes('nominative') && f.tags.includes('plural'))?.form??
        forms.find(f=>valid(f.form)&&f.tags?.length===1&&f.tags.includes('plural'))?.form;
      if(plural && plural!==word)record(plural,'plural',word);
      for(const {form,tags=[]} of forms){
        if(!valid(form)||form===word)continue;
        const pl=tags.includes('plural');
        if(pl?!plural:!tags.includes('singular'))continue;
        // Some columns have no machine-readable case name. Recover a
        // case only when both the number and the surface ending agree.
        const gram=cases[tags.find(t=>Object.hasOwn(cases,t))] ??
          (tags.includes('error-unrecognized-form')&&otherCases.find(([end])=>form.endsWith(end))?.[1]);
        if(gram)record(form,'case',word,pl?plural:'',gram);
      }
    }
    if(pos==='V'){
      for(const {form,tags=[]} of forms){
        if(!tags.includes('first-person')||!tags.includes('singular')||tags.includes('negative')||
          !valid(form)||!form.endsWith('ேன்'))continue;
        const time=tense[tags.find(t=>Object.hasOwn(tense,t))];
        if(time)record(form.slice(0,-3),'tense',word,time);
      }
    }
    return true;
  },finish(){
    for(const word of bare)if(!restricted.has(word))record(word,'class','am');
  }};
}
