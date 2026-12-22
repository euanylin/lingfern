import data from '../../content/morphology-fi.json';
import { paradigmAnalyzer } from './morphology-paradigm-analyzer';

export const {analyze,recognizes}=paradigmAnalyzer('fi',data);
