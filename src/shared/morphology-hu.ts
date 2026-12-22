import data from '../../content/morphology-hu.json';
import { paradigmAnalyzer } from './morphology-paradigm-analyzer';

export const {analyze,recognizes}=paradigmAnalyzer('hu',data);
