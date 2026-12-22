import type { TreePoint } from './tree-render';

type Box = TreePoint & { width: number; height: number };
type Segment = [TreePoint, TreePoint];
type Site = { box: Box; bottom: TreePoint; side: TreePoint; phrase: boolean };
type Axis = 'x' | 'y';
export const lanePitch = 10;
export const stemLength = 14; // Space for an 8px tip and a rounded turn.
export const portMargin = 16; // The radius of a node's corners.
export const peerGap = (both: boolean) => both ? 22 : 16;

// A movement should be visually distinct from the sloping tree branches.
// Keep all its strokes horizontal or vertical, including the two approaches.
export function movementSite(box: Box, bottom: TreePoint, direction: number, offset: number, phrase: boolean): Site {
  const x = direction > 0 ? box.x + box.width : box.x;
  const room = Math.max(0, box.height / 2 - portMargin);
  const y = box.y + box.height / 2 + Math.max(-room, Math.min(room, offset));
  return { box, bottom, side: { x, y }, phrase };
}

// Only the part of a diagonal within the proposed stroke's clearance
// matters. Its full bounding box can cover a large open area of the tree.
function nearLine(a: TreePoint, b: TreePoint, axis: Axis, lo: number, hi: number, at: number, gap: number) {
  const cross = axis === 'x' ? 'y' : 'x';
  const u = a[cross], v = b[cross];
  if (Math.min(u,v) >= at + gap || Math.max(u,v) <= at - gap) return false;
  if (Math.min(a[axis],b[axis]) >= hi + gap || Math.max(a[axis],b[axis]) <= lo - gap) return false;
  if (u === v || a[axis] === b[axis]) return true;
  const slope = (b[axis] - a[axis]) / (v - u);
  const start = a[axis] + (Math.max(at - gap, Math.min(u,v)) - u) * slope;
  const end = a[axis] + (Math.min(at + gap, Math.max(u,v)) - u) * slope;
  return Math.min(start,end) < hi + gap && Math.max(start,end) > lo - gap;
}

export function movementPath(path: TreePoint[], from: Site, to: Site, boxes: Box[], branches: Segment[],
  routes: {points: TreePoint[]}[], both: boolean) {
  function clear(a: TreePoint, b: TreePoint, start?: Box, end?: Box) {
    const axis = a.y === b.y ? 'x' : 'y';
    const lo = Math.min(a[axis], b[axis]), hi = Math.max(a[axis], b[axis]);
    const at = axis === 'x' ? a.y : a.x;
    const left = Math.min(a.x,b.x) - 8, right = Math.max(a.x,b.x) + 8;
    const top = Math.min(a.y,b.y) - 8, bottom = Math.max(a.y,b.y) + 8;
    for (const box of boxes) {
      if (box === start || box === end) continue;
      if (box.x < right && box.x + box.width > left && box.y < bottom && box.y + box.height > top) return false;
    }
    for (const [p,q] of branches) if (nearLine(p,q,axis,lo,hi,at,6)) return false;
    // Respect the lanes of later movements as well as the finished paths.
    for (const {points} of routes) {
      if (points === path) continue;
      for (let i = 1; i < points.length; i++) {
        if (nearLine(points[i-1],points[i],axis,lo,hi,at,lanePitch)) return false;
      }
    }
    return true;
  }

  const a = from.side, b = to.side;
  const direction = a.x === from.box.x ? -1 : 1;
  const space = Math.max(to.box.x - from.box.x - from.box.width, from.box.x - to.box.x - to.box.width);
  // Adjacent peers can share a horizontal line. Never draw over an
  // intervening word or run an arrow along a branch into its parent.
  if (a.y === b.y && space >= peerGap(both) && clear(a,b,from.box,to.box)) return [a,b];

  const lower = a.y > b.y ? from : to, upper = lower === from ? to : from;
  if (space >= stemLength && lower.side.y - upper.bottom.y >= stemLength) {
    // A lower trace can approach a higher word from below. Keep the
    // original bottom slots distinct at intermediate traces.
    if (!upper.phrase) {
      const corner = { x: upper.bottom.x, y: lower.side.y };
      if (clear(lower.side,corner,lower.box) && clear(corner,upper.bottom,upper.box)) {
        const points = [lower.side,corner,upper.bottom];
        return lower === from ? points : points.reverse();
      }
    } else if (space >= stemLength * 2) {
      // The underside of an XP belongs to its children. Enter from the
      // side through an open column between the two subtrees.
      const corridor = upper === from ? path[2] : path.at(-3)!;
      for (const x of [(a.x + b.x) / 2, corridor.x]) {
        if ((x-a.x)*direction < stemLength || (b.x-x)*direction < stemLength) continue;
        const p = { x, y: a.y }, q = { x, y: b.y };
        if (clear(a,p,from.box) && clear(p,q) && clear(q,b,to.box)) return [a,p,q,b];
      }
    }
  }

  // Long or nested links follow the reserved track below the affected
  // branches. Dock at the side of a phrase if the approach stays clear.
  function dock(points: TreePoint[], site: Site) {
    if (!site.phrase) return points;
    const outer = points[2], turn = { x: outer.x, y: site.side.y };
    const outward = site.side.x === site.box.x ? -1 : 1;
    if ((turn.x-site.side.x)*outward < stemLength || !clear(site.side,turn,site.box) || !clear(turn,outer)) return points;
    return [site.side,turn,...points.slice(3)];
  }
  const start = dock(path,from);
  return to.phrase ? dock(start.slice().reverse(),to).reverse() : start;
}
