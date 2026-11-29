import { treeText, type TreeDiagram } from '../../src/shared/tree';

const benAskedMe = String.raw`[S Ben|NP [S\NP "asked|(S\NP)/NP" me|NP]]`;

export const interruptedQuestions = [
  ['“Where,” she asked him, “are you going?”', 'Where are you going?', String.raw`[S she|NP [S\NP "asked|(S\NP)/NP" him|NP]]`, 'Where|S[wq]/S[q]'],
  ['“What,” Ana asked him, “did you see?”', 'What did you see?', String.raw`[S Ana|NP [S\NP "asked|(S\NP)/NP" him|NP]]`, 'What|S[wq]/(S[q]/NP)'],
  ['“Which book,” the teacher asked us, “did you buy?”', 'Which book did you buy?', String.raw`[S [NP the|NP/N teacher|N] [S\NP "asked|(S\NP)/NP" us|NP]]`, 'Which|(S[wq]/(S[q]/NP))/N'],
  ['“Why did you,” Ben asked me, “leave?”', 'Why did you leave?', benAskedMe, 'Why|S[wq]/S[q]'],
  ['“Why did you,” Ben asked me, “leave so early?”', 'Why did you leave so early?', benAskedMe, 'Why|S[wq]/S[q]'],
  ['“Why did you,” Ben asked me, “arrive very late?”', 'Why did you arrive very late?', benAskedMe, 'Why|S[wq]/S[q]'],
  ['“Why did you,” Ben asked me, “speak too quickly?”', 'Why did you speak too quickly?', benAskedMe, 'Why|S[wq]/S[q]'],
  ['"Who," Maya asked quietly, "called you?"', 'Who called you?', String.raw`[S Maya|NP [S\NP asked|S\NP "quietly|(S\NP)\(S\NP)"]]`, String.raw`Who|S[wq]/(S[dcl]\NP)`],
  ['“Where”, she asked him, “are you going?!”', 'Where are you going?!', String.raw`[S she|NP [S\NP "asked|(S\NP)/NP" him|NP]]`, 'Where|S[wq]/S[q]'],
  ['“Where,” asked Mia, “do they live?”', 'Where do they live?', '[S asked|S/NP Mia|NP]', 'Where|S[wq]/S[q]'],
  ['“When,” she had asked him, “would he arrive?”', 'When would he arrive?', String.raw`[S she|NP [S\NP "had|(S\NP)/(S\NP)" [S\NP "asked|(S\NP)/NP" him|NP]]]`, 'When|S[wq]/S[q]'],
] as const;

export function interruptedQuestionParts(diagram: TreeDiagram) {
  const byId = new Map(diagram.nodes.map(node => [node.id, node]));
  const root = byId.get(diagram.root)!;
  const asides = diagram.nodes.filter(node => node.label === 'S[par]');
  const report = asides[0]?.children.find(id => byId.get(id)?.label === 'S');
  const words = (id: string, skipAside: boolean): string[] => {
    const node = byId.get(id)!;
    if (skipAside && node.label === 'S[par]') return [];
    return node.children.length ? node.children.flatMap(child => words(child, skipAside)) : [node.label.split('|')[0]];
  };
  return {
    category: root.label,
    question: words(root.id, true).slice(1, -1).join(' ').replace(/\s+([?!])/gu, '$1'),
    surface: words(root.id, false).join(''),
    reports: asides.length,
    report: report && treeText({ ...diagram, root: report }),
  };
}
