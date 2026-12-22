import data from '../../content/morphology-ru.json';
import { paradigmAnalyzer } from './morphology-paradigm-analyzer';

export const {analyze,recognizes}=paradigmAnalyzer('ru',data);
