import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { drawTree, sentenceFileName, treeFileName, treeForms, treeText } from '../src/shared/tree';
import { isTraceLabel } from '../src/shared/tree-movement';
import { resolvePos, type PosLookup, type WordNetPos } from '../src/shared/wordnet-pos';
import { quotedQuestionNode, reportedQuestionCases } from './fixtures/tree-reported-questions';
import { interruptedQuestionParts, interruptedQuestions } from './fixtures/tree-interrupted-questions';

const buckets = new Map([...'abcdefghijklmnopqrstuvwxyz0'].map(letter => [letter, JSON.parse(readFileSync(`public/dictionary/oewn-2025/pos-${letter}.json`, 'utf8')) as Record<string, number>]));
const forms = JSON.parse(readFileSync('public/dictionary/oewn-2025/forms.json', 'utf8')) as Record<string, string[]>;
const parts: WordNetPos[] = ['noun', 'verb', 'adjective', 'adverb'];
const lookup: PosLookup = word => {
  const counts = resolvePos(word, buckets, forms);
  const readings = parts.filter(part => counts[part] > 0).map(part => [part, counts[part]] as const);
  return readings.length ? readings : undefined;
};
it.each([['offline', undefined], ['dictionary', lookup]] as const)('keeps interrupted WH quotations and reporting arguments together (%s)', (_, pos) => {
  for (const [source, question, report] of interruptedQuestions) {
    const diagram = drawTree(source, 'ccg', pos);
    expect(diagram.nodes.map(node => node.label), source).not.toContain('?');
    expect(interruptedQuestionParts(diagram), source).toEqual({
      category: 'S[wq]', question, report, reports: 1, surface: source.replace(/\s/gu, ''),
    });
  }
});

it.each([['offline', undefined], ['dictionary', lookup]] as const)('makes degree words modify the adverb phrase in both directions (%s)', (_, pos) => {
  const following = String.raw`(S\NP)\(S\NP)`;
  const preceding = String.raw`(S\NP)/(S\NP)`;
  for (const [source, degree, adverb, modifier] of [
    ['Why did you leave so early?', 'so', 'early', following],
    ['Why did you arrive very late?', 'very', 'late', following],
    ['She spoke too quickly.', 'too', 'quickly', following],
    ['She very quickly left.', 'very', 'quickly', preceding],
  ] as const) {
    const diagram = drawTree(source, 'ccg', pos);
    expect(diagram.nodes[0].label, source).toBe('S');
    expect(diagram.nodes.map(node => node.label), source).not.toContain('?');
    expect(treeText(diagram), source).toContain(`["${modifier}" "${degree}|(${modifier})/(${modifier})" "${adverb}|${modifier}"]`);
  }
  const nested = drawTree('Why did you arrive almost too late?', 'ccg', pos);
  expect(nested.nodes.map(node => node.label)).not.toContain('?');
  expect(treeText(nested)).toContain(`["${following}" "almost|(${following})/(${following})" ["${following}" "too|(${following})/(${following})" "late|${following}"]]`);
  expect(treeText(drawTree('She left, so I stayed.', 'ccg', pos))).toContain(String.raw`so|(X\X)/X`);
});

const sentences = [
  'why did she leave', 'Why did she leave?', 'how did he solve the problem',
  'how quickly did she leave', 'how fast did he run', 'I asked why she left',
  'I know how he solved the problem', 'I asked how quickly she left',
  'the reason why she left is clear', 'why has she left',
  'why do you think John left', 'how long has she been waiting',
];

it.each([['offline', undefined], ['dictionary', lookup]] as const)('derives adjunct wh clauses without inventing object valency (%s)', (_, pos) => {
  for (const sentence of sentences) {
    const ccg = drawTree(sentence, 'ccg', pos);
    expect(ccg.nodes[0].label, sentence).toBe('S');
    expect(ccg.nodes.some(node => node.label === '?'), sentence).toBe(false);
    expect(ccg.nodes.some(node => isTraceLabel(node.label)), sentence).toBe(false);
    const phrase = drawTree(sentence, 'constituency', pos);
    const gap = phrase.nodes.find(node => isTraceLabel(node.label))!;
    expect(gap, sentence).toBeDefined();
    expect(phrase.nodes.find(node => node.children.includes(gap.id))?.label, sentence).toBe('ADVP');
    for (const form of treeForms) expect(treeFileName(drawTree(sentence, form, pos)), `${sentence} ${form}`).toBe(sentenceFileName(sentence));
  }
});

it('uses a sentence operator for reason/manner and a degree functor for modified adjuncts', () => {
  expect(treeText(drawTree('why did she leave', 'ccg'))).toContain('why|S/S');
  expect(treeText(drawTree('why did she leave', 'ccg'))).toContain('leave|S\\NP');
  expect(treeText(drawTree('how did he solve the problem', 'ccg'))).toContain('solve|(S\\NP)/NP');
  expect(treeText(drawTree('the reason why she left is clear', 'ccg'))).toContain('why|(NP\\NP)/S');
  expect(treeText(drawTree('how fast did he run', 'ccg'))).toContain('how|(S/S)/(S\\NP)');
  expect(treeText(drawTree('how quickly did she leave', 'ccg'))).toContain('how|(S/S)/((S\\NP)\\(S\\NP))');
});

it.each([['offline', undefined], ['dictionary', lookup]] as const)('derives comma-delimited adverbials in predicate position (%s)', (_, pos) => {
  const forward = String.raw`(S\NP)/(S\NP)`;
  const backward = String.raw`(S\NP)\(S\NP)`;
  for (const [sentence, lexical] of [
    ['The bird that followed cranes, however, flew away', 'however|' + forward],
    ['The bird that followed cranes, nevertheless, flew away.', 'nevertheless|' + forward],
    ['The bird that followed cranes, in my view, flew away.', 'in|(' + forward + ')/NP'],
    ['The cat, in fact, slept.', 'in fact|' + forward],
    ['The bird, of course, flew away.', 'of|(' + forward + ')/NP'],
    ['The cat, of course, did not sleep.', 'of|(' + forward + ')/NP'],
    ['The bird, quite surprisingly, flew away.', 'quite|(' + forward + ')/(' + forward + ')'],
    ['She left, however, before dinner.', 'however|' + backward],
    ['She saw, however, a bird.', 'however|' + backward],
    ['However, the bird flew away.', 'However|S/S'],
    ['The bird flew away, however.', String.raw`however|S\S`],
    ['The birds flew away, nevertheless.', String.raw`nevertheless|S\S`],
  ]) {
    const diagram = drawTree(sentence, 'ccg', pos);
    expect(diagram.nodes[0].label, sentence).toBe('S');
    expect(diagram.nodes.map(node => node.label), sentence).not.toContain('?');
    const leaves = diagram.nodes.filter(node => node.children.length === 0).map(node => node.label);
    expect(leaves, sentence).toContain(lexical);
    expect(leaves.flatMap(label => label.split('|')[0].split(/\s+/u)), sentence).toEqual(sentence.match(/\p{L}+|[.,]/gu));
    if (sentence.includes('followed cranes')) {
      expect(leaves).toContain(String.raw`followed|(S\NP)/NP`);
      expect(leaves).toContain('cranes|NP');
      expect(leaves).toContain(String.raw`flew|S\NP`);
    }
  }
  expect(treeText(drawTree('She saw, however, a bird.', 'ccg', pos))).toContain(String.raw`["(S\NP)/NP" "saw|(S\NP)/NP"`);
});

it.each([['offline', undefined], ['dictionary', lookup]] as const)('derives comma-delimited reduced as-clauses (%s)', (_, pos) => {
  const forward = String.raw`as|((S\NP)/(S\NP))/(S\NP)`;
  const backward = String.raw`as|((S\NP)\(S\NP))/(S\NP)`;
  for (const [sentence, participle, operator] of [
    ['The bird that followed cranes, as expected, flew away', 'expected', forward],
    ['The bird that followed cranes, as predicted, flew away.', 'predicted', forward],
    ['The bird that followed cranes, as predicted by the researchers, flew away.', 'predicted', forward],
    ['The bird that followed cranes, as predicted by the researchers from the university, flew away.', 'predicted', forward],
    ['The bird, as previously predicted, flew away.', 'predicted', forward],
    ['She, as anticipated, came home.', 'anticipated', forward],
    ['The bird, as shown, flew away.', 'shown', forward],
    ['She saw, as expected, a bird.', 'expected', backward],
    ['The cat slept, as expected, through the storm.', 'expected', backward],
  ]) {
    const phrase = treeText(drawTree(sentence, 'constituency', pos));
    expect(phrase, sentence).toContain('[PRN [, ,] [SBAR [IN as] [VP');
    expect(phrase, sentence).toContain('[VBN ' + participle + ']');
    const diagram = drawTree(sentence, 'ccg', pos);
    expect(diagram.nodes[0].label, sentence).toBe('S');
    expect(diagram.nodes.map(node => node.label), sentence).not.toContain('?');
    const leaves = diagram.nodes.filter(node => node.children.length === 0).map(node => node.label);
    expect(leaves, sentence).toContain(operator);
    expect(leaves, sentence).toContain(participle + String.raw`|S\NP`);
    expect(leaves.map(label => label.split('|')[0]), sentence).toEqual(sentence.match(/\p{L}+|[.,]/gu));
    if (sentence.includes('followed cranes')) {
      expect(phrase, sentence).toContain('[VBD followed] [NP [NNS cranes]]');
      expect(leaves, sentence).toContain(String.raw`followed|(S\NP)/NP`);
      expect(leaves, sentence).toContain(String.raw`flew|S\NP`);
    }
  }
  expect(treeText(drawTree('The cat, as we expected, slept.', 'constituency', pos))).toContain('[IN as] [S [NP [PRP we]] [VP [VBD expected]]]');
  expect(treeText(drawTree('The bird, as tired as the others, flew away.', 'ccg', pos))).not.toContain(forward);
});

it.each([['offline', undefined], ['dictionary', lookup]] as const)('combines finite and adjectival as-asides with the predicate (%s)', (_, pos) => {
  for (const [sentence, operator, body] of [
    ['The cat, as we expected, slept.', String.raw`as|((S\NP)/(S\NP))/S`, String.raw`[S we|NP expected|S\NP]`],
    ['The bird, as usual, flew away.', String.raw`as|((S\NP)/(S\NP))/(S\NP)`, String.raw`usual|S\NP`],
  ]) {
    const diagram = drawTree(sentence, 'ccg', pos);
    expect(diagram.nodes[0].label, sentence).toBe('S');
    expect(diagram.nodes.map(node => node.label), sentence).not.toContain('?');
    expect(treeText(diagram)).toContain(operator);
    expect(treeText(diagram)).toContain(body);
    expect(diagram.nodes.filter(node => !node.children.length).map(node => node.label.split('|')[0]))
      .toEqual(sentence.match(/\p{L}+|[.,]/gu));
  }
});

it.each([['offline', undefined], ['dictionary', lookup]] as const)('derives quoted clauses and their reporting frames (%s)', (_, pos) => {
  for (const [sentence, terminals] of [
    ['“We agree,” the mayor had been quoted as saying.',
      [String.raw`quoted|((S\S)\NP)/PP`, String.raw`as|PP/(S\NP)`, String.raw`saying|S\NP`]],
    ['“We agree,” was he quoted as saying?', [String.raw`was|((S\S)/(S\NP))/NP`, String.raw`quoted|(S\NP)/PP`]],
    ['“We can help,” she quoted the nurse.', [String.raw`quoted|((S\S)\NP)/NP`]],
    ['“We’ve requested other nations to help us populate the zoo with different species of animals, including a pig,” Saqib said.',
      [String.raw`said|(S\S)\NP`, String.raw`requested|((S\NP)/(S\NP))/NP`, String.raw`including|(NP\NP)/NP`, 'nations|N', 'species|N']],
    ['“We’ve requested other nations to help us populate the zoo …,” Saqib said.',
      [String.raw`said|(S\S)\NP`, String.raw`...|X\X`]],
    ['“They collected different kinds of flowers, including roses,” Maria explained quietly.',
      [String.raw`explained|(S\S)\NP`, String.raw`including|(NP\NP)/NP`, 'kinds|N']],
    ['“Some animals escaped, including a pig,” she said.',
      [String.raw`escaped|S\NP`, String.raw`including|(S\S)/NP`, String.raw`said|(S\S)\NP`]],
    ['Mia replied, “We’ve asked the volunteers to help us plant young trees in the park.”',
      [String.raw`replied|(S\NP)/S`, String.raw`asked|((S\NP)/(S\NP))/NP`, 'trees|N']],
    ['"He has offered to help the new students learn English," said Ana.',
      [String.raw`said|(S\S)/NP`, 'Ana|NP']],
    ['“Can you help us build a new library?” she asked.',
      [String.raw`asked|(S\S)\NP`, String.raw`?|X\X`]],
  ] as const) {
    const diagram = drawTree(sentence, 'ccg', pos);
    expect(diagram.nodes[0].label, sentence).toBe('S');
    expect(diagram.nodes.map(node => node.label), sentence).not.toContain('?');
    const leaves = diagram.nodes.filter(node => !node.children.length).map(node => node.label);
    for (const terminal of terminals) expect(leaves, sentence).toContain(terminal);
    expect(leaves.map(label => label.split('|')[0]), sentence)
      .toEqual(sentence.normalize('NFKC').match(/\p{L}+|’ve|\.{3,}|[“”".,?]/gu));
  }
  expect(treeText(drawTree('She said the lights went out.', 'ccg', pos))).toContain(String.raw`said|(S\NP)/S`);
  expect(drawTree('(S (S (`` “) (NP (PRP I)) (VP (VBD left)) (\'\' ”)) (NP (PRP he)) (VP (VBD slept)))', 'ccg', pos).nodes[0].label).toBe('?');
});

it.each([['offline', undefined], ['dictionary', lookup]] as const)('derives commands, addressees and auxiliaries in direct reports (%s)', (_, pos) => {
  const reportWithObject = String.raw`told|((S\S)\NP)/NP`;
  const reportingAuxiliary = String.raw`had|((S\S)\NP)/((S\S)\NP)`;
  for (const [sentence, terminals] of [
    ['“Leave now,” she said.', [String.raw`Leave|S\NP`, String.raw`said|(S\(S\NP))\NP`]],
    ['“I will go tomorrow,” Ana told us.', [reportWithObject, 'Ana|NP', 'us|NP']],
    ['“I will go tomorrow,” Ana had said.', [reportingAuxiliary, String.raw`said|(S\S)\NP`]],
    ['“Do not open that box,” the teacher warned us.',
      [String.raw`Do|(S\NP)/(S\NP)`, String.raw`open|(S\NP)/NP`, String.raw`warned|((S\(S\NP))\NP)/NP`]],
    ['“Turn off the lights,” she said.', [String.raw`Turn|((S\NP)/NP)/PR`, 'off|PR']],
    ['“Have a seat,” Ana replied.', [String.raw`Have|(S\NP)/NP`, String.raw`replied|(S\(S\NP))\NP`]],
    ['“I will go tomorrow,” she had already said.', [reportingAuxiliary, String.raw`already|((S\S)\NP)/((S\S)\NP)`]],
    ['“You should leave,” Bob will have told them.',
      [String.raw`will|((S\S)\NP)/((S\S)\NP)`, String.raw`have|((S\S)\NP)/((S\S)\NP)`, reportWithObject]],
    ['“We’ll start after lunch,” he said to me.', [String.raw`said|((S\S)\NP)/PP`, 'to|PP/NP', 'me|NP']],
    ['Ana told us, “Leave now.”', [String.raw`told|((S\NP)/(S\NP))/NP`, String.raw`Leave|S\NP`]],
    ['“Could you leave now?” she had asked us.', [reportingAuxiliary, String.raw`asked|((S\S)\NP)/NP`]],
    ['“Don’t move!” she shouted.', [String.raw`move|S\NP`, String.raw`shouted|(S\(S\NP))\NP`]],
    ['“Take the first train at nine,” Alex said.', [String.raw`Take|(S\NP)/NP`, 'nine|NP']],
  ] as const) {
    const diagram = drawTree(sentence, 'ccg', pos);
    expect(diagram.nodes[0].label, sentence).toBe('S');
    expect(diagram.nodes.map(node => node.label), sentence).not.toContain('?');
    const leaves = diagram.nodes.filter(node => !node.children.length).map(node => node.label);
    for (const terminal of terminals) expect(leaves, sentence).toContain(terminal);
    const input = sentence.replace(/(\p{L}+)(n’t|’ll)\b/gu, '$1 $2');
    expect(leaves.map(label => label.split('|')[0]), sentence).toEqual(input.match(/n’t|’ll|\p{L}+|[“”.,?!]/gu));
  }
  expect(drawTree('“Leave now.”', 'ccg', pos).nodes[0].label).toBe(String.raw`S\NP`);
  expect(treeText(drawTree('“The workers leave now,” she said.', 'ccg', pos))).toContain(String.raw`said|(S\S)\NP`);
  expect(treeText(drawTree('I told Ana to leave now.', 'ccg', pos))).toContain(String.raw`told|((S\NP)/(S\NP))/NP`);
});

it.each([['offline', undefined], ['dictionary', lookup]] as const)('separates quoted WH questions from reporting inversion (%s)', (_, pos) => {
  for (const { source, rule, repair, quote } of reportedQuestionCases) {
    const diagram = drawTree(source, 'ccg', pos);
    expect(diagram.nodes[0].label, source).toBe('S');
    expect(diagram.nodes.map(node => node.label), source).not.toContain('?');
    const leaves = diagram.nodes.filter(node => !node.children.length).map(node => node.label);
    for (const terminal of rule) expect(leaves, source).toContain(terminal);
    const input = source.replace(/(\p{L}+)(n’t|’s)\b/gu, '$1 $2');
    expect(leaves.map(label => label.split('|')[0]), source).toEqual(input.match(/n’t|’s|\p{L}+|[?!]+|[“”.,]/gu));
    if (quote) expect(quotedQuestionNode(diagram, quote.text)?.label, source).toBe('S');
    if (repair) {
      expect(leaves, source).toContain(repair.subject + '|NP');
      const dependency = drawTree(source, 'dependency', pos);
      const subject = dependency.nodes.find(node => node.label === repair.subject && node.role === 'nsubj');
      expect(subject, source).toBeDefined();
      const predicate = dependency.nodes.find(node => node.children.includes(subject!.id));
      expect(predicate?.label, source).toBe(repair.predicate);
      if (repair.object) {
        expect(leaves, source).toContain(repair.object + '|NP');
        const object = dependency.nodes.find(node => node.label === repair.object && node.role === 'obj');
        expect(object, source).toBeDefined();
        expect(predicate?.children, source).toContain(object!.id);
      }
    }
  }
  expect(treeText(drawTree('Had he said?', 'ccg', pos))).toContain('Had|S/S');
  expect(treeText(drawTree('“I have finished the work,” had he said?', 'constituency', pos)))
    .toContain('[SQ [VBD had] [NP [PRP he]] [VP [VBN said]]] [. ?]');
});

it('keeps the degree modifier inside the fronted phrase and attaches its content head to the predicate', () => {
  for (const sentence of ['how quickly did she leave', 'I asked how quickly she left']) {
    const phrase = drawTree(sentence);
    const wh = phrase.nodes.find(node => node.label === 'WHADVP')!;
    expect(wh.children.map(id => phrase.nodes.find(node => node.id === id)?.label)).toEqual(['WRB', 'ADVP']);
    const dependency = drawTree(sentence, 'dependency');
    const how = dependency.nodes.find(node => node.label === 'how')!;
    const quickly = dependency.nodes.find(node => node.label === 'quickly')!;
    expect(how.role).toBe('advmod');
    expect(quickly.children).toContain(how.id);
    const predicate = dependency.nodes.find(node => node.label === (sentence.startsWith('I') ? 'left' : 'leave'))!;
    expect(predicate.children).toContain(quickly.id);
  }
});

it('retains failure propagation when a sentence argument is missing', () => {
  for (const input of ['(SBARQ (WHADVP (WRB why₁)) (S (NP (PRP she)) (NP (NNS cats)) (ADVP t₁)))', '(S (DT the) (VBZ sleeps) (NN cat))']) {
    expect(drawTree(input, 'ccg').nodes[0].label).toBe('?');
  }
});


it('keeps a perfect auxiliary governing a participle across the inverted subject', () => {
  for (const [sentence, word] of [
    ['why has she left', 'left'], ['why has the teacher left', 'left'],
    ['why has she not left', 'left'], ['why has she had breakfast', 'had'],
  ]) {
    const phrase = drawTree(sentence, 'constituency', lookup);
    expect(treeText(phrase), sentence).toContain(`[VBN ${word}]`);
    const ccg = drawTree(sentence, 'ccg', lookup);
    expect(ccg.nodes[0].label, sentence).toBe('S');
    expect(ccg.nodes.some(node => node.label === '?'), sentence).toBe(false);
  }
  expect(treeText(drawTree('I had him read the letter', 'constituency', lookup))).toContain('[VBD had]');
  expect(treeText(drawTree('she left', 'constituency', lookup))).toContain('[VBD left]');
});
