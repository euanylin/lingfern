import data from '../../content/morphology-vi.json';
import {compoundLanguage} from './morphology-compounds';

export const {analyze,recognizes}=compoundLanguage('vi',data);
