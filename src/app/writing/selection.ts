type SelectModifier = 'toggle' | 'range' | 'replace';

export function toggled(selected: readonly string[], id: string) {
  return selected.includes(id) ? selected.filter(item => item !== id) : [...selected, id];
}

// Extend in either direction through visible rows.
export function ranged(selected: readonly string[], order: readonly string[], anchor: string | undefined, id: string) {
  const to = order.indexOf(id);
  if (to < 0) return [...selected];
  const from = anchor === undefined ? -1 : order.indexOf(anchor);
  if (from < 0) return [...new Set([...selected, id])];
  const [start, end] = from <= to ? [from, to] : [to, from];
  return [...new Set([...selected, ...order.slice(start, end + 1)])];
}

export function withModifier(selected: readonly string[], order: readonly string[], anchor: string | undefined, id: string, modifier: SelectModifier) {
  if (modifier === 'toggle') return toggled(selected, id);
  if (modifier === 'range') return ranged(selected, order, anchor, id);
  return [id];
}

export function intersect(selected: readonly string[], visible: readonly string[]) {
  const allowed = new Set(visible);
  return selected.filter(id => allowed.has(id));
}

export function modifierOf(event: { metaKey: boolean; ctrlKey: boolean; shiftKey: boolean }): SelectModifier {
  if (event.shiftKey) return 'range';
  if (event.metaKey || event.ctrlKey) return 'toggle';
  return 'replace';
}
