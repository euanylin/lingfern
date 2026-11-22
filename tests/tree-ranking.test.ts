import { expect, it } from 'vitest';
import { drawTree } from '../src/shared/tree';
import { selectChartTree, type ChartCandidate } from '../src/shared/tree-ranking';

function attachments(sentence: string) {
  const tree = drawTree(sentence, 'dependency');
  return tree.nodes.map(node => [node.label, tree.nodes.find(parent => parent.children.includes(node.id))?.label ?? null, node.role ?? 'root']);
}

it.each([
  ['If the dogs bark they wake us.', [['they', 'wake', 'nsubj'], ['bark', 'wake', 'advcl']]],
  ['She crossed the hall, carrying a box.', [['carrying', 'crossed', 'advcl'], [',', 'carrying', 'punct'], ['box', 'carrying', 'obj']]],
  ['He studied maps that show rivers.', [['that', 'show', 'nsubj'], ['show', 'maps', 'acl:relcl'], ['rivers', 'show', 'obj']]],
  ['We prefer to study music.', [['study', 'prefer', 'xcomp'], ['music', 'study', 'obj']]],
  ['She wrote down the address and ran home.', [['down', 'wrote', 'compound:prt'], ['address', 'wrote', 'obj'], ['home', 'ran', 'advmod']]],
  ['She walked down the street.', [['down', 'street', 'case'], ['street', 'walked', 'obl']]],
  ['The museum collects objects from China and Japan.', [['Japan', 'China', 'conj']]],
  ['Police arrested and questioned the student.', [['Police', 'arrested', 'nsubj'], ['questioned', 'arrested', 'conj'], ['student', 'arrested', 'obj']]],
  ['She told me who took it.', [['me', 'told', 'iobj'], ['took', 'told', 'ccomp']]],
  ['She likes the fact that he called.', [['called', 'fact', 'acl'], ['that', 'called', 'mark']]],
  ['They will leave if it rains.', [['rains', 'leave', 'advcl']]],
  ['I want to be invited.', [['I', 'want', 'nsubj'], ['be', 'invited', 'aux:pass']]],
  ['This book is being read aloud.', [['book', 'read', 'nsubj:pass'], ['is', 'read', 'aux'], ['being', 'read', 'aux:pass']]],
  ['They might be imprisoned or executed.', [['They', 'imprisoned', 'nsubj:pass'], ['be', 'imprisoned', 'aux:pass']]],
  ['They discussed the possibility of moving.', [['moving', 'possibility', 'acl']]],
  ['His work depends on equipment that meets those standards.', [['meets', 'equipment', 'acl:relcl']]],
  ['If the dogs bark, we will leave.', [[',', 'bark', 'punct']]],
  ['If the dogs bark, then we will leave.', [[',', 'leave', 'punct']]],
  ['He stopped, because she called.', [[',', 'called', 'punct']]],
  ['The survey tested if the filter worked.', [['worked', 'tested', 'ccomp']]],
  ['We read the letter when she returned.', [['returned', 'read', 'advcl']]],
  ['The last two are considered her best work.', [['work', 'considered', 'xcomp']]],
  ['She was sure he would stay.', [['stay', 'sure', 'ccomp']]],
  ['Great service and awesome prices.', [['prices', 'service', 'conj']]],
  ['The lights dimmed, the speakers crackled, and the room fell quiet.', [
    ['dimmed', null, 'root'], ['crackled', 'dimmed', 'conj'], ['fell', 'dimmed', 'conj'], ['and', 'fell', 'cc'],
  ]],
  ['While the lights dimmed, the speakers crackled and the room fell quiet.', [
    ['dimmed', 'crackled', 'advcl'], ['crackled', null, 'root'], ['fell', 'crackled', 'conj'],
  ]],
  ['The girl thought that the boat was sinking, but her brother knew it was safe.', [
    ['thought', null, 'root'], ['sinking', 'thought', 'ccomp'], ['knew', 'thought', 'conj'],
  ]],
  ['The proposal to repair the bridge was accepted, but the council refused to pay.', [
    ['accepted', null, 'root'], ['repair', 'proposal', 'acl'], ['refused', 'accepted', 'conj'],
  ]],
  ['Reading and writing are essential.', [['essential', null, 'root'], ['Reading', 'essential', 'csubj']]],
  ['While the cat slept, the dog waited, barked and ran.', [
    ['slept', 'waited', 'advcl'], ['waited', null, 'root'], ['barked', 'waited', 'conj'], ['ran', 'waited', 'conj'],
  ]],
  ['Maya stopped, waited, and waved to the children.', [
    ['stopped', null, 'root'], ['waited', 'stopped', 'conj'], ['waved', 'stopped', 'conj'], [',', 'waved', 'punct'],
  ]],
  ['I mean, we have a choice.', [['have', null, 'root'], ['mean', 'have', 'parataxis']]],
  ['I mean every word.', [['mean', null, 'root']]],
  ['He is coming, he is coming, she sang out.', [['sang', null, 'root']]],
  ['We asked if they left.', [['left', 'asked', 'ccomp']]],
] as const)('ranks the attachments of %s', (text, expected) => {
  expect(attachments(text)).toEqual(expect.arrayContaining([...expected]));
});

it('keeps the first complete derivation on a tie and only retries when needed', () => {
  const leaf = (label: string) => ({ label, children: [] });
  const baseline: ChartCandidate = { cost: 1, node: { label: 'ADVP', children: [leaf('RB'), leaf('CC')] } };
  const clean: ChartCandidate = { cost: 4, node: leaf('S') };
  expect(selectChartTree(prefers => prefers ? clean : baseline)).toBe(baseline);
  expect(selectChartTree(prefers => prefers ? { ...clean, cost: 3 } : baseline)?.node).toBe(clean.node);
  expect(selectChartTree(prefers => prefers ? clean : undefined)).toBe(clean);
  let calls = 0;
  expect(selectChartTree(() => { calls++; return clean; })).toBe(clean);
  expect(calls).toBe(1);
});

it('keeps the first occurrence as the root when both clauses repeat a predicate', () => {
  const tree = drawTree('We want to leave, we want to see the harbour.', 'dependency');
  const verbs = tree.nodes.filter(node => node.label === 'want').sort((a, b) => (a.order ?? -1) - (b.order ?? -1));
  expect(verbs).toHaveLength(2);
  expect(verbs[0].order).toBeLessThan(verbs[1].order!);
  expect(tree.root).toBe(verbs[0].id);
});
