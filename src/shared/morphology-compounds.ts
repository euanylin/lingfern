import {root,type Candidate} from './morphology-engine';
import {attach,compound,dictionaryLanguage,duplicate,type Lexicon} from './morphology-dictionary';
import type {WordPack} from './morphology-pack';
import {alphabets} from './morphology-routes';

const nominalizers=['การ','ความ','นัก','ผู้'];
const thaiHeads=['เครื่อง','โรง','ห้อง','น้ำ','ลูก','แม่','พ่อ','ของ','ร้าน','ชาว','รถ','ข้าว','ปลา','สัตว์','คน','ดอก','ต้น','ใบ'];
const coordinated=new Set(['cha mẹ','bố mẹ','ông bà','quần áo','áo quần','sách vở','sách báo','anh em','vợ chồng',
  'mua bán','ăn uống','tay chân','chân tay','พ่อแม่','พี่น้อง','ผัวเมีย','ปู่ย่า','เสื้อผ้า']);
const tone=(s:string)=>s.normalize('NFD').replace(/[\u0300\u0301\u0303\u0309\u0323]/gu,'').normalize('NFC');

function vietnameseCopy(word:string,lex:Lexicon):Candidate[]{
  const parts=word.split(' ');
  if(parts.length!==2)return [];
  const [a,b]=parts;
  const found:Candidate[]=[];
  for(const [pos,base,copy,at] of lex.facts(word,'repeat')){
    const tree=duplicate(root(base,pos),word,copy,at==='0',base,pos,'Redup=Partial');
    found.push({tree,score:65});
  }
  if(a===b && !lex.facts(word,'loan').length){
    for(const pos of lex.tags(a))if(pos==='Adj'||pos==='V'||pos==='Adv'){
      const tree=duplicate(root(a,pos),word,b,false,a,pos,'Redup=Full');
      found.push({tree,score:pos==='Adj'?60:48,uncertain:!lex.has(word)});
    }
  }else if(a!==b && tone(b)===a && lex.has(b,'Adj') && !lex.has(word)){
    // Tone leveling in the first copy. Never fold diacritics for lookup.
    found.push({tree:duplicate(root(b,'Adj'),word,a,true,b,'Adj','Redup=Partial'),score:51,uncertain:true});
  }
  return found;
}

function joined(vi:boolean,word:string,lex:Lexicon,depth=0):Candidate[]{
  if(depth>4||!lex.has(word))return [];
  const result:Candidate[]=[];
  function members(text:string){
    if(vi&&!text.includes(' '))return root(text,'Root');
    const best=joined(vi,text,lex,depth+1).sort((x,y)=>y.score-x.score)[0];
    // Keep atomic members when no independent structure is attested.
    return best?.tree??root(text,'Root');
  }
  function join(a:string,b:string,pos:string,kind:string,uncertain=false){
    if(!a||!b||a+(vi?' ':'')+b!==word)return;
    const left=vi?a+' ':a;
    const score=pos==='N'?44:pos==='V'?42:39;
    if(!vi&&nominalizers.includes(a)&&pos==='N'){
      const tree=attach(members(b),'prefix',a,word,undefined,{pos:'N'});
      result.push({tree,score,uncertain});
      return;
    }
    const first=members(a);
    if(vi)first.info.surface=left;
    const head=coordinated.has(word)?'both':kind==='sino'?'right':kind==='prefix'?'right':
      pos==='N'?'left':'unknown';
    const tree=compound(word,first,members(b),pos,head,uncertain);
    result.push({tree,score:score-(uncertain?17:0),uncertain:uncertain||head==='unknown'});
  }
  for(const [pos,kind,a,b] of lex.facts(word,'pair'))join(a,b,pos,kind);
  if(result.length||lex.facts(word,'loan').length||lex.facts(word,'repeat').length)return result;
  // Only a known dictionary word can enter the chart. Requiring independent
  // members rules out splitting a phrase just because it contains whitespace.
  if(vi){
    const units=word.split(' ');
    for(let i=1;i<units.length;i++){
      const a=units.slice(0,i).join(' '),b=units.slice(i).join(' ');
      if(a===b||!lex.has(a)||!lex.has(b))continue;
      if(units.length>2&&!lex.facts(a,'pair').length&&!lex.facts(b,'pair').length)continue;
      for(const pos of lex.tags(word))join(a,b,pos,'unknown',true);
    }
  }else{
    for(const head of [...nominalizers,...thaiHeads]){
      if(!word.startsWith(head))continue;
      const other=word.slice(head.length);
      if(lex.has(other)&&lex.has(word,'N'))join(head,other,'N','unknown',true);
    }
  }
  return result;
}
function thaiCopy(word:string,lex:Lexicon):Candidate[]{
  const marker=word.endsWith('ๆ');
  const base=marker?word.slice(0,-1).trimEnd():word.slice(0,word.length/2);
  if(!base||!lex.has(base)||!marker&&(base+base!==word||lex.has(word)))return [];
  const candidates=joined(false,base,lex);
  for(const pos of lex.tags(base)){
    if(!['N','Adj','V','Adv','Num'].includes(pos))continue;
    candidates.push({tree:root(base,pos),score:pos==='N'?29:pos==='Adj'?28:24});
  }
  return candidates.map(({tree,score})=>({
    tree:duplicate(tree,word,marker?'ๆ':base,false,base,tree.info.pos!,marker?'Redup=Marked':'Redup=Full'),
    score:score+12,uncertain:!marker,
  }));
}
export function compoundLanguage(language:'vi'|'th',data:WordPack){
  const vi=language==='vi';
  return dictionaryLanguage(data,{
    language,accepts:w=>alphabets[language].test(w),
    candidates(word,lex){
      if(word.length>54)return [];
      const results=[...(vi?vietnameseCopy(word,lex):thaiCopy(word,lex)),...joined(vi,word,lex)];
      if(!vi&&!lex.has(word))for(const head of ['ดอก','ต้น']){
        if(!word.startsWith(head))continue;
        const rest=word.slice(head.length);
        if(!lex.facts(rest,'classifier').some(([tag])=>tag===head))continue;
        const tree=compound(word,root(head,'Root'),root(rest,'Root'),'N','left',true);
        results.push({tree,score:23,uncertain:true});
      }
      return results;
    },
    extraInput(word,lex){
      if(word.length>54||!alphabets[language].test(word))return false;
      return vi?lex.has(word)||!!vietnameseCopy(word,lex).length:
        word.endsWith(' ๆ')&&lex.has(word.slice(0,-2));
    },
    segmentForms(tokens){return vi?[tokens.join(' ')]:[]},
  });
}
