// Shared by the offline compiler and explicit "+" input. A spelling rule
// supplies a possible realisation only. The lexicon must license the path.
export type MalindoLanguage = 'id' | 'ms';
export const languageBit = {id:1,ms:2};
export const malindoWord = (s:string) => s.length<=64 && /^[a-z]+(?:-[a-z]+)*$/.test(s);
export const affixName = (mark:string) => mark==='Act' ? 'meN-' : mark==='Pass' ? 'di-' : mark==='Sup' ? 'ter-' : mark;

function prefixes(base:string, prefix:string):[string,string][] {
  if(prefix==='meN' || prefix==='peN') {
    const p=prefix.slice(0,2);
    const forms:[string,string][]=[];
    const add=(letters:string, body=base)=>forms.push([p+letters,body]);
    if(/^[lmnrwy]/.test(base))add('');
    if(/^[bfpv]/.test(base))add('m');
    if(/^[cdjstz]/.test(base))add('n');
    if(/^(?:[aeiouhgkq]|kh|sy)/.test(base))add('ng');
    // A small set of attested nouns retain peng- before a liquid.
    if(prefix==='peN' && /^[lr]/.test(base))add('ng');
    // Native /p t k s/ can be replaced by a homorganic nasal. Loan
    // clusters may retain the whole base. Match the attested spelling.
    if(/^[ptks][aeiou]/.test(base)){
      const nasal=base[0]==='p'?'m':base[0]==='t'?'n':base[0]==='k'?'ng':'ny';
      const [first,second]=base.split('-');
      const body=first.slice(1);
      add(nasal,second===first?body+'-'+nasal+body:base.slice(1));
    }
    if(/^[^aeiou]*[aeiou][^aeiou]*$/.test(base))add('nge');
    return forms;
  }
  if(/^(?:ber|per|ter)$/.test(prefix)){
    const forms:[string,string][]=[[prefix,base]];
    if(/^r|^[^aeiou]er/.test(base))forms.unshift([prefix.slice(0,-1),base]);
    if(base.startsWith('ajar') && prefix!=='ter')forms.unshift([prefix.slice(0,-1)+'l',base]);
    return forms;
  }
  if(prefix==='pe' && base==='ajar')return [['pel',base]];
  return [[prefix,base]];
}

export function realizations(base:string, mark:string) {
  const build=(left:string,body:string,right:string)=>({word:left+body+right,left,body,right});
  if(mark==='R' || mark==='Rpl')return [build('',base,'-'+base)];
  if(mark==='Rpart')return [build(base[0]+'e',base,'')];
  if(/^(?:Echo|Pair):[a-z]+$/.test(mark))return [build('',base,'-'+mark.slice(5))];
  if(/^(?:Echo|Pair)L:[a-z]+$/.test(mark))return [build(mark.slice(6)+'-',base,'')];
  if(mark==='tidak' || mark==='tak')return [build(mark,base,'')];
  const tag=affixName(mark);
  if(!/^(?:(?:meN|peN|ber|ter|per|pe|se|ke|di|pra|pasca)-|-an|-kan|-i|(?:ke|peN|per|ber|pe)--an|(?:per|ber)--kan|per--i|se--nya)$/.test(tag))return [];
  const [left,right]=tag.replace('--','-').split('-');
  return prefixes(base,left).map(([prefix,stem])=>build(prefix,stem,right));
}
