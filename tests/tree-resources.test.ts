import { expect, test } from 'vitest';
import { treeResourcesFor } from '../src/data/treeEngines';
import { treeForms } from '../src/shared/tree-diagram';

const groups = ['tree-parser', 'tree-dependency', 'tree-stanza', 'tree-constituency', 'tree-hol-ccg', 'dictionary', 'ipa', 'tree-unknown']
  .map((id, index) => ({ id, bytes: index + 1 }));

test.each(treeForms)('offers the preferred English parser for %s with its prerequisites', form => {
  const { resources, plan, preferred } = treeResourcesFor(form, groups);
  expect(resources.map(item => item.id).sort()).toEqual(groups.slice(0,6).map(item => item.id).sort());
  const { downloads } = plan(new Set(), new Set([preferred!]));
  expect(downloads.map(item => item.id)).toEqual(form === 'ccg' ? ['tree-hol-ccg']
    : ['tree-parser', form === 'dependency' ? 'tree-dependency' : 'tree-stanza']);
});

test('shares UDPipe, retains completed downloads on retry and repairs missing prerequisites', () => {
  const { plan } = treeResourcesFor('constituency', groups);
  const both = new Set(['tree-stanza','tree-dependency']);
  expect(plan(new Set(), both)).toEqual({
    downloads: [groups[0],groups[2],groups[1]], bytes: 6, required: new Set(['tree-parser']),
  });
  expect(plan(new Set(['tree-parser','tree-stanza']), both).downloads).toEqual([groups[1]]);
  expect(plan(both, both).downloads).toEqual([groups[0]]);
  expect(plan(new Set(), new Set(['tree-constituency'])).downloads).toEqual([groups[3]]);
  expect(plan(new Set(groups.map(item => item.id)), both).bytes).toBe(0);
});

test('an incomplete catalogue only offers usable engines and their actual sizes', () => {
  const { resources, preferred, plan } = treeResourcesFor('xbar', groups.slice(1));
  expect(preferred).toBe('tree-constituency');
  expect(resources).toEqual(groups.slice(3,6));
  expect(plan(new Set(), new Set(['tree-stanza','tree-constituency','dictionary'])).bytes).toBe(10);
});
