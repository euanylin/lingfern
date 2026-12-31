import { english } from './corpusText';
import { contextFocus, type ContextPart } from './corpusSegments';

type Scope = { text: string; parts: ContextPart[] };
type Interpretation = { interpretation: string; reason: string };
type Relation = Interpretation & { focus: string; errors: Interpretation[] };

const pairs = [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]];
export function pairedInterpretation(
  text: string, seed: number, scopes: { reading: Scope[]; listening: Scope[] }, relations: Relation[], prompt: string, invalidInput: string,
) {
  if (!Number.isSafeInteger(seed) || seed < 0 || seed > 0xffffffff || text.length > 12000) throw new Error(invalidInput);
  const scope = [...scopes.reading, ...scopes.listening].find(s => s.text === text);
  if (!scope || scope.parts.length !== 4) return;
  const frames = [];
  for (const part of scope.parts) {
    const focus = contextFocus(text, part);
    if (!focus) return;
    const matches = relations.filter(r => r.focus === focus);
    if (matches.length !== 1) return;
    const frame = matches[0];
    if (frame.errors.length !== 2 || new Set([frame.interpretation, ...frame.errors.map(e => e.interpretation)]).size !== 3) return;
    frames.push({ ...frame, evidence: { start: part.start, end: part.end }, context: part.contextEvidence });
  }
  if (new Set(frames.map(frame => frame.interpretation)).size !== 4) return;
  const [a, b] = pairs[Math.floor(seed / 4) % pairs.length];
  const left = frames[a], right = frames[b];
  const variant = Math.floor(seed / (pairs.length * 4));
  const errorA = 1 + variant % 2, errorB = 1 + Math.floor(variant / 2) % 2;
  const states = [[0, 0], [errorA, errorB], [errorA, 0], [0, errorB]];
  const rotation = seed % states.length;
  const ordered = states.slice(rotation).concat(states.slice(0, rotation));
  const leftOptions = [left, ...left.errors], rightOptions = [right, ...right.errors];
  const alternatives = ordered.map(([x, y]) => [leftOptions[x], rightOptions[y]]);

  const spans = [left.evidence, right.evidence, ...left.context, ...right.context];
  const evidence = spans.filter((span, index) => spans.findIndex(other => other.start === span.start && other.end === span.end) === index);
  return {
    prompt: `${prompt}\nA: ${left.focus}\nB: ${right.focus}`,
    options: alternatives.map(([x, y]) => `A: ${x.interpretation} B: ${y.interpretation}`),
    answer: (states.length - rotation) % states.length,
    evidence: { ...left.evidence },
    additionalEvidence: evidence.slice(1).map(span => ({ ...span })),
    explanations: alternatives.map(([x, y]) => english(`A: ${x.reason} B: ${y.reason}`)),
  };
}
