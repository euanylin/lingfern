import type { TreeLayout, TreePoint } from './tree-render';

type Arc = { head: number; dependent: number; role?: string; labelWidth: number };
type Port = { other: number; index: number; x: number };
type Edge = TreeLayout['edges'][number];

// Find the position closest to the centre that clears every crossing shaft.
function labelCenter(left: number, right: number, width: number, gaps: number[]) {
  const center = (left + right) / 2;
  if (!gaps.length || !width) return center;
  let x = center, best = Infinity, start = left;
  for (const stop of [...gaps, right]) {
    if (stop - start >= width) {
      const candidate = Math.max(start + width / 2, Math.min(stop - width / 2, center));
      const distance = Math.abs(center - candidate);
      if (distance < best) { x = candidate; best = distance; }
    }
    start = stop;
  }
  return x;
}

export function dependencyLayout(words: number[], arcs: Arc[], gap: number, pad: number) {
  const widths = [...words];
  const ports: Port[][] = words.map(() => []);
  const routes = arcs.map(({ head, dependent, labelWidth }, index) => {
    const from = { other: dependent, index, x: 0 }, to = { other: head, index, x: 0 };
    ports[head].push(from);
    ports[dependent].push(to);
    widths[head] = Math.max(widths[head], labelWidth);
    widths[dependent] = Math.max(widths[dependent], labelWidth);
    return { from, to, index, left: Math.min(head, dependent), right: Math.max(head, dependent),
      span: Math.abs(head - dependent), level: 0, crossings: [] as Port[] };
  });

  // Longer spans enclose shorter ones. Equal spans can share a height only
  // when disjoint, otherwise their horizontal strokes would coincide.
  let span = 0, base = 0, highest = 0;
  const ends: number[] = [];
  for (const route of [...routes].sort((a, b) => a.span - b.span || a.left - b.left)) {
    if (route.span !== span) {
      base = highest;
      span = route.span;
      ends.length = 0;
    }
    let lane = 0;
    while (ends[lane] > route.left) lane++;
    ends[lane] = route.right;
    route.level = base + lane + 1;
    highest = Math.max(highest, route.level);
  }

  // Only a shaft strictly inside this span and connected to a word outside
  // it can cross the arc. Leave one label-sized opening near the dependent
  // in case a higher arc obstructs the centre.
  for (const { index, left, right, crossings, level } of routes) {
    for (let j = left + 1; j < right; j++) {
      for (const port of ports[j]) {
        if ((port.other < left || port.other > right) && routes[port.index].level > level) crossings.push(port);
      }
    }
    const { dependent, labelWidth } = arcs[index];
    if (crossings.length) widths[dependent] = Math.max(widths[dependent], 2 * (labelWidth - gap));
  }

  const pitch = 12;
  let cursor = pad;
  const centers = ports.map((group, i) => {
    // On each side of the word the longest arc wraps around all nearer ones.
    group.sort((a, b) => Number(a.other > i) - Number(b.other > i) || b.other - a.other);
    const spread = Math.max(0, group.length - 1) * pitch;
    widths[i] += spread;
    const center = cursor + widths[i] / 2;
    group.forEach((port, j) => { port.x = center - spread / 2 + j * pitch; });
    cursor += widths[i] + gap;
    return center;
  });
  const rise = (level: number) => 34 + (level - 1) * 26;
  const top = highest ? pad + rise(highest) + 18 : pad;
  const edges: Edge[] = routes.map(({ from, to, index, crossings, level }) => {
    const { role, labelWidth } = arcs[index];
    const x1 = from.x, x2 = to.x, bend = rise(level);
    const gaps = crossings.map(port => port.x).sort((a,b) => a-b);
    const x = labelCenter(Math.min(x1, x2), Math.max(x1, x2), labelWidth, gaps);
    return { x1, y1: top, x2, y2: top, bend, level, arrow: true,
      ...(gaps.length && { gaps: x1 < x2 ? gaps : gaps.reverse() }),
      ...(role && { label: role, labelPoint: { x, y: top - bend - 11 } }) };
  });
  return { widths, centers, top, width: Math.ceil(cursor - gap + pad), edges };
}

// The shoulders have a vertical tangent at both ends, so the arrowhead
// always follows the shaft. Interrupt only the lower arc at a crossing.
export function dependencyStroke(edge: Edge) {
  const { x1, x2, y1, y2 } = edge;
  const y = y1 - edge.bend!, direction = Math.sign(x2 - x1);
  const radius = direction * Math.min(36, Math.abs(x2 - x1) * .4);
  const steps: (TreePoint & { move?: boolean; control?: TreePoint })[] = [
    { x: x1, y: y1, move: true }, { x: x1, y: y + 20 }, { x: x1 + radius, y, control: { x: x1, y } },
  ];
  for (const x of edge.gaps ?? []) steps.push({ x: x - 4 * direction, y }, { x: x + 4 * direction, y, move: true });
  steps.push({ x: x2 - radius, y }, { x: x2, y: y + 20, control: { x: x2, y } }, { x: x2, y: y2 });
  return steps;
}
