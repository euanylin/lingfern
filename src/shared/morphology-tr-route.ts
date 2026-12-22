// Cheap prefilter for the last-resort Turkish lookup. Do not import
// lexical data for unrelated scripts or an arbitrary unknown Latin word.
export const turkishText=/^[a-pr-vyzçğıİöşüâîû\p{M}]+(?:['’][a-pr-vyzçğıİöşüâîû\p{M}]+)?$/iu;
// ASCII realizations of lexical and inflectional endings. Rounded and
// unrounded high vowels remain possible after back and front vowels.
const suffix=/(?:l[ae]r|l[iu]k|l[iu]|s[iu]z|c[iuea]|ken|m[ae]k?|yor|[dt][iu]k|[cç][ae]k|[dt][ae]n?|[sn]?[iu][mnz]|[td][iu]|[ls][ae]|[iuae]r|[ys][iu]|y[ae]|leri|in[ei]|nd[ea]|[ae]n|[ae]k|[iu]p|s[iu]n[iu]z)$/i;
export function turkishHint(source:string,hint:string){
  const text=source.trim().normalize('NFC');
  return text.length<=64 && turkishText.test(text) && (hint==='tr' || /[çğıİöşü'’]/iu.test(text) ||
    text.length>=4 && suffix.test(text));
}
