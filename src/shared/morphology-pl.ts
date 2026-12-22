import data from '../../content/morphology-pl.json';
import { paradigmAnalyzer } from './morphology-paradigm-analyzer';

export const {analyze,recognizes}=paradigmAnalyzer('pl',data);
