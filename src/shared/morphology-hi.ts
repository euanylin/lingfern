import data from '../../content/morphology-hi.json';
import {hindustani} from './morphology-hindustani';

export const {analyze,recognizes}=hindustani('hi',data);
