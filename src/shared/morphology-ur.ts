import data from '../../content/morphology-ur.json';
import {hindustani} from './morphology-hindustani';

export const {analyze,recognizes}=hindustani('ur',data);
