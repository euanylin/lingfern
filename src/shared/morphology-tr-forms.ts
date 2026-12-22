// Turkish case folding is language-specific. In particular I and İ are
// different letters. Keep the spelling in the input diagram separately.
export const lower = (text:string) => text.normalize('NFC').toLocaleLowerCase('tr');
export const alphabet = /^[abcçdefgğhıijklmnoöprsştuüvyzâîû]{1,64}$/u;
export const vowel = /[aeıioöuüâîû]$/;
export const syllabic = /[aeıioöuüâîû]/;
export const multiple = /[aeıioöuüâîû].*[aeıioöuüâîû]/;
export const categories = ['N','Adj','V','Adv','Pron','Prop'] as const;
export type Pos = typeof categories[number];
export const markers = ['front','soft','drop','double','noS','compound','time','la','aor','rfl','rcp',
  'CausIr','CausIt','CausAr','CausArt','CausAt','CausDir','CausIrreg'] as const;
export type Marker = typeof markers[number];
export type Lexeme = {word:string; pos:Pos; flags:readonly Marker[]; source:number};

export function harmony(word:string,front=false){
  let i=word.length-1;
  while(i>0 && !syllabic.test(word[i]))i--;
  const last=word[i];
  const rounded=/[oöuüû]/.test(last);
  const light=front || /[eiöüî]/.test(last);
  return {A:light?'e':'a', I:rounded?(light?'ü':'u'):(light?'i':'ı')};
}

// Capital A, I, C, D and G stand for alternating segments. An intervening
// vowel can reset rounding (e.g. -lArI), so harmonize from left to right.
export function realize(word:string,pattern:string,front=false){
  let {A,I}=harmony(word,front);
  let last=word.at(-1)!, suffix='';
  for(const letter of pattern){
    const hard=/[fstkçşhp]/.test(last);
    last=letter==='A'?A:letter==='I'?I:letter==='D'?(hard?'t':'d'):letter==='C'?(hard?'ç':'c'):letter==='G'?(hard?'k':'g'):letter;
    suffix+=last;
    if(syllabic.test(last))({A,I}=harmony(last));
  }
  return suffix;
}

const voiced:Record<string,string>={p:'b',ç:'c',t:'d',k:'ğ',g:'ğ'};
export function beforeVowel(word:string,flags:readonly Marker[]){
  let last=word.at(-1)!;
  if(flags.includes('soft'))last=word.endsWith('nk')?'g':voiced[last]??last;
  if(flags.includes('double'))last+=last;
  return word.slice(0,flags.includes('drop')?-2:-1)+last;
}

export function progressive(word:string,flags:readonly Marker[]){
  if(word==='ye' || word==='de')return [word[0]+'i','yor'];
  if(vowel.test(word)){
    const short=word.slice(0,-1);
    const high=/[ıiuü]$/.test(word)?word.at(-1)!:harmony(syllabic.test(short)?short:word).I;
    return [short,high+'yor'];
  }
  return [flags.includes('drop')?word:beforeVowel(word,flags),realize(word,'Iyor')];
}
