import { graphemePrefix } from './graphemes';
import { maxRankedReadings, type TreeDiagram } from './tree-diagram';

type Candidate = { title?: string; source?: string; diagram: TreeDiagram };

// Extend a saved group only if all its readings still exist, including the active edit.
export function addedWordReadings<T extends Candidate>(saved: Candidate[], incoming: T[]) {
  if (saved.length < maxRankedReadings || saved.length >= incoming.length) return;
  const original = incoming[0].diagram.analysis?.original;
  const additions = new Map(incoming.map(item=>[item.diagram.analysis?.reading,item]));
  if (additions.size !== incoming.length || additions.has(undefined)) return;
  for (const {diagram:{analysis}} of saved) {
    if (!analysis?.reading || analysis.original !== original || !additions.delete(analysis.reading)) return;
  }
  return [...additions.values()];
}

type Span = { text: string; words: number; label: string; parent: string };

type Contrast = { modifier: string; first: string; second: string } | { word: string };

// Keep the full, language-neutral keys for saved works and switching forms.
// Summarise a single known contrast only, in either selection order.
export function readingContrast(current?: string, alternate?: string): Contrast | undefined {
  if (!current || !alternate || current === alternate) return;
  const [part,left,...rest] = current.split(' · '), [other,right,...more] = alternate.split(' · ');
  if (!left || !right || part !== other || rest.length || more.length) return;
  const roles = new Set([left,right]);
  if (roles.has('PRP$ + NN') && roles.has('PRP + VB') || roles.has('NP') && roles.has('NP + VB')) {
    return {word:part.split(' ').at(-1)!};
  }
  if ([' and ',' or '].some(cc => left.startsWith(right + cc) || right.startsWith(left + cc))) {
    return {modifier:part,first:left,second:right};
  }
  const pattern = /^(PP|SBAR)←[NV]P \(([^()·\n]{1,30})\)$/u;
  const a = left.match(pattern), b = right.match(pattern);
  if (!a || !b || a[1] !== b[1] || a[2] === b[2]) return;
  const modifier = part.length > 18 ? part.split(' ')[0] + ' …' : part;
  return { modifier, first: a[2], second: b[2] };
}

// Compare attachments across readings of the same source. Ignore saved titles.
export function candidateChoices(items: Candidate[]): { label: string; detail?: string }[] {
  const labels = items.map(item=>graphemePrefix(item.title || item.diagram.analysis?.original || item.source || item.diagram.nodes[0].label, 80));
  const contrast = items.length === 2 ? readingContrast(items[0].diagram.analysis?.reading,items[1].diagram.analysis?.reading) : undefined;
  let comparisons: ReturnType<typeof spans>[] | undefined;
  const notes = items.map((item, index) => {
    const detail = candidateDetail(item, contrast);
    if (detail !== undefined || items.length < 2) return detail;
    comparisons ??= items.map(other => spans(other.diagram));
    return attachment(item.diagram, comparisons, index);
  });
  const keys = notes.map(note=>note ?? '');
  const counts = new Map<string, number>();
  for (const key of keys) counts.set(key, (counts.get(key) ?? 0) + 1);
  const seen = new Map<string, number>();
  return labels.map((label, index) => {
    if ((counts.get(keys[index]) ?? 0) < 2) return { label, detail: notes[index] };
    const number = (seen.get(keys[index]) ?? 0) + 1;
    seen.set(keys[index], number);
    return { label, detail: notes[index] ? `${notes[index]} · ${number}` : String(number) };
  });
}

function candidateDetail({diagram}: Candidate, contrast?: Contrast) {
  const { reading, mode } = diagram.analysis ?? {};
  const note = reading?.replace(/\s+/g, ' ').trim();
  if (!note || note===diagram.analysis?.original.replace(/\s+/g,' ').trim()) return;
  if (mode === 'morphology') {
    if (note.startsWith('(')) {
      const [structure,,,features] = note.split(' · ');
      return features ? structure + ' · ' + features : structure;
    }
    if (note.length > 80) return;
    const root = diagram.nodes.find(node=>node.id === diagram.root);
    if (root?.morph?.operation === 'derivation' && root.children.length === 2) {
      const parts = root.children.map(id=>diagram.nodes.find(node=>node.id === id)?.label);
      return parts.join(' + ') + ' · ' + note;
    }
    return note;
  }
  if (/ · (?:PP|SBAR)←/u.test(note)) {
    // Keep the distinguishing head visible even in the collapsed phone picker.
    const detail = contrast && 'modifier' in contrast ? contrast.modifier + note.slice(note.indexOf(' · ')) : note;
    if (diagram.form === 'xbar') return detail.replaceAll('SBAR←','CP←').replace(/([PC]P)←([NV])P /gu,"$1←$2' ");
    if (diagram.form === 'dependency') return detail.replaceAll('PP←NP','nmod←').replaceAll('PP←VP','obl←')
      .replaceAll('SBAR←VP','advcl←').replaceAll('SBAR←NP','acl:relcl←');
    return detail;
  }
  return note.length <= 60 ? note : undefined;
}

function spans(diagram: TreeDiagram) {
  const byId = new Map(diagram.nodes.map(node => [node.id, node]));
  const parent = new Map<string, string>();
  for (const node of diagram.nodes) for (const id of node.children) parent.set(id, node.id);
  const pending = new Map(diagram.nodes.map(node => [node.id, node.children.length]));
  const yieldText = new Map<string, string>();
  const queue = diagram.nodes.filter(node => !node.children.length).map(node => node.id);
  for (let index = 0; index < queue.length; index++) {
    const id = queue[index];
    const node = byId.get(id);
    if (!node) continue;
    yieldText.set(id, (node.children.length ? node.children.map(child => yieldText.get(child) ?? '') : [node.label]).filter(Boolean).join(' '));
    const up = parent.get(id);
    if (!up) continue;
    const left = (pending.get(up) ?? 1) - 1;
    pending.set(up, left);
    if (left === 0) queue.push(up);
  }
  const byText = new Map<string, Span[]>();
  for (const node of diagram.nodes) {
    if (node.id === diagram.root || !node.children.length) continue;
    const host = byId.get(parent.get(node.id) ?? '');
    const text = yieldText.get(node.id)?.replace(/\s+/g, ' ').trim();
    if (!host || !text) continue;
    const matches = byText.get(text) ?? [];
    matches.push({ text, words: text.split(' ').length, label: node.label, parent: host.label });
    byText.set(text, matches);
  }
  return byText;
}

function attachment(diagram: TreeDiagram, comparisons: Map<string, Span[]>[], index: number) {
  const others = comparisons.filter((_, i) => i !== index);
  const ranked = [...comparisons[index].values()].flat().map(span => {
    const matches = others.flatMap(list => list.get(span.text) ?? []);
    const rank = matches.some(other => other.label === span.label && other.parent !== span.parent) ? 0
      : matches.some(other => other.label !== span.label || other.parent !== span.parent) ? 1
      : matches.length ? 3 : 2;
    return { span, rank };
  }).filter(item => item.rank < 3);
  ranked.sort((a, b) => a.rank - b.rank || Number(a.span.text.length > 40) - Number(b.span.text.length > 40)
    || a.span.words - b.span.words || a.span.text.length - b.span.text.length || a.span.text.localeCompare(b.span.text));
  const pick = ranked[0]?.span;
  if (!pick) return;
  const text = pick.text.length > 32 ? graphemePrefix(pick.text, 31) + '…' : pick.text;
  const clip = (value: string) => value.length > 16 ? graphemePrefix(value, 15) + '…' : value;
  const relation = `${clip(pick.label)}←${clip(pick.parent)}`;
  return pick.text===diagram.analysis?.original.trim() ? relation : `${text} · ${relation}`;
}
