import data from '../../content/morphology-it.json';
import { romanceAnalyzer } from './morphology-romance';

export const {analyze,recognizes}=romanceAnalyzer('it',data);
