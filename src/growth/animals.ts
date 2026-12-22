import type { Builtin } from './catalogue';
import { cat } from './cat';
import { nineTailedFox } from './nineTailedFox';
import { cerberus } from './cerberus';
import { canine } from './canines';
import { phoenix } from './phoenix';
import { bird } from './birds';
import { jackalope, woodland, wolf, hedgehog, panda, otter } from './woodland';
import { equine } from './equine';
import { griffin } from './griffin';
import { deer } from './meadow';
import { wyvern } from './wyvern';
import { easternDragon } from './loong';
import { drake } from './dragons';

export function animal(id:Builtin){
  switch(id){
    case 'cat':return cat();
    case 'kyubi':return nineTailedFox();
    case 'dog': case 'fox':return canine(id);
    case 'cerberus':return cerberus();
    case 'rabbit': case 'squirrel':return woodland(id);
    case 'jackalope':return jackalope();
    case 'wolf':return wolf();
    case 'hedgehog':return hedgehog();
    case 'otter':return otter();
    case 'panda':return panda();
    case 'owl': case 'penguin':return bird(id);
    case 'phoenix':return phoenix();
    case 'unicorn': case 'pegasus':return equine(id);
    case 'griffin':return griffin();
    case 'deer':return deer();
    case 'long':return easternDragon();
    case 'dragon':return drake();
    case 'wyvern':return wyvern();
    default:throw new Error('Unknown animal');
  }
}
