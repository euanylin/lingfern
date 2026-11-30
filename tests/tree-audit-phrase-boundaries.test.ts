import { expect, it } from 'vitest';
import { drawTree, treeText } from '../src/shared/tree';

function dependency(sentence: string) {
  const tree = drawTree(sentence, 'dependency');
  const words = new Map(tree.nodes.map(node => [node.label, node]));
  return {
    root: tree.nodes.find(node => node.id === tree.root)?.label,
    arc(word: string, head: string, role: string) {
      expect(words.get(word)?.role, sentence + ' · ' + word).toBe(role);
      expect(words.get(head)?.children, sentence + ' · ' + head).toContain(words.get(word)?.id);
    },
  };
}

it('separates directional adverbs from predicative adjectives after motion verbs', () => {
  dependency('Let me know if acceptable and I will go ahead and execute.').arc('ahead', 'go', 'advmod');
  dependency('We will go ahead.').arc('ahead', 'go', 'advmod');
  dependency('We go dark early.').arc('dark', 'go', 'xcomp');
  dependency('They went home.').arc('home', 'went', 'advmod');
  dependency('We stayed downstairs.').arc('downstairs', 'stayed', 'advmod');
});

it('keeps the activity and its adverbs with the duration construction', () => {
  const regression = dependency('Like many people I know, I’ve spent recent months staying up late, reading polls in terror.');
  regression.arc('months', 'spent', 'obj');
  regression.arc('staying', 'spent', 'advcl');
  regression.arc('up', 'staying', 'compound:prt');
  regression.arc('late', 'staying', 'advmod');
  regression.arc('reading', 'spent', 'advcl');
  dependency('We spent two hours reading reports.').arc('reading', 'spent', 'advcl');
  dependency('She got up early and left before breakfast.').arc('early', 'got', 'advmod');
  dependency('They watched the late news.').arc('late', 'news', 'amod');
});

it('keeps the temporal preposition with its overt time object', () => {
  const regression = dependency('Historian David Crouch suggests that Stephen abandoned from the challenge around this time to focus on other issues.');
  regression.arc('around', 'time', 'case');
  regression.arc('time', 'abandoned', 'obl');
  const independent = dependency('He returned around this time and started work.');
  independent.arc('around', 'time', 'case');
  independent.arc('time', 'returned', 'obl');
  dependency('He returned this time.').arc('time', 'returned', 'obl:unmarked');
});

it('keeps a numerical multiplier inside its comparative quantity phrase', () => {
  const sentence = "And by 2007, at the height of its popularity (and, perhaps, Knightley's) it was a top 50 name, with three times more babies named Keira than Kiera.";
  const graph = dependency(sentence);
  expect(graph.root).toBe('name');
  graph.arc('with', 'babies', 'case');
  graph.arc('three', 'times', 'nummod');
  graph.arc('times', 'more', 'obl:unmarked');
  graph.arc('more', 'babies', 'amod');
  graph.arc('named', 'babies', 'acl');
  const independent = dependency('The visitors had four times fewer bags this summer.');
  independent.arc('times', 'fewer', 'obl:unmarked');
  independent.arc('bags', 'had', 'obj');
});

it('distinguishes selected nouns from absolute predicates after with', () => {
  const selected = dependency('Our estimates coincide with the percentage of apartments entering the market.');
  selected.arc('with', 'percentage', 'case');
  selected.arc('percentage', 'coincide', 'obl');
  selected.arc('entering', 'apartments', 'acl');
  const relative = dependency('They were driven into conflict with the board, which had previously supported them.');
  relative.arc('with', 'board', 'case');
  relative.arc('board', 'conflict', 'nmod');
  relative.arc('supported', 'board', 'acl:relcl');
  const absolute = dependency('I agreed with the windows open.');
  absolute.arc('with', 'open', 'mark');
  absolute.arc('windows', 'open', 'nsubj');
  absolute.arc('open', 'agreed', 'advcl');
  expect(treeText(drawTree('She agreed with the proposal.', 'constituency'))).toContain('[PP [IN with] [NP [DT the] [NN proposal]]]');
});

it('keeps a functional nominal and its infinitive inside the larger clause', () => {
  const sentence = 'Many scientists say that technology to remove carbon from the air will now be needed to meet the Paris targets.';
  const graph = dependency(sentence);
  graph.arc('that', 'needed', 'mark');
  graph.arc('technology', 'needed', 'nsubj:pass');
  graph.arc('needed', 'say', 'ccomp');
  graph.arc('remove', 'technology', 'acl');
  graph.arc('carbon', 'remove', 'obj');
  const independent = dependency('The new device to measure pressure arrived.');
  independent.arc('device', 'arrived', 'nsubj');
  independent.arc('measure', 'device', 'acl');
  independent.arc('pressure', 'measure', 'obj');
  const preposition = dependency('Attach the device to power.');
  preposition.arc('to', 'power', 'case');
  preposition.arc('power', 'Attach', 'obl');
});

it('allows a direct object after a short time adjunct and keeps its reduced relative', () => {
  const sentence = 'Microsoft announced on Wednesday a new workplace chat tool poised to take on industry darling Slack.';
  const graph = dependency(sentence);
  graph.arc('Wednesday', 'announced', 'obl');
  graph.arc('tool', 'announced', 'obj');
  graph.arc('poised', 'tool', 'acl');
  graph.arc('take', 'poised', 'xcomp');
  graph.arc('Slack', 'take', 'obj');
  const independent = dependency('They purchased on Tuesday a set of documents.');
  independent.arc('Tuesday', 'purchased', 'obl');
  independent.arc('set', 'purchased', 'obj');
  const complement = dependency('They announced on Tuesday that the policy had changed.');
  complement.arc('changed', 'announced', 'ccomp');
  complement.arc('policy', 'changed', 'nsubj');
  const active = dependency('She poised the pen above the paper.');
  expect(active.root).toBe('poised');
  active.arc('pen', 'poised', 'obj');
});

it('keeps nonfinite temporal complements distinct from nominal complements', () => {
  const fronted = dependency('Prior to opening the doors, we waited.');
  fronted.arc('opening', 'waited', 'advcl');
  fronted.arc('Prior', 'opening', 'mark');
  fronted.arc('doors', 'opening', 'obj');
  dependency('Before washing the dishes, we ate.').arc('washing', 'ate', 'advcl');
  dependency('We washed the dishes prior to departure.').arc('departure', 'washed', 'obl');
  for (const word of ['noon', 'midnight', 'bedtime']) {
    const graph = dependency('We left before ' + word + '.');
    graph.arc('before', word, 'case');
    graph.arc(word, 'left', 'obl');
  }
});

it('attaches a relative time to its nominal and preserves an available object slot', () => {
  const sent = dependency('We sent the package the day after the storm.');
  sent.arc('package', 'sent', 'obj');
  sent.arc('day', 'sent', 'obl:unmarked');
  sent.arc('storm', 'day', 'nmod');
  const nominal = dependency('I remember the morning before the storm.');
  nominal.arc('morning', 'remember', 'obj');
  nominal.arc('storm', 'morning', 'nmod');
  const given = dependency('We gave Jordan the day after the ceremony.');
  given.arc('Jordan', 'gave', 'iobj');
  given.arc('day', 'gave', 'obj');
  const historical = dependency('As such, we will distribute net shares calculating the proper withholding at fair market value the day prior to notifying the transfer agent.');
  historical.arc('As', 'such', 'case');
  historical.arc('such', 'distribute', 'obl');
  historical.arc('shares', 'distribute', 'obj');
  historical.arc('calculating', 'distribute', 'advcl');
  historical.arc('notifying', 'day', 'acl');
  dependency('She saw him calculating the cost.').arc('calculating', 'saw', 'xcomp');
});

it('separates a bounded appositive, a time adjunct and a selected content clause', () => {
  const source = 'Xinhua reports that a wide range of Iraqi political forces on Tuesday condemned Sharon\'s murder of Sheikh Ahmed Yassin, a religious leader of Hamas, the day before.';
  const graph = dependency(source);
  graph.arc('condemned', 'reports', 'ccomp');
  graph.arc('that', 'condemned', 'mark');
  graph.arc('range', 'condemned', 'nsubj');
  graph.arc('day', 'condemned', 'obl:unmarked');
  graph.arc('Hamas', 'leader', 'nmod');
  const recipient = dependency('He told us that a group of scientists had left.');
  recipient.arc('us', 'told', 'iobj');
  recipient.arc('left', 'told', 'ccomp');
  dependency('She remembers the day before.').arc('day', 'remembers', 'obj');
  dependency('We rested for a while.').arc('while', 'rested', 'obl');
  const clause = dependency('The dog slept in the room while Kim and Jo were out.');
  clause.arc('room', 'slept', 'obl');
  clause.arc('Kim', 'out', 'nsubj');
});
