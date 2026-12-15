import type { TreeDiagram } from './tree-diagram';

type Candidate = { title?: string; source?: string; diagram: TreeDiagram };
type Span = { text: string; words: number; label: string; parent: string };

// Use the same two lines for local readings and reviewed alternatives.
// If there is no short description, compare the actual attachment sites.
export function candidateChoices(items: Candidate[]): { label: string; detail?: string }[] {
  const labels = items.map(item=>(item.title || item.diagram.analysis?.original || item.source || item.diagram.nodes[0].label).slice(0,80));
  const notes = items.map((item, index) => candidateDetail(item) ?? (labels.some((label, other) => other !== index && label === labels[index])
    ? attachment(item.diagram, items.filter((_, other) => other !== index && labels[other] === labels[index]).map(other => other.diagram))
    : undefined));
  const keys = labels.map((label, index) => `${label}\0${notes[index] ?? ''}`);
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

function candidateDetail({diagram}: Candidate) {
  const { reading, mode } = diagram.analysis ?? {};
  const note = reading?.replace(/\s+/g, ' ').trim();
  if (!note || /[\n。！？]/.test(note)) return;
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
  if (note.includes(' · PP←')) {
    if (diagram.form === 'xbar') return note.replace(/PP←([NV])P /g,"PP←$1' ");
    if (diagram.form === 'dependency') return note.replaceAll('PP←NP','nmod←').replaceAll('PP←VP','obl←');
    return note;
  }
  return note.length <= 60 ? note : undefined;
}

function spans(diagram: TreeDiagram): Span[] {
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
  const result: Span[] = [];
  for (const node of diagram.nodes) {
    if (node.id === diagram.root || !node.children.length) continue;
    const host = byId.get(parent.get(node.id) ?? '');
    const text = yieldText.get(node.id)?.replace(/\s+/g, ' ').trim();
    if (!host || !text) continue;
    result.push({ text, words: text.split(' ').length, label: node.label, parent: host.label });
  }
  return result;
}

function attachment(diagram: TreeDiagram, others: TreeDiagram[]) {
  const mine = spans(diagram);
  const rest = others.map(spans);
  const ranked = mine.map(span => {
    const matches = rest.flatMap(list => list.filter(other => other.text === span.text));
    const rank = matches.some(other => other.label === span.label && other.parent !== span.parent) ? 0
      : matches.some(other => other.label !== span.label || other.parent !== span.parent) ? 1
      : matches.length ? 3 : 2;
    return { span, rank };
  }).filter(item => item.rank < 3);
  ranked.sort((a, b) => a.rank - b.rank || Number(a.span.text.length > 40) - Number(b.span.text.length > 40)
    || a.span.words - b.span.words || a.span.text.length - b.span.text.length || a.span.text.localeCompare(b.span.text));
  const pick = ranked[0]?.span;
  if (!pick) return;
  const text = pick.text.length > 32 ? pick.text.slice(0, 31) + '…' : pick.text;
  const clip = (value: string) => value.length > 16 ? value.slice(0, 15) + '…' : value;
  return `${text} · ${clip(pick.label)}←${clip(pick.parent)}`;
}
