import type { Node } from '@tiptap/pm/model';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import type { Range } from './offsets';

type FindOptions = { term: string; matchCase: boolean; wholeWord: boolean };
type Results = FindOptions & { active: number; matches: Range[]; decorations: DecorationSet };
export const findKey = new PluginKey<Results>('writing-find');

function findMatches(doc: Node, { term, matchCase, wholeWord }: FindOptions) {
  const matches: Range[] = [];
  if (!term) return matches;
  // Case folding can change UTF-16 offsets.
  const literal = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const word = '[\\p{L}\\p{M}\\p{N}_]';
  const pattern = new RegExp(wholeWord ? `(?<!${word})${literal}(?!${word})` : literal, matchCase ? 'gu' : 'giu');
  doc.descendants((block, pos) => {
    if (!block.isTextblock) return;
    // Match across marks but stop at images and breaks.
    let text = '', start = pos + 1;
    function collect() {
      for (const hit of text.matchAll(pattern)) {
        const from = start + hit.index;
        matches.push({ start: from, end: from + hit[0].length });
      }
      text = '';
    }
    block.forEach((child, offset) => {
      if (child.isText) text += child.text;
      else { collect(); start = pos + 1 + offset + child.nodeSize; }
    });
    collect();
    return false;
  });
  return matches;
}

export function findPlugin() {
  const empty: Results = { term: '', matchCase: false, wholeWord: false, active: 0, matches: [], decorations: DecorationSet.empty };
  return new Plugin<Results>({
    key: findKey,
    state: {
      init: () => empty,
      apply(tr, previous) {
        const request = tr.getMeta(findKey) as FindOptions | { active: number } | undefined;
        if (!request && (!previous.term || !tr.docChanged)) return previous;
        const options = request && 'term' in request ? request : undefined;
        if (options && !options.term) return empty;
        const matches = options || tr.docChanged ? findMatches(tr.doc, options ?? previous) : previous.matches;
        const prior = previous.matches[previous.active];
        const anchor = prior && tr.mapping.map(tr.getMeta('writing-replace') ? prior.end : prior.start);
        const active = request && 'active' in request ? request.active
          : options || !prior ? 0 : Math.max(0, matches.findIndex(match => match.start >= anchor));
        const hits = matches.length > 2000 ? [matches[active]] : matches;
        const decorations = DecorationSet.create(tr.doc, hits.map(hit => Decoration.inline(hit.start, hit.end, {
          class: hit === matches[active] ? 'writing-find-hit is-active' : 'writing-find-hit',
        })));
        return { ...previous, ...options, active, matches, decorations };
      },
    },
    props: { decorations: state => findKey.getState(state)?.decorations },
  });
}
