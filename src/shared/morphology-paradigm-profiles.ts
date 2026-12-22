import data from '../../content/morphology-paradigm-profiles.json';
import type { ParadigmLanguage } from './morphology-paradigms';

const latin=['de','pl','hu','fi'] as const;
const alphabet=[/^[a-zäöüß]+$/, /^[a-ząćęłńóśźż]+$/, /^[a-záéíóöőúüű]+$/, /^[a-zåäöšž]+$/];
const grams=new Map(data.grams.split(' ').map(row=>[row.slice(0,3),row.slice(3)]));

// A character profile only orders the dictionaries. Neither the script
// nor a high score can supply a tree or override an older lexical hit.
export function paradigmOrder(source:string,hint?:string,written=false):ParadigmLanguage[] {
  const word=(written?source.replace(/[+\s⟨⟩-]/gu,''):source.trim()).normalize('NFC').toLowerCase();
  if(!word || word.length>64)return [];
  if(/^[а-яё]+$/u.test(word))return ['ru'];
  const sample='^'+word+'$';
  const candidates=latin.map((code,index)=>{
    let score=code===hint?5:0,missing=0;
    if(!alphabet[index].test(word))return {code,score,match:false};
    for(let i=0;i+2<sample.length;i++){
      const chars=grams.get(sample.slice(i,i+3));
      const weight=chars?parseInt(chars[index],36):0;
      if(!weight)missing++;
      score+=weight;
    }
    if(code==='de' && /^\p{Lu}/u.test(source))score+=16;
    const flexible=code==='de' && word.length>=6 || code==='hu' && /(?:b[ae]n|b[óő]l|n[ae]k|[ae]l)$/.test(word) ||
      code==='fi' && /(?:ni|si|mme|nne|kin|[kht][aäoö]n?)$/.test(word);
    return {code,score:score-missing*8,match:written || code===hint || missing===0 || missing<=1 && word.length>=5 ||
      flexible && missing<=Math.max(3,word.length/3)};
  });
  return candidates.filter(c=>c.match).sort((a,b)=>b.score-a.score).map(c=>c.code);
}
