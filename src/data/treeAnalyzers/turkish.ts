import { turkishText } from '../../shared/morphology-tr-route';
import { localWords } from './words';

export const turkish=localWords(turkishText,()=>import('../../shared/morphology-tr'));
