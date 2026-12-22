import data from '../../content/morphology-es.json';
import { romanceAnalyzer } from './morphology-romance';

export const {analyze,recognizes}=romanceAnalyzer('es',data);
