import data from '../../content/morphology-profiles.json';
import type { RomanceLanguage } from './morphology-romance-lexicon';

const languageCodes:RomanceLanguage[]=['it','es','pt'];
const grams=new Map(data.grams.split(' ').map(row=>[row.slice(0,3),[...row.slice(3)].map(n=>parseInt(n,36))]));

// Single words often lack enough context for the sentence language detector.
// Prefer evidence from the spelling, then confirm it with a lexical lookup.
export function dictionaryOrder(source:string,hint?:string,written=false) {
  const word=source.trim().normalize('NFC').toLowerCase();
  if(!written && !/^[\p{Script=Latin}\p{M}’-]{1,64}$/u.test(word))return [];
  const sample='^'+word.replace(/[+\s⟨⟩]/gu,'')+'$';
  const score=languageCodes.map(code=>code===hint?4:0);
  const missing=[0,0,0];
  for(let j=0;j+2<sample.length;j++) {
    const counts=grams.get(sample.slice(j,j+3));
    for(let i=0;i<3;i++){
      const value=counts?.[i]??0;
      score[i]+=value;
      if(!value)missing[i]++;
    }
  }
  if (/[ãõçâêô]/u.test(word))score[2]+=32;
  if (/[ñ¿¡]|[áéíóú].*mente$/u.test(word))score[1]+=32;
  if (/[àèìòù]/u.test(word))score[0]+=32;
  // New combinations of known bases and clitics can create unseen trigrams.
  const flexible=written || /(?:mente|ità|idad|idade|lo|la|le|los|las|me|se|te|si|ne|mi|ci|nos|os)$|-/.test(word);
  return languageCodes.map((code,i)=>({code,score:score[i],missing:missing[i]}))
    .filter(row=>row.missing===0 || flexible || row.code===hint || row.missing===1 && word.length>=5)
    .sort((a,b)=>b.score-a.score).map(row=>row.code);
}
