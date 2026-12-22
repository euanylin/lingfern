import { alphabets, type WordLanguage } from '../../shared/morphology-routes';
import { localWords } from './words';

// Keep a separate dynamic boundary for each data pack.
export const dictionaries={
  tl:localWords(alphabets.tl,()=>import('../../shared/morphology-tl')),
  sw:localWords(alphabets.sw,()=>import('../../shared/morphology-sw')),
  zh:localWords(alphabets.zh,()=>import('../../shared/morphology-zh')),
  ja:localWords(alphabets.ja,()=>import('../../shared/morphology-ja')),
  ko:localWords(alphabets.ko,()=>import('../../shared/morphology-ko')),
  hi:localWords(alphabets.hi,()=>import('../../shared/morphology-hi')),
  ur:localWords(alphabets.ur,()=>import('../../shared/morphology-ur')),
  ta:localWords(alphabets.ta,()=>import('../../shared/morphology-ta')),
  fa:localWords(alphabets.fa,()=>import('../../shared/morphology-fa')),
  he:localWords(alphabets.he,()=>import('../../shared/morphology-he')),
  ar:localWords(alphabets.ar,()=>import('../../shared/morphology-ar')),
  vi:localWords(alphabets.vi,()=>import('../../shared/morphology-vi')),
  th:localWords(alphabets.th,()=>import('../../shared/morphology-th')),
} satisfies Record<WordLanguage,ReturnType<typeof localWords>>;
