import type { Builtin } from './catalogue';
import { cat } from './cat';
import { nineTailedFox } from './nineTailedFox';
import { canine } from './canines';
import { bird, phoenix } from './birds';
import { jackalope, woodland, wolf, hedgehog, panda, otter } from './woodland';
import { meadow } from './meadow';
import { wyvern } from './wyvern';
import { easternDragon, drake } from './dragons';

export function animal(id:Builtin){
  switch(id){
    case 'cat':return cat();
    case 'kyubi':return nineTailedFox();
    case 'dog': case 'fox': case 'cerberus':return canine(id);
    case 'rabbit': case 'squirrel':return woodland(id);
    case 'jackalope':return jackalope();
    case 'wolf':return wolf();
    case 'hedgehog':return hedgehog();
    case 'otter':return otter();
    case 'panda':return panda();
    case 'owl': case 'penguin':return bird(id);
    case 'phoenix':return phoenix();
    case 'deer': case 'unicorn': case 'pegasus': case 'griffin':return meadow(id);
    case 'long':return easternDragon();
    case 'dragon':return drake();
    case 'wyvern':return wyvern();
    default:throw new Error('Unknown animal');
  }
}
