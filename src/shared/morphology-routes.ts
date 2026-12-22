// Shape and context probes used only by morphology. No dictionary imports:
// syntax and the input hint must not initialize a word index.
export const alphabets={
  th:/^[ก-ฮเ-ไ][ก-ฺเ-ไ็-๎]*(?: ?ๆ)?$/u,
  vi:/^(?=[\p{Script=Latin}\p{M} ]+$)\p{L}[\p{L}\p{M}]*(?: \p{L}[\p{L}\p{M}]*){0,4}$/u,
  ar:/^[ء-غف-يٱ][ء-غف-يٱ\u064b-\u0652\u0670]*$/u,
  he:/^[א-ת][א-ת\u05b0-\u05bd\u05bf\u05c1\u05c2\u05c7]*$/u,
  fa:/^(?=[\p{L}\p{M}\u200c]+$)[\p{Script=Arabic}][\p{Script=Arabic}\u064b-\u0652\u0670]*(?:\u200c[\p{Script=Arabic}][\p{Script=Arabic}\u064b-\u0652\u0670]*)*$/u,
  ta:/^(?=\p{L})\p{Script=Tamil}+$/u,
  hi:/^(?=\p{L})[\p{Script=Devanagari}\u0901-\u0903\u093a-\u094f\u0951-\u0957]+$/u,
  ur:/^[\u0621-\u063a\u0641-\u064a\u0671-\u06d3][\u0621-\u063a\u0641-\u0652\u0670-\u06d3]*$/u,
  zh:/^\p{Script=Han}+$/u,
  ja:/^[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}々ー]+$/u,
  ko:/^[가-힣]+$/u,
  tl:/^[a-zñáéíóúàèìòùâêîôûāēīōū\p{M}]+(?:-[a-zñáéíóúàèìòùâêîôûāēīōū\p{M}]+)*$/iu,
  sw:/^[a-z]+(?:['’][a-z]+)?$/iu,
};
export type WordLanguage=keyof typeof alphabets;

export function nearbyLanguage(source:string,context?:string):WordLanguage|undefined {
  if(!context)return;
  const text=context.normalize('NFC').toLowerCase(),word=source.normalize('NFC').trim().toLowerCase();
  if(!word || !text.includes(word))return;
  const words:string[]=text.match(/[\p{L}\p{M}]+(?:[-'’\u200c][\p{L}\p{M}]+)*/gu)??[];
  if(words.length<2 || !words.includes(word))return;
  if(alphabets.fa.test(word)||alphabets.ur.test(word)){
    const rest=words.filter(w=>w!==word).join(' ');
    if(/[ٹڈڑںھےہ]/u.test(rest)||/(?:^|\s)(?:میں|یہ|کے|کی|کا|سے|ہے|ہیں|نے|کو|تھا)(?:\s|$)/u.test(rest))return 'ur';
    if(/(?:^|\s)(?:ال\S+|في|هذا|هذه|على|هو|هي|قد|لقد|كان|إلى|منذ)(?:\s|$)|[أإة]/u.test(rest))return 'ar';
    if(/(?:^|\s)(?:من|شما|را|این|است|های|یک|در|برای|آنها|دوست|هستم)(?:\s|$)|می\u200c/u.test(rest))return 'fa';
    return;
  }
  if(alphabets.vi.test(word)&&words.some(w=>w!==word&&/^(?:tôi|một|người|đang|có|không|những|của|đây|này|với|rất|chúng|là)$/.test(w)))return 'vi';
  if(!alphabets.tl.test(word)&&!alphabets.sw.test(word))return;
  if(words.some(w=>w!==word && /^(?:ako|siya|sila|ang|isang|mga|tayo|ikaw|salamat|kahapon)$/.test(w)))return 'tl';
  if(words.some(w=>w!==word && /^(?:mimi|yeye|yetu|wewe|sisi|wao|kiswahili|habari|kila|jana|asante)$/.test(w)))return 'sw';
}

const verbSlots=/^(?:(?:ni|u|a|tu|m|wa|ki|vi|li|zi|ya|i)(?:na|li|ta|me|nge|ki|ka)|(?:si|hu|ha|hatu|ham|hawa)(?:ku|ja|ta))[a-z]{2,}$/;
const filipino=/^(?:[a-z]?(?:um|in)|m(?:a|ag|ang)|nag|pag|ipa|ka|(?:[a-z]?[aeiou]){2})|(?:han|hin|an|in)$/;
// Called only after the established Latin dictionaries have had a chance.
export function latinOrder(source:string,hint:string,written=false):WordLanguage[] {
  const text=(written?source.replace(/[+\s⟨⟩-]/gu,''):source.trim()).normalize('NFC').toLowerCase();
  if(!text || text.length>64)return [];
  const sw=alphabets.sw.test(text)&&(written||hint==='sw'||verbSlots.test(text)||/^(?:[mh]|wa|vi|ki|ch|vy|ku|si|tu|na)|ni$/u.test(text));
  const tl=alphabets.tl.test(text)&&(written||hint==='tl'||
    filipino.test(text.normalize('NFD').replace(/[\u0300\u0301\u0302\u0304]/gu,'')));
  const order:WordLanguage[]=tl&&sw?(verbSlots.test(text)||hint==='sw'?['sw','tl']:['tl','sw']):
    tl?['tl']:sw?['sw']:[];
  if(alphabets.vi.test(text)&&(written||hint==='vi'||/[ăđơưạ-ỹ]/u.test(text)))order.push('vi');
  return order;
}
export function nativeOrder(source:string,hint:string,context?:string):WordLanguage[] {
  const word=source.normalize('NFC').trim();
  if(alphabets.th.test(word))return ['th'];
  if(word.includes(' ')&&alphabets.vi.test(word))return ['vi'];
  if(alphabets.he.test(word))return ['he'];
  if(alphabets.ta.test(word))return ['ta'];
  if(alphabets.hi.test(word))return ['hi'];
  if(alphabets.fa.test(word)||alphabets.ur.test(word)){
    if(word.includes('\u200c'))return ['fa'];
    if(/[ٹڈڑںھےہ]/.test(word))return ['ur'];
    if(/^(?:ن?می)|(?:ها|هایم|هایشان|هایی|ید|یم|ند)$/u.test(word))return ['fa','ur',...alphabets.ar.test(word)?['ar' as const]:[]];
    if(!alphabets.ar.test(word))return hint==='ur'?['ur','fa']:['fa','ur'];
    if(/^(?:[وف]?[بك]?ال|[وف]?لل)|[أةإى\u064b-\u0652]/u.test(word))return ['ar','fa','ur'];
    return hint==='ur'?['ur','fa','ar']:hint==='fa'?['fa','ar','ur']:['ar','fa','ur'];
  }
  if(alphabets.ko.test(word))return ['ko'];
  if(alphabets.zh.test(word)){
    const sentence=context?.normalize('NFC');
    const japanese=sentence?.includes(word)&&/[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(sentence);
    return japanese||hint==='ja'?['ja','zh']:['zh','ja'];
  }
  if(alphabets.ja.test(word))return ['ja'];
  return [];
}
