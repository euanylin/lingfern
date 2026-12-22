import {formations} from './formation.mjs';
const valid=/^[a-zñ]+(?:-[a-zñ]+)*$/u;
const plain=s=>s.normalize('NFD').replace(/[\u0300\u0301\u0302\u0304]/gu,'').normalize('NFC');

export function compile({lemma,record}){
  return {entry(item,pos) {
    const word=plain(item.word);
    if(!valid.test(word))return false;
    lemma(word,pos);
    for(const pieces of formations(item,'tl')){
      if(pieces.length!==2)continue;
      const [a,b]=pieces.map(plain);
      const [stem,mark]=a.endsWith('-')?[b,a]:[a,b];
      if(!valid.test(stem) || stem.length<2 || !/^-?[a-z]+-(?: -[a-z]+)?$|^-[a-z]+$/u.test(mark))continue;
      const affix=mark.replaceAll('-','').split(' ');
      const shape=mark.includes(' ')?'around':mark.startsWith('-')?mark.endsWith('-')?'inside':'right':'left';
      if(stem===word)continue;
      const spelled=shape==='around'?affix[0]+stem+affix[1]:
        shape==='left'?affix[0]+stem:shape==='right'?stem+affix[0]:stem[0]+affix[0]+stem.slice(1);
      if(word.replaceAll('-','')!==spelled.replaceAll('-','') &&
        !(shape==='right' && word===stem.replace(/o([^aeiou]?)$/,'u$1')+affix[0]))continue;
      record(stem,'family',mark);
      record(word,shape,stem,pos,...affix);
    }
    if(pos==='V')for(const {form,tags,source} of item.forms??[]){
      const aspect=tags?.includes('progressive')?'Imp':tags?.includes('completive')?'Perf':tags?.includes('contemplative')?'Prosp':'';
      if(!source && aspect && valid.test(plain(form)) && !tags.some(tag=>tag.includes('error')))record(plain(form),'aspect',word,aspect);
    }
    return true;
  }};
}
