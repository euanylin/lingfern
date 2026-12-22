import type { TreeDiagram } from './tree-diagram';
import { supportsMovement } from './tree-movement';
import { columnArrow, columnLinks, displayMovements, movementSteps, writtenChains } from './theory-view';
import type { TidyInput } from './tidy-tree';
import type { TreeLayout, TreePoint } from './tree-render';
import { lanePitch, movementPath, movementSite, peerGap, portMargin, stemLength } from './tree-movement-path';

// The side identifies a reserved corridor, not the final point of contact.
type Side = 'west' | 'east' | 'south';
type Port = {
  id: string; side: Side; order: number; gap: number;
  lane: number; lanes: number; offset: number; count: number;
};
type Link = { from: Port; to: Port; track: number; crossing: boolean; both?: boolean };
export type MovementRoute = Link & { points: TreePoint[]; sections: TreePoint[][] };

function interleaved(a: number, b: number, c: number, d: number) {
  if (a === c || b === d || a === d || b === c) return false;
  const left = Math.min(a, b), right = Math.max(a, b);
  return (left < c && c < right) !== (left < d && d < right);
}

// Resolve endpoints independently of the switch. A hidden trace cannot be
// connected, even if the stored tree still contains its movement chain.
export function visibleMovements(source: TreeDiagram, nodes: ReadonlyMap<string, TreeDiagram['nodes'][number]>, generated: boolean) {
  if (!supportsMovement(source)) return [];
  const chains = [...displayMovements(source, generated), ...(!generated ? writtenChains(source) : [])];
  const pairs: {trace:string; antecedent:string; both?:boolean}[] = movementSteps(source,chains,nodes)
    .map(({trace,target}) => ({trace,antecedent:target}));
  // Column numbers count original leaves, including currently hidden ones.
  if (source.nodes.some(n => columnArrow.test(n.label))) {
    for (const {node,target,direction} of columnLinks(source)) {
      if (!nodes.has(node.id) || !nodes.has(target.id)) continue;
      pairs.push(direction === '<-' ? { trace:target.id, antecedent:node.id } :
        { trace:node.id, antecedent:target.id, both:direction === '<>' });
    }
  }
  return pairs;
}

// Plan a safe route around each subtree before the final node positions
// are known. Shortcuts are selected on the measured diagram.
export function planMovements(source: TreeDiagram, view: TreeDiagram, generated = false) {
  if (source.analysis?.mode !== 'syntax' || !source.analysis.display?.arrows || source.kind === 'dependency') return [];
  const nodes = new Map(view.nodes.map(node => [node.id, node]));
  const pairs = visibleMovements(source,nodes,generated);
  if (!pairs.length) return [];

  const sides = new Map<string, Port[]>();
  let order = 0, gap = 0;
  const port = (id: string, side: Side): Port => ({ id, side, order: order++, gap, lane: 0, lanes: 0, offset: 0, count: 1 });
  function walk(id: string) {
    const children = nodes.get(id)!.children;
    if (!children.length) {
      sides.set(id, [port(id, 'south')]);
      gap++;
      return;
    }
    const west = port(id, 'west');
    children.forEach(walk);
    sides.set(id, [west, port(id, 'east')]);
  }
  walk(view.root);
  const nearest = (id: string, other: number) => {
    const [left, right] = sides.get(id)!;
    return { ...(right && Math.abs(right.order - other) < Math.abs(left.order - other) ? right : left) };
  };
  const links: Link[] = pairs.map(({ trace, antecedent, both }) => {
    const from = nearest(trace, sides.get(antecedent)![0].order);
    return { from, to: nearest(antecedent, from.order), track: 0, crossing: false, both };
  }).sort((a, b) => a.from.order - b.from.order);

  // Flipping either end can untangle a link whose other end lies inside a
  // neighbouring subtree. Limit repeated sweeps on very large imports.
  for (let pass = 0; pass < 4; pass++) {
    let changed = false;
    for (const link of links) {
      let best = 0, start = link.from, end = link.to;
      for (const from of sides.get(link.from.id)!) for (const to of sides.get(link.to.id)!) {
        if (from.side === link.from.side && to.side === link.to.side) continue;
        let improvement = 0;
        for (const other of links) {
          if (other === link) continue;
          const a = other.from.order, b = other.to.order;
          improvement += Number(interleaved(a, b, link.from.order, link.to.order))
            - Number(interleaved(a, b, from.order, to.order));
        }
        if (improvement > best) { best = improvement; start = from; end = to; }
      }
      if (best) {
        link.from = { ...start };
        link.to = { ...end };
        changed = true;
      }
    }
    if (!changed) break;
  }

  // Fan out repeated arrivals in the reverse order of their origins. Nested
  // constituents can share a leaf boundary, but must not share a vertical line.
  const destinations = new Map<number, { port: Port; other: number; index: number }[]>();
  for (const [index, link] of links.entries()) {
    for (const [port, other] of [[link.from,link.to],[link.to,link.from]]) {
      const group = destinations.get(port.order) ?? [];
      group.push({port,other:other.order,index});
      destinations.set(port.order, group);
    }
  }
  for (const [target, group] of destinations) {
    // Parallel links between the same two nodes need opposite orders at the ends.
    group.sort((a, b) => Number(a.other > target) - Number(b.other > target) || b.other - a.other
      || (a.other > target ? a.index - b.index : b.index - a.index));
    group.forEach(({ port }, i) => {
      port.count = group.length;
      port.offset = i - (group.length - 1) / 2;
      port.order += port.offset / group.length;
    });
  }
  const ports = links.flatMap(link => [link.from, link.to]).filter(p => p.side !== 'south').sort((a, b) => a.order - b.order);
  const lanes = new Map<number, number>();
  for (const p of ports) {
    const lane = lanes.get(p.gap) ?? 0;
    lanes.set(p.gap, lane + 1);
    p.lane = lane;
  }
  for (const p of ports) {
    p.lanes = lanes.get(p.gap)!;
    if (p.side === 'west') p.lane = p.lanes - 1 - p.lane;
  }

  // Allocate the shortest intervals first. Reuse a track only
  // for disjoint spans, with no fixed limit on simultaneous movements.
  const spans = links.map(link => ({ link, left: Math.min(link.from.order, link.to.order), right: Math.max(link.from.order, link.to.order) }))
    .sort((a, b) => (a.right - a.left) - (b.right - b.left) || a.left - b.left);
  const occupied: number[] = [];
  for (let i = 0; i < spans.length; i++) {
    const { left, right, link } = spans[i];
    for (let j = 0; j < i; j++) {
      const prev = spans[j];
      if (prev.right < left || prev.left > right) continue;
      occupied[prev.link.track] = i;
      if (left < prev.left && prev.right < right) link.track = Math.max(link.track, prev.link.track + 1);
      else link.crossing = prev.link.crossing = true;
    }
    while (occupied[link.track] === i) link.track++;
  }
  return links.sort((a, b) => a.track - b.track || a.from.order - b.from.order);
}

function movementPorts(links: Link[]) {
  const ports = new Map<string, Port>();
  for (const { from, to } of links) {
    if ((ports.get(from.id)?.count ?? 0) < from.count) ports.set(from.id, from);
    if ((ports.get(to.id)?.count ?? 0) < to.count) ports.set(to.id, to);
  }
  return ports;
}

// Grow only the gap below a crowded parent so the outer rays stay distinct.
export const branchSpacing = (count: number, gap: number) => Math.max(gap, count * 5);
const laneInset = (lane: number) => stemLength + lane * lanePitch;
const movementInset = (p: Port) => laneInset(p.lane);
export const arrowHeadLength = 8;
export const triangleGap = (spacing: number) => Math.min(7, spacing / 4);

// Keep subtrees in disjoint columns for vertical movement segments.
export function movementLayout(root: TidyInput, links: Link[], gapX: number, gapY: number,
  align: 'top' | 'leaves' | 'bottom' = 'top', triangleDepth: ReadonlyMap<string, number> = new Map(),
  roleDepth: ReadonlyMap<string, number> = new Map()) {
  const gaps = new Map<number, number>();
  const arrivals = movementPorts(links);
  const stems = new Map<string, number>();
  const east = new Map<string, number>(), west = new Map<string, number>();
  for (const { from, to, both } of links) {
    if (from.side==='south' && to.side==='south' && Math.abs(from.gap-to.gap)===1) {
      const gap=Math.max(from.gap,to.gap);
      gaps.set(gap,Math.max(gaps.get(gap) ?? gapX,peerGap(!!both)));
    }
    for (const p of [from, to]) {
      if (p.side === 'south') continue;
      gaps.set(p.gap, laneInset(p.lanes - 1) + laneInset(0));
      const side = p.side === 'east' ? east : west;
      side.set(p.id, Math.max(side.get(p.id) ?? 0, movementInset(p)));
    }
  }

  let leaf = 0, bottom = 0;
  type Band = { node: TidyInput; gap: number; width: number; center: number; left: number;
    y: number; above: number; children: Band[] };
  function measure(node: TidyInput, y: number, above = 0): Band {
    const gap = gaps.get(leaf) ?? gapX;
    const arrival = arrivals.get(node.id);
    if (arrival) {
      // Keep repeated tips apart along the lower edge. At a fork reserve
      // a short vertical trunk so the branches open below the turns.
      const width = (arrival.count - 1) * lanePitch;
      const required = node.children.length ? 2 * (portMargin + width + lanePitch) : 2 * portMargin + width;
      node.width = Math.max(node.width, required);
      if (node.children.length) {
        const fork = node.children.length > 1 || triangleDepth.has(node.children[0].id);
        const stem = Math.max(0, stemLength + width + 6 - (fork ? 0 : gapY));
        stems.set(node.id, stem);
        node.height += stem;
      }
    }
    // Align sibling boxes, but project each branch to its actual end:
    // above the relation if present, otherwise at the node or triangle.
    const row = roleDepth.size ? Math.max(0, ...node.children.map(child => roleDepth.get(child.id) ?? 0)) : 0;
    const spacing = branchSpacing(node.children.length, gapY);
    const children = node.children.map(child => {
      const depth = triangleDepth.get(child.id) ?? 0;
      const extra = node.children.length > 1 && depth ? depth - triangleGap(gapY) : 0;
      const drop = extra ? spacing + extra : depth || spacing;
      return measure(child, y + node.height + row + drop, extra + (roleDepth.get(child.id) ?? 0));
    });
    if (!children.length) {
      bottom = Math.max(bottom, y + node.height);
      leaf++;
    }
    return { node, gap, width: node.width, center: node.width / 2, left: 0, y, above, children };
  }

  // Align the rows first, then position each parent above its children.
  function arrange(band: Band) {
    const { node, children } = band;
    if (!children.length) {
      if (align !== 'top') band.y = bottom - node.height;
      return;
    }
    children.forEach(arrange);
    const nearest = Math.min(...children.map(c => c.y - c.above));
    const spacing = children.length === 1 ? triangleDepth.get(children[0].node.id) ?? gapY : branchSpacing(children.length, gapY);
    const latest = nearest - spacing - node.height;
    band.y = align === 'bottom' ? latest : Math.min(band.y, latest);
    const drop = (child: Band) => child.y - child.above - band.y - node.height;
    const anchor = (child: Band) => child.left + child.center;
    let span = 0;
    for (const [i, child] of children.entries()) {
      child.left = span + (i ? child.gap : 0);
      span = child.left + child.width;
    }
    const first = children[0], last = children.at(-1)!;
    const middle = (anchor(first) + anchor(last)) / 2;
    // Project the facing outline of the nearer subtree back onto the
    // parent's row. Straight lines only need to clear the node corners
    // and any outward movement ports above the destination.
    // Nearly horizontal branches can graze a sibling on the same row even
    // with ample horizontal clearance. Allow for stroke width above it too.
    const clearance = 2;
    function outline(child: Band, side: 1 | -1, limit: number, visit: (x: number, y: number) => void, offset = 0) {
      const y = drop(child) - clearance;
      if (y >= limit) return;
      const left = offset + child.left;
      const { width, id } = child.node;
      visit(left + child.center + side * (width / 2 + 4), y);
      const inset = (side > 0 ? east : west).get(id);
      if (inset) {
        const portY = y + child.node.height - (stems.get(id) ?? 0) + stemLength - 4;
        if (portY < limit) visit(left + (side > 0 ? child.width : 0) + side * (inset + 4), Math.max(y, portY));
      }
      for (const nested of child.children) outline(nested, side, limit, visit, left);
    }
    function limits() {
      let low = -Infinity, high = Infinity;
      for (let i = 1; i < children.length; i++) {
        const left = children[i-1], right = children[i];
        const a = drop(left), b = drop(right);
        if (a > b - clearance) outline(right, -1, a, (x, y) => {
          high = Math.min(high, anchor(left) + (x - anchor(left)) * a / (a - y));
        });
        if (b > a - clearance) outline(left, 1, b, (x, y) => {
          low = Math.max(low, anchor(right) - (anchor(right) - x) * b / (b - y));
        });
      }
      return { low, high };
    }
    let { low, high } = limits();
    if (low > high) {
      // Every change of depth can amplify the next sibling's lateral shift.
      // Reserve headroom for the whole fork before widening individual gaps.
      let variation = 0;
      for (let i = 1; i < children.length; i++)
        variation += Math.abs(drop(children[i]) - drop(children[i-1])) + clearance;
      const headroom = Math.max(Math.max(...children.map(drop)), variation) / 2;
      band.y -= Math.ceil(Math.min(low - high, headroom));
      ({ low, high } = limits());
    }
    let parent = Math.max(low, Math.min(middle, high));
    // If rays on both sides compete for the same space, sweep outwards.
    // Balance the added widths: a small shift at a shallow angle can
    // otherwise multiply the width of each successive enclosing phrase.
    if (low > high) {
      const original = children.map(child => child.left);
      // Bisect the interval between the conflicting placement constraints.
      for (let step = 0; step < 16; step++) {
        parent = (low + high) / 2;
        children.forEach((child, i) => { child.left = original[i]; });
        for (let i = 1; i < children.length; i++) {
          const prev = children[i-1], child = children[i];
          if (anchor(child) <= parent) continue;
          child.left = Math.max(child.left, prev.left + prev.width + child.gap);
          outline(prev, 1, drop(child), (x, y) => {
            child.left = Math.max(child.left, parent + (x - parent) * drop(child) / y - child.center);
          });
        }
        for (let i = children.length - 2; i >= 0; i--) {
          const next = children[i+1], child = children[i];
          if (anchor(child) >= parent) continue;
          child.left = Math.min(child.left, next.left - next.gap - child.width);
          outline(next, -1, drop(child), (x, y) => {
            child.left = Math.min(child.left, parent + (x - parent) * drop(child) / y - child.center);
          });
        }
        const extraLeft = -first.left, extraRight = last.left + last.width - span;
        if (Math.abs(extraLeft - extraRight) < 1) break;
        if (extraLeft > extraRight) low = parent;
        else high = parent;
      }
    }
    const offset = Math.max(-first.left, node.width / 2 - parent);
    for (const child of children) child.left += offset;
    band.center = parent + offset;
    band.width = Math.max(last.left + last.width, band.center + node.width / 2);
  }

  const placed = new Map<string, { x: number; y: number; width: number; height: number; left: number; right: number }>();
  function place(band: Band, left: number) {
    const { id, width, height } = band.node;
    const x = left + band.center - width / 2;
    placed.set(id, { x, y: band.y, width, height: height - (stems.get(id) ?? 0), left, right: left + band.width });
    for (const child of band.children) place(child, left + child.left);
  }
  const band = measure(root, 0);
  arrange(band);
  place(band, 0);
  return { placed, links, stems, bounds: { left: -(gaps.get(0) ?? 0), right: band.width + (gaps.get(leaf) ?? 0), top: band.y, bottom } };
}

type Box = Pick<TreeLayout['nodes'][number], 'x' | 'y' | 'width' | 'height'>;
type Segment = [TreePoint, TreePoint];
type Interval = [number, number];
const between = (x: number, a: number, b: number) => Math.min(a, b) <= x && x <= Math.max(a, b);
const overlaps = (a: number, b: number, c: number, d: number) =>
  Math.max(a, b) >= Math.min(c, d) && Math.max(c, d) >= Math.min(a, b);

// Project each branch onto just the part between the vertical legs. An
// unrelated branch hanging off the other side cannot lengthen a movement.
function clearTrack(a: TreePoint, b: TreePoint, nodes: Box[], obstacles: Segment[]) {
  const left = Math.min(a.x, b.x) - 5, right = Math.max(a.x, b.x) + 5;
  const forbidden: Interval[] = [];
  for (const node of nodes) {
    if (overlaps(left, right, node.x, node.x + node.width)) forbidden.push([node.y, node.y + node.height]);
  }
  for (const [p, q] of obstacles) {
    if (!overlaps(left, right, p.x, q.x)) continue;
    if (p.x === q.x) forbidden.push([Math.min(p.y, q.y), Math.max(p.y, q.y)]);
    else {
      const yAt = (x: number) => p.y + (q.y - p.y) * (x - p.x) / (q.x - p.x);
      const u = yAt(Math.max(left, Math.min(p.x, q.x)));
      const v = yAt(Math.min(right, Math.max(p.x, q.x)));
      forbidden.push([Math.min(u, v), Math.max(u, v)]);
    }
  }
  // Both ends need a downward run before the first bend. Only descend
  // past a row if the span actually meets a node, branch or earlier arrow.
  let y = Math.max(a.y, b.y) + stemLength;
  for (const [top, bottom] of forbidden.sort((u, v) => u[0] - v[0])) {
    if (top >= y + lanePitch) break;
    y = Math.max(y, bottom + lanePitch);
  }
  return y;
}

// Leave the branch intact at a crossing. Split by distance along the path
// so a gap can straddle an elbow without drawing a spurious arrowhead.
function splitPath(points: TreePoint[], obstacles: Segment[], nodes: Box[]) {
  const distances = [0];
  const cuts: Interval[] = [];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i], start = distances[i - 1];
    const horizontal = a.y === b.y;
    const along = horizontal ? 'x' : 'y', across = horizontal ? 'y' : 'x';
    const sign = Math.sign(b[along] - a[along]);
    distances.push(start + Math.abs(b[along] - a[along]));
    const distance = (v: number) => start + sign * (v - a[along]);
    const interrupt = (lo: number, hi: number, gap = 7) => {
      const t = distance(lo), u = distance(hi);
      cuts.push([Math.min(t, u) - gap, Math.max(t, u) + gap]);
    };
    if (horizontal) for (const n of nodes) {
      if (between(a.y, n.y - 1, n.y + n.height + 1) && overlaps(a.x, b.x, n.x + .01, n.x + n.width - .01))
        interrupt(n.x, n.x + n.width);
    }
    for (const [p, q] of obstacles) {
      if (!between(a[across], p[across], q[across]) || !overlaps(a[along], b[along], p[along], q[along])) continue;
      const delta = q[across] - p[across];
      if (!delta) { interrupt(p[along], q[along]); continue; }
      const hit = p[along] + (q[along] - p[along]) * (a[across] - p[across]) / delta;
      if (!between(hit, a[along], b[along])) continue;
      // Keep a visible piece of shaft between consecutive parallel tracks.
      // Diagonal branches still need the wider gap at shallow angles.
      interrupt(hit, hit, p[along] === q[along] ? 3.5 : 7);
    }
  }
  if (!cuts.length) return [points];
  const length = distances.at(-1)!;
  const sections: TreePoint[][] = [];
  function pointAt(at: number) {
    const i = distances.findIndex(d => d >= at);
    if (distances[i] === at) return points[i];
    const a = points[i - 1], b = points[i];
    const t = (at - distances[i - 1]) / (distances[i] - distances[i - 1]);
    // A gap must keep the fixed coordinate of its segment exactly.
    // Even a subpixel change is a false turn to the corner renderer.
    const atAxis = (axis: 'x' | 'y') => a[axis] === b[axis] ? a[axis]
      : Math.round((a[axis] + t * (b[axis] - a[axis])) * 100) / 100;
    return { x: atAxis('x'), y: atAxis('y') };
  }
  function part(start: number, end: number) {
    if (end - start < 1) return;
    sections.push([pointAt(start), ...points.filter((_, i) => distances[i] > start && distances[i] < end), pointAt(end)]);
  }
  let start = 0;
  for (const [low, high] of cuts.sort((a, b) => a[0] - b[0])) {
    part(start, low);
    start = Math.max(start, high);
  }
  part(start, length);
  return sections;
}

export function addMovementArrows(layout: TreeLayout, bands: ReturnType<typeof movementLayout>, dx: number, dy: number, labels: Box[]) {
  if (!bands.links.length) return layout;
  const nodes = new Map(layout.nodes.map(n=>[n.id,n]));
  function endpoint(p: Port): TreePoint[] {
    const node = nodes.get(p.id)!;
    const center = node.x + node.width / 2, bottom = node.y + node.height;
    if (p.side === 'south') return [{ x: center + p.offset * lanePitch, y: bottom }];
    const left = p.side === 'west';
    // The outer tip turns first, leaving space for each inner tip.
    const inset = ((p.count - 1) / 2 + (left ? p.offset : -p.offset)) * lanePitch;
    const x = center + (left ? -1 : 1) * (node.width / 2 - portMargin - inset);
    const y = bottom + stemLength + inset;
    const band = bands.placed.get(p.id)!;
    return [{ x, y: bottom }, { x, y },
      { x: dx + (left ? band.left - movementInset(p) : band.right + movementInset(p)), y }];
  }
  const boxes = [...layout.nodes, ...labels];
  const bottomPadding = layout.height - (bands.bounds.bottom + dy);
  const branches: Segment[] = [];
  for (const { x1, y1, x2, y2, triangle } of layout.edges) {
    if (triangle) {
      const top = { x: x1, y: y1 }, left = { x: x2 - triangle, y: y2 }, right = { x: x2 + triangle, y: y2 };
      branches.push([top, left], [left, right], [right, top]);
    } else branches.push([{ x: x1, y: y1 }, { x: x2, y: y2 }]);
  }
  const links = bands.links.map(link => ({ link, start: endpoint(link.from), end: endpoint(link.to) }));
  // Reserve both approaches. A crossing beside an unmarked origin
  // can otherwise leave a detached stub shorter than the arrowhead.
  const reserved: Segment[] = [];
  for (const { start, end } of links) {
    for (const path of [start, end]) {
      const tip = path[0];
      reserved.push([tip, { x: tip.x, y: tip.y + arrowHeadLength }]);
      if (path.length === 3) reserved.push([path[1], path[2]]);
    }
  }
  const obstacles = [...branches];
  const routes = links.map(({link,start,end})=>{
    const a = start.at(-1)!, b = end.at(-1)!;
    const y = clearTrack(a, b, boxes, obstacles.concat(reserved));
    const points = [...start, { x: a.x, y }, { x: b.x, y }, ...end.reverse()];
    for (let i = 1; i < points.length; i++) obstacles.push([points[i - 1], points[i]]);
    return {link,points};
  });
  const site = (p: Port, other: Port, bottom: TreePoint) => {
    const node = nodes.get(p.id)!, target = nodes.get(other.id)!;
    const direction = node.x + node.width / 2 < target.x + target.width / 2 ? 1 : -1;
    return movementSite(node,bottom,direction,p.offset * lanePitch * direction,p.side !== 'south');
  };
  obstacles.length = branches.length;
  for (const route of routes) {
    const {link, points: original} = route;
    const start = site(link.from,link.to,original[0]), end = site(link.to,link.from,original.at(-1)!);
    const points = movementPath(original,start,end,boxes,branches,routes,!!link.both);
    route.points = points;
    const sections = splitPath(points,obstacles,boxes);
    const from = points[0], to = points.at(-1)!;
    layout.height = Math.max(layout.height, Math.ceil(Math.max(...points.map(p=>p.y)) + bottomPadding));
    layout.edges.push({ x1: from.x, y1: from.y, x2: to.x, y2: to.y, arrow: true, movement: { ...link, points, sections } });
    for (let i = 1; i < points.length; i++) obstacles.push([points[i - 1], points[i]]);
  }
  return layout;
}
