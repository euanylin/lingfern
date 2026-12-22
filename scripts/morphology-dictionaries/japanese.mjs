const word=/^(?=\p{L}+$)[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}ー々]+$/u;

export function compile({lemma,record}){
  return {extra(line){
    if(!line.startsWith('{"id"'))return false;
    const {kanji,kana,sense}=JSON.parse(line.slice(0,-1));
    for(const s of sense){
      if(s.misc.some(t=>['arch','obs'].includes(t)))continue;
      const tags=s.partOfSpeech;
      for(const [forms,applies] of [[kanji,s.appliesToKanji],[kana,s.appliesToKana]]){
        for(const {text,common,tags:formTags} of forms){
          if(!word.test(text) || text.length>20 || formTags.some(t=>['ik','iK','ok','oK'].includes(t)))continue;
          if(!applies.includes('*')&&!applies.includes(text))continue;
          const type=tags.find(tag=>/^v[15]/.test(tag));
          if(type && /[うくぐすつぬぶむる]$/.test(text)){
            record(text,'v',type.startsWith('v1')?'ichidan':'godan');
            lemma(text,'V');
          }
          if(tags.includes('adj-i')&&text.endsWith('い')){
            record(text,'adj','i');
            lemma(text,'Adj');
          }
          if(tags.includes('vs')){
            lemma(text,'N');
            record(text,'suru','V');
          }else if(tags.includes('n') && (kanji.length===0||forms===kanji||common))lemma(text,'N');
          if(common && (type||tags.includes('adj-i')))record(text,'common','1');
        }
      }
    }
    return true;
  },entry(item,pos){
    if(!word.test(item.word) || item.word.length>20)return false;
    const tags=item.senses.flatMap(s=>s.tags??[]);
    if(tags.includes('archaic')&&tags.includes('classical'))return false;
    lemma(item.word,pos);
    const templates=item.head_templates??[];
    for(const {name,args:a} of templates){
      if(name==='ja-adj' && (a.infl==='i'||tags.includes('-i')) && item.word.endsWith('い'))record(item.word,'adj','i');
      if(name!=='ja-verb')continue;
      const group=/^(?:1|1s|1r)$/.test(a.type)||tags.includes('godan')?'godan':
        a.type==='2'||tags.includes('ichidan')?'ichidan':'';
      if(!group)continue;
      const readings=[item.word,a['1'],a['2']].filter(v=>v && v.length<=20 && word.test(v) && /[うくぐすつぬぶむる]$/.test(v));
      for(const verb of readings){
        if(verb!==item.word && (!/^[\p{Script=Hiragana}ー]+$/u.test(verb) || verb.at(-1)!==item.word.at(-1)))continue;
        lemma(verb,'V');
        record(verb,'v',group);
      }
    }
    if(pos==='N' && (tags.includes('suru') || item.forms?.some(f=>f.form===item.word+'する')))record(item.word,'suru','V');
    return true;
  }};
}
