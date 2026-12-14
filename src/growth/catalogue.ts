// Stable keys are independent of translations and of the artwork's revision.
export const plants = [
  'boston-fern', 'maidenhair', 'nest', 'staghorn', 'harefoot', 'pine', 'maple', 'oak', 'bamboo',
  'sunflower', 'rose', 'lavender', 'tulip', 'cactus', 'echeveria', 'lotus', 'wisteria', 'ginkgo',
] as const;
export const wildlife = ['cat', 'dog', 'rabbit', 'fox', 'deer', 'panda', 'squirrel', 'owl', 'penguin', 'wolf', 'hedgehog', 'otter'] as const;
export const western = ['dragon', 'wyvern', 'unicorn', 'pegasus', 'griffin', 'phoenix', 'cerberus', 'jackalope'] as const;
export const eastern = ['long', 'kyubi'] as const;
export const fantasy = [...western, ...eastern] as const;
export const builtins = [...plants, ...wildlife, ...fantasy] as const;
export type Builtin = typeof builtins[number];
export const isBuiltin = (id: string): id is Builtin => builtins.some(key => id === key);
export const isPlant = (id: string) => plants.some(key => id === key);
export const defaultId = 'boston-fern' satisfies Builtin;
// Resolve the old selection at read time. Its original bytes still belong
// to immutable, hashed sync batches.
export const restoredId=(id:string)=>id==='fern'?defaultId:id;

export function sequence(id: Builtin) {
  switch (id) {
    case 'boston-fern': case 'maidenhair': case 'nest': case 'staghorn': case 'harefoot': return 'fronds';
    case 'pine': case 'maple': case 'oak': case 'bamboo': case 'ginkgo': return 'branch';
    case 'cactus': case 'echeveria': return 'rosette';
    case 'sunflower': case 'rose': case 'tulip': case 'lavender': case 'wisteria': case 'lotus': return 'bloom';
    case 'phoenix': case 'penguin': case 'owl': return 'plumage';
    case 'griffin': case 'dragon': case 'wyvern': case 'pegasus': return 'flight';
    case 'unicorn': case 'jackalope': case 'deer': case 'long': return 'horns';
    case 'kyubi': return 'tails';
    default: return 'coat';
  }
}
