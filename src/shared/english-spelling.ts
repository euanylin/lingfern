// Both dictionary lookups and morphology use these attested degree forms.
export const extraGradable = 'bitter calm choice clever gentle grand gross handsome humble keen likely new noble odd old pleasant polite profound proud pure quiet remote safe severe simple smart still subtle wise';

// Some compounds take the plural before the final component.
export const internalPlurals = new Map<string, string>([
  ['passerby','passersby'], ['lady-in-waiting','ladies-in-waiting'],
  ['gentleman-at-arms','gentlemen-at-arms'], ['man-at-arms','men-at-arms'], ['man-of-war','men-of-war'],
  ['cheval-de-frise','chevaux-de-frise'], ['arc-boutant','arcs-boutants'],
  ['loup-garou','loups-garous'], ['wagon-lit','wagons-lits'],
]);
for (const base of [
  'aide-de-camp','aide-memoire','auto-da-fe','bain-marie','brother-in-law','daughter-in-law',
  'commander-in-chief','father-in-law','fleur-de-lis','fleur-de-lys','going-over','grant-in-aid','hanger-on','heir-at-law',
  'jack-in-the-box','lying-in','master-at-arms','mother-in-law','passer-by','pied-a-terre','robe-de-chambre',
  'looker-on','relative-in-law','runner-up','sister-in-law','son-in-law','trou-de-loup','whipper-in',
]) internalPlurals.set(base,base.replace('-','s-'));

// A final ch pronounced /k/ does not call for an extra syllable.
const hardCh = /(?:amphibrach|cromlech|czech|dibrach|diptych|distich|eparch|epoch|ethnarch|eunuch|exarch|hierarch|loch|matriarch|monarch|oligarch|patriarch|pibroch|stomach|sumach|symposiarch|tech|triptych)$/;
const esAfterO = /^(?:(?:mis|out|over|re|un)?do|(?:for|fore|out|under)?go|embargo|torpedo|veto)$|(?:echo|hero|potato|tomato)$/;
const ves = /(?:^elf|life|wife|knife|wolf|thief|self|leaf|loaf|shelf|sheaf|calf|half|scarf|hoof)$/;

export function englishSForm(base: string, pos: 'N' | 'V' = 'N'): string {
  if (pos === 'N') {
    const compound = internalPlurals.get(base);
    if (compound) return compound;
    if (ves.test(base)) return base.replace(/fe?$/, 'ves');
  }
  if (/^(?:quiz|fez|whiz)$/.test(base)) return base + 'zes';
  if (/(?:[^aeiou]|qu)y$/.test(base) && !/^(?:why|standby|goodby)$|-by$/.test(base)) return base.slice(0,-1) + 'ies';
  if (/(?:[sxz]|sh)$/.test(base) || base.endsWith('ch') && !hardCh.test(base) || esAfterO.test(base)) return base + 'es';
  return base + 's';
}

export function acceptsEnglishSForm(base: string, word: string, pos: 'N' | 'V') {
  if (word === englishSForm(base,pos)) return true;
  if (pos !== 'N') return false;
  return /^(?:lowlife|behalf|hoof|scarf|headscarf|cloverleaf)$/.test(base) && word === base + 's'
    || /^(?:fez|jack-in-the-box|weirdo)$/.test(base) && word === base + 'es';
}

// Check inserted k only for the attested verb families. Arc also has arced.
export const needsK = (base: string) => /^(?:bivouac|frolic|mimic|panic|picnic|shellac|sic|traffic)$/.test(base);

// A stressed final syllable requires doubling even in American English.
const doubleFinal = new Set([
  'admit', 'annul', 'appal', 'begin', 'commit', 'compel', 'concur', 'confer', 'control', 'corral',
  'decontrol', 'defer', 'dispel', 'distil', 'embed', 'emit', 'enrol', 'enthral', 'equip', 'excel',
  'expel', 'extol', 'forget', 'fulfil', 'gel', 'impel', 'incur', 'infer', 'instal', 'instil', 'occur',
  'omit', 'patrol', 'permit', 'prefer', 'propel', 'rebel', 'recur', 'refer', 'regret', 'remit', 'repel',
  'submit', 'transfer', 'transmit',
]);

// Both indexes record doubled forms, including optional regional spellings.
// A missing entry alone says nothing about the stress of the final syllable.
const optionalDouble = /l$|^(?:bayonet|benefit|bias|brevet|bus|carburet|coif|combat|coquet|curvet|diagram|kidnap|nonplus|program|ricochet|worship)$/;
export function doublingRule(base: string, attested = false) {
  if (doubleFinal.has(base)) return 'required';
  if (!attested) return 'none';
  return optionalDouble.test(base) ? 'optional' : 'required';
}
