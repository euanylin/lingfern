import { detectSample } from './tree-detector';
import { englishWords, languageSample } from './tree-language-sample';
export { analysisLanguages } from './tree-detector';
export { selectedLanguage } from './tree-diagram';
import type { TreeDiagram } from './tree-diagram';
import { fallbackPos } from './tree-lexicon';
import { diagramSample } from './tree-validation';

export function detectTreeLanguage(input:string) {
  const sample = languageSample(input);
  if (typeof sample === 'string') return sample;
  return detectSample(sample,!sample.nonLatin && englishWords(sample.words,fallbackPos));
}

export function resolveLanguage(choice:string, text:string) {
  const autoLanguage = choice === 'auto';
  return { autoLanguage, language:autoLanguage ? detectTreeLanguage(text) : choice };
}

export function diagramLanguage(tree:TreeDiagram, choice:string) {
  if (choice !== 'auto') return {language:choice,autoLanguage:false};
  return resolveLanguage(choice,diagramSample(tree));
}
