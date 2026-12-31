import { expect, it } from 'vitest';
import { treeSkillTask } from '../src/app/structure/skills';
import { artworkIntent, assistantReply } from '../src/growth/assistant';
import { template } from '../src/growth/instructions';
import { applySuggestions, treePlan } from '../src/shared/tree-agent';
import { drawBrackets } from '../src/shared/tree-notation';
import { suggestionsRequested, writingReadOnly } from '../src/shared/writingAi';

it.each([
  '只给我一些修改建议。', '请仅提供改进建议。', '只給我排版意見。', '請只需要提供一些修改建議。',
  'Only suggest a change.', 'Please only suggest edits to the label.', 'Just suggest improvements.',
])('keeps suggested changes pending for %s', async text => {
  expect(writingReadOnly(text)).toBe(false);
  expect(suggestionsRequested(text)).toBe(true);
  for (const mode of ['syntax','morphology'] as const) {
    expect(treeSkillTask(mode, [], text)).toBe('review');
    expect(treeSkillTask(mode, ['fix-'+mode], text)).toBe('review');
    expect(treeSkillTask(mode, ['explain-'+mode], text)).toBe('ask');
  }
  const limits = artworkIntent(text, template);
  expect(limits).toEqual({readOnly:true});
  expect(artworkIntent(text, undefined)).toEqual(limits);
  expect(artworkIntent('Green', template, text)).toEqual(limits);
  const rename = JSON.stringify({edits:[{path:['name'],value:'Unrequested'}]});
  await expect(assistantReply(rename, template, limits, false)).rejects.toThrow('scope');
});

it('requires confirmation of a tree suggestion and preserves its original scope', () => {
  const tree = drawBrackets('[S [NP Birds] [VP sing]]', false);
  const node = tree.nodes.find(item => item.label === 'NP')!.id;
  const edits = [{op:'set',id:node,label:'NP-SBJ'}];
  const task = treeSkillTask('syntax', [], 'Only suggest changes.');
  for (const command of [{intent:'edit',edits},{intent:'accept'},{intent:'undo'}]) {
    expect(() => treePlan(JSON.stringify(command), task, tree, node)).toThrow('TREE_SCOPE');
  }
  const items = [{node,severity:'suspect',reason:'Mark the subject.',edits}];
  const plan = treePlan(JSON.stringify({intent:'review',items}), task, tree, node);
  if (plan.kind !== 'discussion') throw Error('Expected a review');
  expect(tree.nodes.find(item => item.id === node)?.label).toBe('NP');
  expect(applySuggestions(tree, plan.items, node).nodes.find(item => item.id === node)?.label).toBe('NP-SBJ');
});

it('keeps negated, quoted and explicit edit requests available', () => {
  for (const text of ['不要只给我修改建议，请直接改。', '把标题改为“只提供修改建议”。', '只改配色。', '采用第二种。',
    'Don’t just suggest changes. Apply them.', 'Replace the title with “Only suggest changes”.',
    'Apply only the second suggestion.', 'Create two versions.']) {
    expect(treeSkillTask('syntax', [], text), text).toBe('auto');
    expect(artworkIntent(text, template).readOnly, text).not.toBe(true);
  }
  expect(suggestionsRequested('不要只给我修改建议，请直接改。')).toBe(false);
  expect(suggestionsRequested('Don’t just suggest changes. Apply them.')).toBe(false);
  expect(artworkIntent('只改配色。', template)).toEqual({scope:'$colors'});
});
