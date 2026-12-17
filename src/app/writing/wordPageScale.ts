import type { SemanticLayout } from '@docx-editor.dev/core/layout';

// The editor lays out paragraphs in points. A gesture changes only their
// projection. Keep the original paint units separate from the new hit-test
// scale across text edits, scrolling and repeated pinches.
type Projection = { paint: number; display: number; settling: boolean };
const projections = new WeakMap<HTMLElement, Projection>();

// The page contains all painted objects, including tables, drawings and
// header/footer stories. Only the page shells need to match the published
// layout. The editor positions its external overlays in display pixels.
export function reuseWordPages(root: HTMLElement, layout: SemanticLayout, previous: number, next: number) {
  if (!root.parentElement?.closest('[data-writing-gesture-zoom]') || !layout.pages.length ||
    root.childElementCount !== layout.pages.length || layout.pages.some(({ index }) =>
      (root.children.item(index) as HTMLElement | null)?.dataset.pageIndex !== String(index))) return false;
  const paint = projections.get(root)?.paint ?? previous;
  projections.set(root, { paint, display: next, settling: true });
  return true;
}

// The renderer normally builds an extra page above and below the viewport.
// Keep existing neighbours on release if all visible pages are already drawn.
// The next scroll resumes the usual preloading policy.
export function zoomViewportCovered(root: HTMLElement, requested?: Set<number>, drawn?: Set<number>) {
  const state = projections.get(root);
  if (!state?.settling) return false;
  state.settling = false;
  const viewport = root.closest('.writing-word-surface');
  if (!requested || !drawn || !viewport) return false;
  const bounds = viewport.getBoundingClientRect();
  for (const index of requested) {
    if (drawn.has(index)) continue;
    const page = root.children.item(index)?.getBoundingClientRect();
    if (!page || (page.bottom > bounds.top && page.top < bounds.bottom)) return false;
  }
  return true;
}

export function wordPaintScale(root: HTMLElement, scale: number) {
  const state = projections.get(root);
  if (!state) return scale;
  // Ordinary edits still run the engine's incremental layout. Keeping the same
  // paint scale lets it reuse unmodified pages on the first edit after zoom.
  if (state.display === scale) return state.paint;
  projections.delete(root);
  root.style.overflow = '';
  root.style.overflowClipMargin = '';
  for (const child of root.children) {
    if (!(child instanceof HTMLElement) || !child.classList.contains('docx-page')) continue;
    child.style.transform = '';
    child.style.transformOrigin = '';
  }
  return scale;
}

// The engine measures the caret in display pixels, but mounts it inside a
// transformed page. Keep its normal 1.5px thickness even at extreme zoom.
export function positionWordCaret(root: HTMLElement, caret: HTMLElement, rect: { left: number; top: number; height: number }) {
  const state = projections.get(root);
  const local = state ? state.paint / state.display : 1;
  caret.style.width = state ? 1.5 * local + 'px' : '';
  caret.style.left = rect.left * local + 'px';
  caret.style.top = rect.top * local + 'px';
  caret.style.height = rect.height * local + 'px';
}

export function projectWordPages(root: HTMLElement, layout: SemanticLayout, scale: number) {
  const state = projections.get(root);
  if (!state) return;
  const ratio = scale / state.paint;
  // Transformed children otherwise retain their old scroll extent when shrinking.
  root.style.overflow = ratio < 1 ? 'clip' : '';
  root.style.overflowClipMargin = ratio < 1 ? '4px' : '';
  for (const page of layout.pages) {
    const node = root.children.item(page.index) as HTMLElement;
    node.style.top = page.box.y * scale + 'px';
    node.style.transformOrigin = '0 0';
    node.style.transform = `scale(${ratio})`;
  }
}
