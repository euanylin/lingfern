// Chu–Liu/Edmonds on a matrix indexed by dependent, then governor.
// Contract one cycle at a time. Row zero is the artificial root.
function branching(weight) {
  const size = weight.length;
  const heads = new Int32Array(size);
  for (let child = 1; child < size; child++) {
    const row = weight[child];
    for (let h = 1; h < size; h++) if (row[h] > row[heads[child]]) heads[child] = h;
  }
  const seen = new Int32Array(size);
  for (let start = 1; start < size; start++) {
    let node = start;
    while (node && !seen[node]) {
      seen[node] = start;
      node = heads[node];
    }
    if (!node || seen[node] !== start) continue;

    const cycle = new Set();
    while (!cycle.has(node)) {
      cycle.add(node);
      node = heads[node];
    }
    const outside = Array.from(heads.keys()).filter(i => !cycle.has(i));
    const merged = outside.length;
    const reduced = Array.from({ length: merged + 1 }, () => new Float64Array(merged + 1).fill(-Infinity));
    const enters = new Int32Array(merged);
    const exits = new Int32Array(merged);
    for (const [i, word] of outside.entries()) {
      for (let j = 0; j < merged; j++) reduced[i][j] = weight[word][outside[j]];
      for (const member of cycle) {
        // A new incoming arc displaces the cycle's original arc at this word.
        const gain = weight[member][word] - weight[member][heads[member]];
        if (gain > reduced[merged][i]) {
          reduced[merged][i] = gain;
          enters[i] = member;
        }
        if (weight[word][member] > reduced[i][merged]) {
          reduced[i][merged] = weight[word][member];
          exits[i] = member;
        }
      }
    }
    const best = branching(reduced);
    for (let i = 1; i < merged; i++) heads[outside[i]] = best[i] === merged ? exits[i] : outside[best[i]];
    heads[enters[best[merged]]] = outside[best[merged]];
    break;
  }
  return heads;
}

export function singleRootHeads(scores, size) {
  if (size < 2 || size > 257 || !Number.isInteger(size) || scores.length !== size * size) throw new Error('TREE_MODEL_SIZE');
  // One extra root must cost more than any gain elsewhere in the tree.
  // Within the set of single-root trees this shifts every score equally.
  let low = Infinity, high = -Infinity;
  const weight = Array.from({ length: size }, (_, i) => {
    const row = new Float64Array(size);
    for (let j = 0; j < size; j++) {
      if (i === j || !i) { row[j] = -Infinity; continue; }
      const value = scores[i * size + j];
      if (!Number.isFinite(value)) throw new Error('TREE_MODEL_SCORE');
      low = Math.min(low, value);
      high = Math.max(high, value);
      row[j] = value;
    }
    return row;
  });
  const penalty = (high - low + 1) * size;
  for (let i = 1; i < size; i++) weight[i][0] -= penalty;
  return branching(weight);
}

const finiteTag = row => /^(?:VBD|VBP|VBZ|MD)$/u.test(row[4]);
const reporting = row => finiteTag(row) && /^(?:say|ask|reply|answer|add|whisper|shout|call|cry|remark|exclaim|murmur|tell|write|report|announce|explain)$/u.test(row[2]);
const quoteEnds = new Map([['"', '"'], ['“', '”'], ['‘', '’'], ["'", "'"]]);

// In a single-line input the segmenter can break inside a name, the
// title of a work, or a parenthesis. Do not join two finite sentences
// just because the first one ends in a name or an initialism.
function continuesPhrase(left, right) {
  const last = left.at(-1), next = right[0];
  if (/^[!?]$/u.test(last[1])) {
    if (right.length === 1 && (/^(?:\.{2,}|…)$/u.test(next[1])
      || /^[”’"]$/u.test(next[1]) && left.some(row => /^["“‘]$/u.test(row[1])))) return true;
    const open = left.findLastIndex(row => row[1] === '(' || row[1] === ')');
    if (left[open]?.[1] === '(' && next[3] === 'ADP' && right.some(row => row[1] === ')')) return true;
    // A titled noun modifier can have its own punctuation before the
    // head noun. Require evidence for a containing noun phrase.
    return next[3] === 'NOUN' && left.some(row => row[3] === 'DET')
      && left.at(-3)?.[3] === 'PROPN' && left.at(-2)?.[3] === 'PROPN' && !left.some(finiteTag) && right.some(finiteTag);
  }
  if (!/^\p{Lu}/u.test(next[1]) || !/^\p{Lu}/u.test(last[1])
    || !/^(?:PROPN|NOUN)$/u.test(last[3]) || left.some(finiteTag) && right.some(finiteTag)) return false;
  if (/^(?:\p{L}\.){2,}$/u.test(last[1])) return next[3] === 'PROPN' && left.at(-2)?.[3] !== 'PUNCT';
  return /^\p{L}+$/u.test(last[1]) && next[3] === 'PROPN' && /^\p{L}+$/u.test(next[1]);
}

// Accept a title as one token or with a separate period. An
// initial needs a neighbouring name and no independent sentence.
function joinAbbreviation(left, right) {
  const stop = left.at(-1), separate = stop[1] === '.';
  const token = separate ? left.at(-2) : stop;
  if (!token || (separate ? !token[9].includes('SpaceAfter=No') : !token[1].endsWith('.'))) return false;
  const stem = separate ? token[1] : token[1].slice(0, -1);
  const previous = left.at(separate ? -3 : -2);
  const next = right[0];
  const title = /^(?:mr|mrs|ms|mx|messrs|drs?|prof|rev|sen|rep|gov|gen|capt|lt|col|sgt|hon|maj|st|mt)$/iu.test(stem);
  const initial = /^\p{Lu}$/u.test(stem) && (previous?.[3] === 'PROPN' || /^\p{Lu}\.$/u.test(next[1]))
    && !(left.some(finiteTag) && right.some(finiteTag));
  const recognised = (title || initial) && next[3] === 'PROPN'
    || separate && /^(?:[a-z]\.)+[a-z]$/iu.test(stem) && !/^(?:PRON|AUX|VERB)$/u.test(next[3])
    || /^(?:approx|ca|figs?|nos?|vols?|pp?)$/iu.test(stem) && next[3] === 'NUM'
    || /^al$/iu.test(stem) && /^et$/iu.test(previous?.[1]) && next[1] === '['
      && /^\[\d+(?:[,–-]\d+)*\]/u.test(right.map(row => row[1]).join(''));
  if (recognised && separate) {
    token[1] += '.';
    token[2] += '.';
    token[9] = left.pop()[9];
  }
  return recognised;
}

// A detached opening mark needs a matching close. After a quotation
// require a reporting predicate and its own subject.
function quotedBoundary(left, right) {
  const stop = left.at(-1)[1];
  if (left.length === 1 && quoteEnds.has(stop)) {
    return right.some((row, i) => i > 0 && row[1] === quoteEnds.get(stop) && row[3] === 'PUNCT');
  }
  if (!/^[”’"']$/u.test(stop) || !/^[,?!]$/u.test(left.at(-2)?.[1])
    || !left.slice(0, -1).some(row => quoteEnds.get(row[1]) === stop)) return false;
  const root = right.find(row => row[6] === '0' && reporting(row));
  return !!root && right.some(row => row[6] === root[0] && row[7] === 'nsubj')
    && !right.some(row => row[6] === root[0] && /^(?:ccomp|xcomp|advcl|conj|parataxis|mark)$/u.test(row[7]));
}

function sameSentence(left, right) {
  const stop = left.at(-1)[1], next = right[0];
  if (/^[,;:]$/u.test(stop) || /^\.{2,}$/u.test(stop) && next[3] === 'CCONJ') return true;
  if (stop === ')' && left.at(-2)?.[4] === 'LS' && left.at(-3)?.[1] === '(') return true;
  if (next[1] === '[' && /^(?:\[\d+(?:[,–-]\d+)*\])+$/u.test(right.map(row => row[1]).join(''))) return true;
  // A postposed speaker in reporting inversion can be tagged as an object.
  if (/^[?!]$/u.test(stop) && /^[a-z]/u.test(next[1]) && reporting(next)
    && right.some(word => word[6] === '1' && (word[7] === 'nsubj' || word[7] === 'obj' && word[3] === 'PROPN'))) return true;
  return joinAbbreviation(left, right) || quotedBoundary(left, right) || continuesPhrase(left, right);
}

// UDPipe sometimes restarts its word IDs inside one sentence. Only
// retag a split with evidence at the boundary. The two old dependency
// graphs are never spliced together or reused as a single parse.
function sentenceLines(conllu, source) {
  if (!source || /[\r\n]/u.test(source) || !conllu.includes('\n\n')) return conllu.split('\n');
  const parts = conllu.trimEnd().split(/\n\n+/u);
  if (parts.length === 1) return conllu.split('\n');
  if (parts.length !== 2 || /^# new(?:doc|par)/mu.test(parts[1])) throw new Error('TREE_MODEL_INPUT');
  const [left, right] = parts.map(part => part.split('\n').filter(line => !line.startsWith('#')).map((line, i) => {
    const fields = line.split('\t');
    // Never renumber across a multiword range or an empty node.
    if (fields[0] !== String(i + 1) || fields.length !== 10) throw new Error('TREE_MODEL_INPUT');
    return fields;
  }));
  if (!left.length || !right.length) throw new Error('TREE_MODEL_INPUT');
  if (!sameSentence(left, right)) throw new Error('TREE_MODEL_INPUT');
  return [...left, ...right].map((fields, i) => {
    fields[0] = String(i + 1);
    return fields.join('\t');
  });
}

// A cut-off word (e.g. "rec- record") is one spelling. The hyphen
// inside an ordinary compound, and a dash surrounded by spaces, are not.
function cutOff(stem, next) {
  if (!next || !/^\p{L}+$/u.test(stem) || /^(?:and|or|to)$/iu.test(next)) return false;
  if (/^(?:--|—)$/u.test(next)) return true;
  if (!/^\p{L}+$/u.test(next)) return false;
  const a = stem.toLowerCase(), b = next.toLowerCase();
  return a.length < b.length && b.startsWith(a)
    || /^[b-df-hj-np-tv-z]$/u.test(stem) && /^\p{Ll}/u.test(next);
}

// The standalone worker cannot import the application bundle. Match
// the prefix inventory in tree-dependency-words.ts and the negative
// contractions in tree.ts, with the source spelling verified below.
const boundPrefix = /^(?:anti|auto|bi|co|counter|de|e|ex|extra|hyper|inter|intra|macro|micro|mid|multi|non|over|post|pre|pro|pseudo|re|semi|sub|super|trans|ultra|un|under)-$/iu;
const negativeStem = /^(?:ai|am|are|ca|can|could|dare|did|do|does|had|has|have|is|may|might|must|need|ought|sha|shall|should|was|were|wo|would)$/iu;

function joinedSpelling(words, fields, after, source, offset) {
  const last = words.at(-1);
  const stem = last[1], suffix = fields[1];
  if (suffix === '-') return !fields[9].includes('SpaceAfter=No') && cutOff(stem, after?.[1]);
  if (boundPrefix.test(stem)) return /^[a-z]{2,}$/u.test(suffix) && !/^(?:and|or)$/u.test(suffix);
  if (suffix === 'nt' && fields[2] === 'not') {
    return /^(?:ADJ|NOUN|PROPN)$/u.test(last[3]) && /^[a-z]{3,}$/iu.test(stem) && !negativeStem.test(stem);
  }
  if (/^['’\x60ʼ]t$/iu.test(suffix) && stem === 'n' && last[2] === 'not') {
    const aux = words.at(-2);
    return aux?.[3] === 'AUX' && aux[9].includes('SpaceAfter=No') && negativeStem.test(aux[1])
      && source.endsWith(aux[1] + stem, offset);
  }
  // A shortened year has a temporal anchor. Quoted numbers and
  // measurements (5'10") retain their own delimiters.
  if (/^['’]$/u.test(stem) && last[3] === 'PUNCT' && fields[3] === 'NUM' && /^\d{2}$/u.test(suffix)
    && !/^['’"”]$/u.test(after?.[1])) {
    const prep = words.at(-2)?.[2];
    return /^(?:in|since|during|from|until|by|before|after)$/iu.test(prep)
      || prep === 'of' && /^(?:january|february|march|april|may|june|july|august|september|october|november|december)$/iu.test(words.at(-3)?.[1]);
  }
  if (suffix !== 's') return false;
  // A possessive determiner before a noun, or a plural measure before
  // a dimension. An actual apostrophe is never consumed here.
  if (/^it$/iu.test(stem) && fields[3] === 'AUX') return after?.[3] === 'NOUN' || after?.[3] === 'PROPN';
  return fields[4] === 'POS' && last[3] === 'NOUN' && words.at(-2)?.[3] === 'NUM' && after?.[3] === 'ADJ';
}

// Resolve a false split before tagging. Renumber plain token sequences
// only. Keep the original CoNLL-U intact for a failed graph or timeout.
function restoreSpellings(tokens, source) {
  if (!source || /[\r\n]/u.test(source)
    || !tokens.some(({ fields: f }) => /^(?:-|nt|s|['’]|['’\x60ʼ]t)$/u.test(f[1]) || boundPrefix.test(f[1]))) return;
  const words = [];
  let cursor = 0;
  for (const { fields } of tokens) {
    while (cursor < source.length && /\s/u.test(source[cursor])) cursor++;
    if (!source.startsWith(fields[1], cursor)) return;
    const last = words.at(-1);
    const adjacent = last && last[9].includes('SpaceAfter=No') && !/\s/u.test(source[cursor - 1]);
    const suffix = fields[1];
    const after = tokens[Number(fields[0])]?.fields;
    if (adjacent && joinedSpelling(words, fields, after, source, cursor)) {
      last[1] += suffix;
      if (last[2] !== 'not' && (suffix !== 's' || fields[3] === 'AUX')) last[2] = last[1].toLowerCase();
      last[9] = fields[9];
    } else words.push(fields.slice());
    cursor += suffix.length;
  }
  if (source.slice(cursor).trim()) return;
  if (words.length < tokens.length) return words.map((fields, i) => {
    fields[0] = String(i + 1);
    return fields.join('\t');
  }).join('\n');
}

export function dependencyInput(conllu, source) {
  const lines = sentenceLines(conllu, source);
  const tokens = [];
  let width = 1;
  for (const [line, text] of lines.entries()) {
    if (!/^\d+\t/u.test(text)) continue;
    const fields = text.split('\t');
    const [id, word, lemma] = fields;
    // A second sentence restarts at 1. Never join two parses silently.
    if (fields.length !== 10 || Number(id) !== tokens.length + 1 || !word || !lemma) throw new Error('TREE_MODEL_INPUT');
    const chars = Array.from(word);
    width = Math.max(width, chars.length);
    tokens.push({ fields, line, chars });
  }
  if (!tokens.length || tokens.length > 256 || width * (tokens.length + 1) > 8192) throw new Error('TREE_MODEL_SIZE');
  const restored = !lines.some(line => /^\d+[-.]/u.test(line)) && restoreSpellings(tokens, source);
  if (restored) return { ...dependencyInput(restored), resegmented: true };
  return { lines, tokens, width, resegmented: conllu.trimEnd().includes('\n\n') };
}

// A name before a parenthesis can be taken for an addressee, or a
// subject for part of the introductory modifier. Require the same
// finite predicate in both readings and an otherwise empty subject slot.
function restoreDetachedSubject(prior, rows, top, frame) {
  const root = prior[+top[0] - 1];
  if (root[6] !== '0' || root[7] !== 'root' || root[3] !== 'VERB'
    || frame.some(row => /^(?:[nc]subj|expl|cop)/u.test(row[7]))) return;
  const [subject, extra] = prior.filter(row => row[6] === top[0] && /^nsubj(?::pass)?$/u.test(row[7]));
  if (!subject || extra || +subject[0] >= +top[0]) return;
  const candidate = rows[+subject[0] - 1];
  const passive = frame.some(row => row[7] === 'aux:pass');
  if (!/^(?:NOUN|PROPN)$/u.test(candidate[3]) || passive !== (subject[7] === 'nsubj:pass')
    || rows.some(row => row[6] === subject[0] && /^(?:case|mark|cop)$/u.test(row[7]))) return;
  const gap = rows.slice(+candidate[0], +top[0] - 1);
  if (candidate[7] === 'vocative') {
    if (top[4] !== 'VBZ' || candidate[6] !== top[0] || gap[0]?.[1] !== ',' || gap.at(-1)?.[1] !== ','
      || !gap.some(row => row[7] === 'advcl' && row[6] === top[0])) return;
  } else {
    const parent = rows[+candidate[6] - 1];
    if (!/^(?:appos|conj)$/u.test(candidate[7]) || !/^(?:obl|nmod)(?::|$)/u.test(parent?.[7])
      || +parent[0] >= +candidate[0] || !rows.slice(+parent[0], +candidate[0] - 1).some(row => row[1] === ',')
      || !frame.some(row => /^(?:advcl|obl)$/u.test(row[7]) && +row[0] < +candidate[0])) return;
  }
  candidate[6] = top[0];
  candidate[7] = subject[7];
}

// Competing subjects on opposite sides of a subordinator or coordinator
// sometimes leave a finite matrix predicate buried as a noun modifier.
// Restore only the earlier clause through its verb, plus the incoming edge
// of the later one. Neither clause may depend on an unknown third root.
function reconcileMatrixSubjects(prior, rows) {
  const top = rows.find(row => row[6] === '0');
  if (!top || top[3] !== 'VERB') return;
  const frame = rows.filter(row => row[6] === top[0]);
  const subjects = frame.filter(row => /^nsubj(?::|$)/u.test(row[7]) && +row[0] < +top[0]);
  if (!subjects.length && (/^(?:VBZ|VBD|VBP)$/u.test(top[4]) || frame.some(row => row[7] === 'aux:pass'))) {
    restoreDetachedSubject(prior, rows, top, frame);
    return;
  }
  if (subjects.length !== 2 || frame.some(row => row[7] === 'cop' || row[7] === 'expl')) return;
  const [first, second] = subjects;
  const [main, extra] = prior.filter(row => row[6] === '0');
  if (!main || extra || main[3] !== 'VERB' || main[7] !== 'root' || +main[0] < +first[0]) return;
  const finite = (root, words) => /^(?:VBZ|VBP|VBD)$/u.test(root[4]) || root[5].includes('VerbForm=Fin')
    || words.some(row => row[6] === root[0] && /^(?:aux|aux:pass)$/u.test(row[7]) && /^(?:MD|VBD|VBP|VBZ)$/u.test(row[4]));
  if (!finite(main, prior) || !finite(top, frame)) return;
  const other = prior[+top[0] - 1];
  if (other[6] !== main[0] || !/^(?:ccomp|advcl|conj)$/u.test(other[7])) return;
  const boundary = frame.find(row => +row[0] > +main[0] && +row[0] < +second[0]
    && (other[7] === 'conj' ? row[7] === 'cc' : row[7] === 'mark' || row[7] === 'advmod' && row[4] === 'WRB'));
  if (!boundary || rows.slice(0, +boundary[0]).some(row => /^(?:[;:!?“”"]|—)$/u.test(row[1]))) return;
  const end = +main[0];
  const prefix = prior.slice(0, end);
  if (!prefix.some(row => row[6] === main[0] && /^(?:nsubj|csubj)(?::|$)/u.test(row[7]))
    || prefix.some(row => !/^(?:0|[1-9]\d*)$/u.test(row[6]) || +row[6] > end || row[0] === row[6])
    || rows.slice(0, end).some(row => +row[6] > end && row[6] !== top[0])
    || rows.slice(end).some(row => +row[6] <= end && row[6] !== '0' && +row[0] >= +boundary[0])) return;
  // Only reuse a connected prefix. The predicted graph remains
  // available if the previous analysis has an orphan or a cycle.
  for (const row of prefix) {
    let parent = row;
    for (let count = 0; parent[6] !== '0'; count++) {
      if (count >= end) return;
      parent = prior[+parent[6] - 1];
    }
  }
  for (const [i, row] of prefix.entries()) {
    if (row[6] !== rows[i][6] || row[7] !== rows[i][7]) rows[i].splice(3, 5, ...row.slice(3, 8));
  }
  top[6] = main[0];
  top[7] = other[7];
  for (const row of frame) {
    if (+row[0] > +top[0] && row[7] === 'punct' && /^[.!?]+$/u.test(row[1])) row[6] = main[0];
  }
}

export function dependencyResult(input, meta, { tags, scores, relations }) {
  const { lines, tokens } = input;
  const n = tokens.length + 1;
  const heads = singleRootHeads(scores, n);
  const featureNames = Object.keys(meta.feats);
  const columns = featureNames.length + 2;
  if (tags.length !== columns * tokens.length || relations.length !== n * n) throw new Error('TREE_MODEL_SIZE');
  // Decline a promotion of the opening account(s) above the sentence
  // when the original has one independent root in the body. Its entire
  // tree still has to pass the normal spelling and structure checks.
  if (!input.resegmented && tokens[0].fields[1].startsWith('@')) {
    const body = tokens.findIndex(({ fields }) => !/^@[\p{L}\p{N}_]/u.test(fields[1]));
    const root = heads.indexOf(0, 1) - 1;
    if (body > 0 && root >= 0 && root < body) {
      const prior = tokens.filter(({ fields }) => fields[6] === '0');
      if (prior.length === 1 && prior[0].fields[7] === 'root' && prior[0].fields[3] !== 'PUNCT'
        && tokens.indexOf(prior[0]) >= body) return '';
    }
  }
  const rows = [];
  for (const [index, token] of tokens.entries()) {
    const i = index + 1;
    const head = heads[i];
    const label = meta.labels[Number(relations[i * n + head])];
    if (!label || (label === 'root') !== (head === 0)) throw new Error('TREE_MODEL_HEAD');
    const offset = index * columns;
    const upos = meta.upos[Number(tags[offset])];
    const xpos = meta.xpos[Number(tags[offset + 1])];
    if (!upos || !xpos || upos.startsWith('<') || xpos.startsWith('<')) throw new Error('TREE_MODEL_TAGS');
    const features = [];
    for (const [j, key] of featureNames.entries()) {
      const id = Number(tags[offset + 2 + j]);
      if (id >= 4) features.push(key + '=' + meta.feats[key][id]);
    }
    const fields = token.fields.slice();
    fields.splice(3, 5, upos, xpos, features.join('|') || '_', String(head), label);
    rows.push(fields);
  }
  if (!input.resegmented) reconcileMatrixSubjects(tokens.map(token => token.fields), rows);
  for (const [index, token] of tokens.entries()) lines[token.line] = rows[index].join('\t');
  return lines.join('\n');
}
