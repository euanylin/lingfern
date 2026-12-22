import data from '../../content/morphology-de.json';
import { paradigmAnalyzer } from './morphology-paradigm-analyzer';

export const {analyze,recognizes}=paradigmAnalyzer('de',data);
