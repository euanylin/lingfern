const bare=s=>s.replace(/\p{M}/gu,'');
const valid=s=>/^[א-ת][א-ת\u05b0-\u05bd\u05bf\u05c1\u05c2\u05c7]*$/u.test(s)&&s.length<=40;
const classes={pa:"Pa'al",ni:"Nif'al",pi:"Pi'el",pu:"Pu'al",hi:"Hif'il",hu:"Huf'al",hit:"Hitpa'el",hif:"Hif'il",huf:"Huf'al"};

function verbalRoot(item,word,type){
  for(const {name,args:a} of item.etymology_templates??[]){
    const token=name==='he-rootbox'?a['1']:name==='he-root'?a['1']:a['2']===':root'?a['3']:undefined;
    if(!token||!/[־-]/.test(token))continue;
    const root=bare(token).replace(/[־-]/g,'');
    if(/^[א-ת]{3,4}$/.test(root))return root;
  }
  // A three-consonant qal citation head supplies the radical sequence.
  // Other binyanim require an explicit root, not prefix stripping.
  return type==="Pa'al" && word.length===3?word:'';
}

export function compile({lemma,record}){
  return {entry(item,pos){
    if(!valid(item.word))return false;
    const word=bare(item.word);
    const head=item.head_templates?.find(t=>t.name.startsWith('he-'))?.args??{};
    const type=classes[head['1']]??'';
    const gender=head.g==='m'?'m':head.g==='f'?'f':'';
    const root=pos==='V'?verbalRoot(item,word,type):'';
    lemma(word,pos);
    if(type&&pos==='V')record(word,'class',type,root);
    const forms=item.forms??[];
    const canon=forms.filter(f=>f.tags?.includes('canonical')&&valid(f.form));
    for(const f of canon)if(bare(f.form)===word)record(word,'head',pos,f.form,gender);
    for(const {form,tags=[]} of forms){
      if(!valid(form))continue;
      const key=bare(form);
      const num=tags.includes('plural')?'p':tags.includes('singular')?'s':'';
      const sex=tags.includes('masculine')===tags.includes('feminine')?'':tags.includes('masculine')?'m':'f';
      if(pos==='V'){
        const time=tags.includes('past')?'p':tags.includes('future')?'f':tags.includes('present')?'n':tags.includes('imperative')?'i':'';
        if(!time||!num||tags.includes('passive')||tags.includes('negative'))continue;
        const person=tags.includes('first-person')?'1':tags.includes('second-person')?'2':tags.includes('third-person')?'3':'';
        record(key,'v',word,form,type,root,time,num,sex,person);
      }else if(num==='p' && key!==word && /(?:ים|ות)$/.test(key) && !tags.includes('construct') && !tags.includes('possessive') && (pos==='N'||pos==='Adj')){
        record(key,'plural',word,form,pos,sex||gender);
      }
    }
    return true;
  }};
}
