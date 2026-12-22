import data from '../../content/morphology-pt.json';
import { romanceAnalyzer } from './morphology-romance';

export const {analyze,recognizes}=romanceAnalyzer('pt',data);
