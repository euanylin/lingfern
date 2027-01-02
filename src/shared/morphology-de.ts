import data from '../../content/morphology-de.json';
import { paradigmAnalyzer } from './morphology-paradigm-analyzer';
import type { WordOptions } from './morphology-engine';

export const {analyze,recognizes}=paradigmAnalyzer('de',data);

export const picker={recognizes,analyze:(word:string,options:WordOptions)=>analyze(word,options,true)};
