// Predicate and argument boundaries for automatic English dependencies.
// Explicit imports own their heads and never enter this pass.
import { directObjectFrames, fallbackLemmas, fallbackPos } from './tree-lexicon';
import {
  adjectiveObjectVerbs, byAdjunct, isDurationNoun, isReportingVerb, licensesFiniteExtraposition,
  namingPredicate, personalTitle, propositionalNoun, purposeActions, purposeInfinitive, selectsFiniteClause,
  selectsInfinitive, takesDoubleObject, takesObjectControl, takesRecipientClause,
} from './tree-forms';
import type { ModelDependencyRow } from './tree-udpipe';
import { pairedMarks } from './tree-punctuation';

type Children = ModelDependencyRow[][];

function finitePredicate(head: ModelDependencyRow, frame: ModelDependencyRow[]) {
  return /^(?:VBD|VBZ|VBP)$/u.test(head.tag)
    || frame.some(row => /^(?:cop|aux)(?::pass)?$/u.test(row.role) && /^(?:VBD|VBZ|VBP|MD)$/u.test(row.tag));
}

// A noun with an explicit subject, but no copula, cannot support a
// perfect auxiliary. Conversely existential be heads its own clause.
function recoverNominalHeads(rows: ModelDependencyRow[]) {
  for (const verb of rows) {
    const existential = verb.role === 'cop' && verb.lemma === 'be';
    if (!existential && !(verb.role === 'aux' && verb.lemma === 'have' && /^(?:has|have|had)$/iu.test(verb.word))) continue;
    const noun = rows[verb.head - 1];
    if (noun.index <= verb.index || !/^(?:NOUN|PROPN|PRON|NUM)$/u.test(noun.pos)
      || !/^(?:root|ccomp|acl|acl:relcl|advcl|conj|parataxis)$/u.test(noun.role)) continue;
    const frame = rows.filter(child => child.head === noun.index);
    const subjects = frame.filter(child => /^(?:nsubj|csubj|expl)(?::|$)/u.test(child.role));
    if (subjects.length !== 1 || subjects[0].index >= verb.index
      || frame.some(child => child !== verb && /^(?:cop|aux:pass|case|obj|iobj|xcomp|ccomp)$/u.test(child.role))) continue;
    const [subject] = subjects;
    if (existential) {
      if (!/^(?:nsubj|expl)$/u.test(subject.role) || subject.tag !== 'EX' || !/^there$/iu.test(subject.word)) continue;
      subject.role = 'expl';
    } else if (subject.role !== 'nsubj' || subject.tag === 'EX' || !/^(?:VBZ|VBP|VBD)$/u.test(verb.tag)
      || rows.slice(verb.index, noun.index - 1).some(row => row.pos === 'VERB' || row.pos === 'AUX')
      || !frame.some(child => child.index > verb.index && child.index < noun.index && /^(?:det|nmod:poss)$/u.test(child.role))
      || frame.some(child => child.role === 'aux' && child !== verb)) continue;
    verb.head = noun.head;
    verb.role = noun.role;
    verb.pos = 'VERB';
    noun.head = verb.index;
    noun.role = existential ? 'nsubj' : 'obj';
    for (const child of frame) {
      if (child === verb) continue;
      if (child === subject || child.index < verb.index && /^(?:mark|aux|advcl|cc|advmod|obl|discourse)/u.test(child.role)
        || child.role === 'advmod' && child.lemma === 'not'
        || child.role === 'punct' && (child.index < verb.index || /^[.!?:]+$/u.test(child.word))
        || child.role === 'parataxis' || child.role === 'conj' && rows.some(part =>
          part.head === child.index && /^(?:nsubj|csubj|expl)/u.test(part.role))) child.head = verb.index;
    }
  }
}

// A fronted finite clause precedes another independent finite predicate.
// Exclude inversion, true coordination, copular content clauses and quotes.
function recoverFrontedClause(rows: ModelDependencyRow[]) {
  const first = rows.find(row => row.role === 'root');
  const marker = rows.find(row => row.pos !== 'PUNCT' && row.role !== 'cc');
  if (!first || !marker || marker.head !== first.index || marker.index >= first.index || first.pos !== 'VERB'
    || !(marker.role === 'mark' && /^(?:that|when|whenever|if|before|after|until|while|since|though|although|unless|once)$/iu.test(marker.word)
      || marker.role === 'advmod' && /^(?:when|whenever)$/iu.test(marker.word))) return;
  const subjectClause = marker.role === 'mark' && /^that$/iu.test(marker.word);
  const frame = rows.filter(row => row.head === first.index);
  const subjects = (parts: ModelDependencyRow[]) => parts.filter(row => /^(?:nsubj|csubj|expl)/u.test(row.role));
  const [subject, extra] = subjects(frame);
  if (!subject || extra || subject.index <= marker.index || subject.index >= first.index
    || !finitePredicate(first, frame) || frame.some(row => row.role === 'cop' || row.role.startsWith('aux') && row.index < subject.index)) return;
  const candidates = frame.filter(row => row.index > first.index
    && (subjectClause ? row.role === 'ccomp' : /^(?:conj|parataxis)$/u.test(row.role)));
  if (candidates.length !== 1) return;
  const [main] = candidates;
  const following = rows.filter(row => row.head === main.index);
  const [other, more] = subjects(following);
  if (!finitePredicate(main, following) || more || following.some(row => /^(?:mark|cc)$/u.test(row.role))
    || (subjectClause ? !!other : !other || other.index <= first.index || other.index >= main.index)
    || rows.some(row => row.pos === 'PUNCT' && /[?!:;“”"—]/u.test(row.word))) return;
  first.head = main.index;
  first.role = !subjectClause ? 'advcl' : following.some(row => row.role === 'aux:pass') ? 'csubj:pass' : 'csubj';
  main.head = 0;
  main.role = 'root';
  for (const child of frame) {
    if (child.role === 'punct' && child.index > main.index && /^[.]+$/u.test(child.word)
      || child.role === 'cc' && child.index < marker.index) child.head = main.index;
  }
  const comma = other && rows[other.index - 2];
  if (comma?.word === ',' && comma.role === 'punct' && comma.head === main.index) comma.head = first.index;
}

// Naming verbs take an object and a predicative name. A fronted
// “what” asks for the name; a relative can extract the referent.
function refineNamingFrame(rows: ModelDependencyRow[], head: ModelDependencyRow, children: Children) {
  const frame = children[head.index];
  if (head.pos !== 'VERB' || !namingPredicate.test(head.word.toLowerCase())
    || frame.some(row => /^(?:ccomp|xcomp|aux:pass|nsubj:pass|compound:prt)$/u.test(row.role))) return;
  const pair = frame.filter(row => /^(?:obj|iobj)$/u.test(row.role));
  if (pair.length !== 2) return;
  const [first, last] = pair;
  if (head.index > last.index || last.role !== 'obj' || isDurationNoun(last.lemma)
    || !/^(?:NOUN|PRON|PROPN|NUM)$/u.test(last.pos)
    || rows.slice(first.index, last.index - 1).some(row => row.role === 'cc' || /^(?:,|:|;|—)$/u.test(row.word))
    || pair.some(row => children[row.index].some(child => /^(?:case|cop|aux|mark)$/u.test(child.role)))) return;
  // The first NP can be a beneficiary (e.g. “call them a taxi”).
  // Only override an indirect object for a proper name.
  if (first.role === 'iobj' && last.pos !== 'PROPN') return;
  const fronted = first.index < head.index && first.lemma.toLowerCase() === 'what' && first.tag === 'WP';
  if (fronted && !frame.some(row => row.role === 'aux' && frame.some(subject => subject.role === 'nsubj' && subject.index > row.index))) return;
  if (last.pos === 'PRON' && children[last.index].some(row => row.role.startsWith('acl'))) return;
  // A quoted label can precede its referent if the latter contains a clause.
  const shifted = children[first.index].some(row => row.tag === '``')
    && children[first.index].some(row => row.tag === "''")
    && children[last.index].some(row => /^acl(?::|$)/u.test(row.role));
  first.role = fronted || shifted ? 'xcomp' : 'obj';
  last.role = fronted || shifted ? 'obj' : 'xcomp';
}

// A copular nominal with an overt subject can itself have a modifying
// clause. Resolve this before converting an extraposed subject's “it”.
function refinePostnominalClause(head: ModelDependencyRow, children: Children) {
  if (head.pos !== 'NOUN') return;
  const frame = children[head.index];
  if (!frame.some(row => row.role === 'cop') || frame.some(row => row.role === 'expl')) return;
  const subject = frame.find(row => row.role === 'nsubj' && row.index < head.index);
  const clause = frame.find(row => row.role === 'csubj' && row.index > head.index);
  if (!subject || !clause) return;
  const embedded = children[clause.index];
  const marks = embedded.filter(row => row.role === 'mark');
  if (marks.length !== 1) return;
  const [marker] = marks;
  const it = subject.lemma.toLowerCase() === 'it';
  if (marker.lemma === 'to' && clause.tag === 'VB' && !embedded.some(row => /^(?:[nc]subj|expl)/u.test(row.role))) {
    if (!it || frame.some(row => row.role === 'nmod' && row.index < marker.index
      && children[row.index].some(prep => prep.role === 'case' && prep.lemma === 'for'))) clause.role = 'acl';
    return;
  }
  if (it || propositionalNoun.test(head.lemma) || marker.lemma !== 'that' || !embedded.some(row => row.role === 'nsubj')
    || embedded.some(row => /^(?:obj|xcomp|ccomp|iobj|cop|aux:pass)$/u.test(row.role))) return;
  clause.role = 'acl:relcl';
  if (!embedded.some(row => row.role === 'compound:prt')) marker.role = 'obj';
}

// Restrict corrections to productive control frames. Instrumental
// objects and purpose markers differ from controllers.
function refineInfinitiveFrame(rows: ModelDependencyRow[], row: ModelDependencyRow, head: ModelDependencyRow, children: Children) {
  if (row.role !== 'advcl' || row.tag !== 'VB' || head.pos !== 'VERB' || row.index <= head.index) return;
  const marks = children[row.index].filter(part => part.role === 'mark');
  if (marks.length !== 1 || marks[0].lemma !== 'to' || marks[0].index <= head.index
    || children[row.index].some(part => /^(?:[nc]subj|expl)/u.test(part.role))
    || rows.slice(head.index, marks[0].index - 1).some(part => /^(?:punct|cc|mark)$/u.test(part.role))) return;
  const frame = children[head.index];
  if (frame.some(part => /^(?:xcomp|ccomp)$/u.test(part.role))) return;
  const objects = frame.filter(part => /^(?:obj|iobj)$/u.test(part.role));
  if (objects.length === 1 && objects[0].index > head.index && objects[0].index < marks[0].index
    && !frame.some(part => part.index > objects[0].index && part.index < marks[0].index && /^obl(?::|$)/u.test(part.role))
    && (takesObjectControl(head.lemma) && !/^(?:get|hire|ask|order)$/u.test(head.lemma)
      || /^(?:authori[sz]e|command|compel|direct|entitle|instruct|oblige|permit)$/u.test(head.lemma))) row.role = 'xcomp';
  if (!objects.length && head.tag !== 'VBN' && marks[0].index === head.index + 1
    && (selectsInfinitive(head.lemma) || head.lemma === 'serve')) row.role = 'xcomp';
  if (!objects.length && head.lemma === 'call' && frame.some(part => part.role === 'obl' && part.index < marks[0].index
    && children[part.index].some(prep => prep.role === 'case' && /^(?:on|upon)$/u.test(prep.lemma)))) row.role = 'xcomp';
}

// A single uninterrupted quotation before a reporting verb fills one
// content slot. A second independent statement belongs inside the quote.
function refineQuotedSequence(rows: ModelDependencyRow[], head: ModelDependencyRow, children: Children) {
  if (head.role !== 'root' || head.pos !== 'VERB' || !/^["“‘]$/u.test(rows[0].word) || !isReportingVerb(head.lemma)) return;
  const close = rows.find(row => row.index > 1 && row.word === pairedMarks.get(rows[0].word));
  if (!close || close.index >= head.index || rows.slice(1).some(row => row !== close && /^["“”‘’]$/u.test(row.word))) return;
  const report = children[head.index];
  const clauses = report.filter(row => row.role === 'ccomp');
  // A quoted answer can consist of a single phrase, e.g.
  // “At noon,” she replied. The time is part of the answer.
  if (!clauses.length && /^[,!?]$/u.test(rows[close.index - 2]?.word)
    && report.some(row => row.index > close.index && row.role === 'nsubj')) {
    const parts = report.filter(row => row.index < close.index && row.role !== 'punct');
    if (parts.length === 1 && /^(?:obj|obl|advmod)$/u.test(parts[0].role)
      && !report.some(row => row.index > close.index && /^(?:obj|xcomp|parataxis)$/u.test(row.role))) parts[0].role = 'ccomp';
    return;
  }
  if (clauses.length !== 2) return;
  const [first, second] = clauses;
  if (close.index <= second.index) return;
  const frame = children[second.index];
  const subject = frame.find(row => row.role === 'nsubj');
  if (!subject || subject.index >= second.index || !finitePredicate(second, frame)
    || !rows.slice(first.index, subject.index - 1).some(row => /^(?:,|;|—|--)$/u.test(row.word))) return;
  if (first.pos === 'INTJ' && first.index === 2 && rows[first.index]?.word === ','
    && children[first.index].every(part => part.role === 'punct')) {
    first.head = second.index;
    first.role = 'discourse';
    return;
  }
  if (!finitePredicate(first, children[first.index]) || !children[first.index].some(row => row.role === 'nsubj')
    || frame.some(row => /^(?:mark|cc)$/u.test(row.role))) return;
  second.head = first.index;
  second.role = 'parataxis';
}

// A postverbal quote supplies the missing content of a report. A comma
// after a progressive verb of thought can introduce the same reading.
// Preserve an interrupted quote or a second independent utterance.
function refineReportedContent(rows: ModelDependencyRow[], row: ModelDependencyRow, head: ModelDependencyRow, children: Children) {
  if (row.role !== 'parataxis' || head.role !== 'root' || head.pos !== 'VERB' || row.index <= head.index) return;
  const frame = children[head.index], clause = children[row.index];
  if (frame.some(part => /^(?:ccomp|xcomp|obj|aux:pass)$/u.test(part.role))
    || !clause.some(part => part.role === 'nsubj' && part.index < row.index)
    || clause.some(part => /^(?:mark|cc)$/u.test(part.role))) return;
  const start = head.index + Number(frame.some(part => part.role === 'iobj' && part.index === head.index + 1));
  if (rows[start]?.word !== ',' || rows.slice(start, row.index - 1).some(part => /[.?!;:—”]/u.test(part.word))) return;
  const speech = isReportingVerb(head.lemma) && /^["“‘]$/u.test(rows[start + 1]?.word);
  const thought = head.tag === 'VBG' && /^(?:think|wonder|imagine|suppose|suspect|reckon)$/u.test(head.lemma)
    && frame.some(part => part.role === 'aux' && part.lemma === 'be') && frame.some(part => part.role === 'nsubj');
  if (speech || thought) row.role = 'ccomp';
}

// Strongly punctuated supplements are separate clauses when the
// matrix predicate is already saturated. Preserve reporting frames.
function refineClauseBoundary(rows: ModelDependencyRow[], row: ModelDependencyRow, head: ModelDependencyRow, children: Children) {
  if (row.index < head.index || !/^(?:ccomp|csubj)$/u.test(row.role)) return;
  const frame = children[head.index], clause = children[row.index];
  if (clause.some(part => /^(?:mark|cc)$/u.test(part.role))) return;
  const stop = clause.find(part => part.role === 'punct' && part.index > head.index && part.index < row.index && /^[:;]$/u.test(part.word));
  if (!stop || rows.slice(stop.index, row.index - 1).some(part => /^["'“‘]$/u.test(part.word))) return;
  const independent = clause.some(part => part.role === 'nsubj' && part.index > stop.index) && finitePredicate(row, clause);
  if (row.role === 'ccomp') {
    if (independent && stop.word === ';' && frame.some(part => part.role === 'ccomp' && part.index < stop.index)) {
      row.role = 'parataxis';
      return;
    }
    if (head.pos !== 'VERB' || isReportingVerb(head.lemma) || takesRecipientClause(head.lemma) || selectsFiniteClause(head.lemma)) return;
    if (frame.some(part => /^(?:obj|nsubj:pass)$/u.test(part.role) && part.index < stop.index)) row.role = 'parataxis';
  } else if (head.pos === 'ADJ' && independent && frame.some(part => part.role === 'cop')) {
    const it = frame.find(part => part.role === 'expl' && part.lemma.toLowerCase() === 'it');
    if (it) { it.role = 'nsubj'; row.role = 'parataxis'; }
  }
}

// A finite that-clause can be separated from its predicate by an
// intervening modifier. Keep degree-result clauses distinct.
function refineExtraposedClause(row: ModelDependencyRow, head: ModelDependencyRow, children: Children) {
  if (row.role !== 'advcl' || row.index < head.index || !/^(?:ADJ|NOUN)$/u.test(head.pos)) return;
  const frame = children[head.index], clause = children[row.index];
  if (!frame.some(part => part.role === 'expl' && part.lemma.toLowerCase() === 'it')
    || !frame.some(part => part.role === 'cop') || frame.some(part => /^(?:so|enough)$/u.test(part.lemma))) return;
  if (head.pos === 'ADJ' ? !licensesFiniteExtraposition(head.lemma) : !frame.some(part => part.role === 'nmod:poss')) return;
  const marks = clause.filter(part => part.role === 'mark');
  if (marks.length === 1 && marks[0].lemma === 'that' && clause.some(part => /^nsubj(?::pass)?$/u.test(part.role))) row.role = 'csubj';
}

// An overtly transitive gerund or a coordinated gerund phrase can
// occupy the subject slot of a finite predicate.
function refineGerundSubject(rows: ModelDependencyRow[], row: ModelDependencyRow, head: ModelDependencyRow, children: Children) {
  if (row.index > head.index || !/ing$/iu.test(row.word)) return;
  const frame = children[head.index], phrase = children[row.index];
  if (phrase.some(part => /^(?:det|nmod:poss|mark|[nc]subj|aux)(?::|$)/u.test(part.role))) return;
  if (row.role === 'advcl' && row.tag === 'VBG' && /^(?:VBP|VBZ|VBD)$/u.test(head.tag)
    && !frame.some(part => /^(?:expl|[nc]subj)(?::|$)/u.test(part.role))
    && phrase.some(part => part.role === 'obj' && part.index < head.index)
    && !rows.slice(row.index, head.index - 1).some(part => part.role === 'punct' && /^(?:,|;|:|—)$/u.test(part.word))) row.role = 'csubj';
  if (row.role === 'nsubj' && fallbackPos(row.word.toLowerCase())?.some(([tag]) => tag === 'verb')
    && phrase.some(part => part.role === 'conj' && part.tag === 'VBG'
    && children[part.index].some(child => child.role === 'obj' && child.index < head.index))) row.role = 'csubj';
}

// An object after a resultative predicate can carry a secondary
// predication. A marked relative remains a nominal modifier.
function refineObjectParticiple(rows: ModelDependencyRow[], row: ModelDependencyRow, head: ModelDependencyRow, children: Children) {
  if (row.role !== 'acl' || row.tag !== 'VBN' || head.role !== 'obj' || row.index !== head.index + 1) return;
  const verb = rows[head.head - 1];
  if (!verb || !/^(?:keep|leave)$/u.test(verb.lemma) || verb.index > head.index
    || verb.tag !== 'VB' || verb.role !== 'root'
    || children[verb.index].some(part => /^(?:[nc]subj|aux)(?::|$)/u.test(part.role))
    || rows.slice(verb.index, head.index - 1).some(part => /^(?:mark|cc|punct|aux|[nc]subj)(?::|$)/u.test(part.role))
    || children[verb.index].some(part => /^(?:xcomp|ccomp)$/u.test(part.role))
    || children[row.index].some(part => /^(?:mark|aux|[nc]subj|punct|obl:agent|obl:unmarked|obl:tmod)(?::|$)/u.test(part.role)
      || part.role === 'obl' && children[part.index].some(prep => prep.role === 'case' && prep.lemma === 'by'))) return;
  row.head = head.head;
  row.role = 'xcomp';
}

// Reuse the chart's purposive-action frames. Require the lower verb
// to have an argument of its own, protecting nominal destinations.
function refinePurposeClause(row: ModelDependencyRow, head: ModelDependencyRow, children: Children) {
  if (row.role !== 'xcomp' || row.index < head.index || head.pos !== 'VERB' || row.pos !== 'VERB') return;
  const frame = children[head.index], clause = children[row.index];
  if (frame.some(part => /^(?:obj|iobj)$/u.test(part.role))
    || clause.some(part => /^(?:[nc]subj|expl)(?::|$)/u.test(part.role))) return;
  if (row.tag === 'VB' && !/^\p{Lu}/u.test(row.word) && (purposeActions.has(head.lemma) || purposeInfinitive(head.lemma))
    && clause.some(part => part.role === 'obj')
    && clause.some(part => part.role === 'mark' && part.lemma === 'to' && part.index === row.index - 1)
    && !frame.some(part => part.role === 'aux:pass' && /^(?:drive|move)$/u.test(head.lemma))) row.role = 'advcl';
  if (row.tag === 'VBG' && /^(?:go|come)$/u.test(head.lemma)
    && frame.some(part => part.role === 'compound:prt' && /^(?:in|out|up|down|back|away)$/u.test(part.lemma)
      && part.index > head.index && part.index < row.index)
    && clause.some(part => /^(?:obj|obl)$/u.test(part.role))) row.role = 'advcl';
}

// A plain finite object-control frame has one overt controller
// and a subjectless infinitive. Preserve recipients, double objects
// and frames with a competing subject or a relative gap.
function refineController(row: ModelDependencyRow, head: ModelDependencyRow, children: Children) {
  if (row.role !== 'iobj' || row.index < head.index || head.pos !== 'VERB'
    || !/^(?:VBP|VBZ|VBD)$/u.test(head.tag) || !takesObjectControl(head.lemma)
    || takesRecipientClause(head.lemma) || takesDoubleObject(head.lemma)) return;
  const frame = children[head.index];
  const subjects = frame.filter(part => part.role === 'nsubj');
  if (subjects.length !== 1 || subjects[0].index > head.index || /^W/u.test(subjects[0].tag)
    || frame.some(part => part !== row && /^(?:i?obj|csubj|ccomp|expl|aux)(?::|$)/u.test(part.role))) return;
  const complements = frame.filter(part => part.role === 'xcomp');
  if (complements.length !== 1 || complements[0].tag !== 'VB') return;
  const clause = children[complements[0].index];
  if (clause.some(part => part.role === 'mark' && part.lemma === 'to' && part.index > row.index)
    && !clause.some(part => /^(?:[nc]subj|expl)(?::|$)/u.test(part.role))) row.role = 'obj';
}

// A temporal adjunct does not fill the object slot. A frequency
// word is nominal only with supporting nominal structure.
function refineTimeArgument(row: ModelDependencyRow, head: ModelDependencyRow, children: Children) {
  if (head.pos !== 'VERB' || row.index < head.index) return;
  if (row.role === 'obj' && row.pos === 'ADJ' && !children[row.index].length && /ly$/iu.test(row.word)) {
    const word = row.word.toLowerCase();
    const unit = word.replace(/ily$/u, 'y').replace(/ly$/u, '');
    if (isDurationNoun(unit) && fallbackPos(word)?.some(([tag]) => tag === 'adverb')) row.role = 'advmod';
  }
  if (row.role !== 'iobj' || row.pos !== 'PRON' || takesRecipientClause(head.lemma)
    || !directObjectFrames.has(head.lemma)) return;
  const frame = children[head.index];
  if (frame.some(part => part !== row && /^(?:i?obj|xcomp|ccomp|parataxis)$/u.test(part.role))) return;
  if (frame.some(part => part.index > row.index && /^(?:obl:unmarked|obl:tmod)$/u.test(part.role)
    && part.lemma === 'time' && children[part.index].some(mod =>
      mod.role === 'nummod' && part.tag === 'NNS' && !takesDoubleObject(head.lemma) || /^(?:last|next|this|every)$/u.test(mod.lemma)))) row.role = 'obj';
}

// Retain the dummy subject in an extraposition or a cleft. A selected
// control infinitive, comparison or nominal modifier can instead
// supply positive evidence for a referential subject.
function refineReferentialIt(head: ModelDependencyRow, children: Children) {
  const frame = children[head.index];
  const it = frame.find(row => row.role === 'expl' && row.index < head.index && row.word.toLowerCase() === 'it');
  if (!it || frame.some(row => /^(?:[nc]subj|ccomp|advcl:relcl|aux:pass)(?::|$)/u.test(row.role))) return;
  if (head.pos === 'VERB') {
    const control = selectsInfinitive(head.lemma) && !/^(?:begin|start|seem|tend|continue|threaten)$/u.test(head.lemma)
      && frame.some(row => row.role === 'xcomp' && row.tag === 'VB'
        && children[row.index].some(mark => mark.role === 'mark' && mark.lemma === 'to'));
    const comparison = frame.some(row => row.role === 'obl' && row.pos === 'NOUN'
      && children[row.index].some(part => part.role === 'case' && part.lemma === 'like')
      && children[row.index].some(part => part.role === 'det'));
    if (control || comparison) it.role = 'nsubj';
    return;
  }
  if (!frame.some(row => row.role === 'cop') || frame.some(row => row.role === 'xcomp')) return;
  if (head.pos === 'ADJ' && frame.some(row => row.role === 'advmod' && row.lemma === 'as')
    && frame.some(row => row.role === 'advcl' && children[row.index].some(mark => mark.lemma === 'as' && mark.role === 'mark'))) it.role = 'nsubj';
  if (head.pos === 'NOUN' && !propositionalNoun.test(head.lemma) && !isDurationNoun(head.lemma)
    && frame.some(row => row.role === 'det') && frame.some(row => row.role === 'acl' && row.tag === 'VBN'
      && !children[row.index].some(mark => mark.role === 'mark' && mark.lemma === 'that'))) it.role = 'nsubj';
}

// Only a plausible agent supports reinterpreting a participial adjective
// as a passive. An ordinary location, deadline or measure is insufficient.
function refineAgentivePassive(head: ModelDependencyRow, children: Children) {
  if (head.pos !== 'ADJ' || !/(?:ed|en)$/iu.test(head.word)) return;
  const word = head.word.toLowerCase();
  if (!fallbackLemmas(word, 'verb').length || !fallbackPos(word)?.some(([tag]) => tag === 'verb')) return;
  const frame = children[head.index];
  const copula = frame.find(row => row.role === 'cop' && row.lemma === 'be');
  const subject = frame.find(row => row.role === 'nsubj');
  if (!copula || !subject || frame.some(row => /^(?:expl|csubj|aux:pass|obj)$/u.test(row.role))) return;
  if (!frame.some(row => row.index > head.index && row.role === 'obl' && /^(?:NOUN|PROPN|PRON)$/u.test(row.pos)
    && !byAdjunct(row.lemma.toLowerCase()) && children[row.index].some(mark => mark.role === 'case' && mark.lemma === 'by'))) return;
  head.pos = 'VERB';
  head.tag = 'VBN';
  copula.role = 'aux:pass';
  subject.role = 'nsubj:pass';
}

// In a passive such as "the door was found open", the adjective
// describes the subject. Leave ambiguous adverbs such as "late" alone.
function refinePassiveComplement(row: ModelDependencyRow, head: ModelDependencyRow, children: Children) {
  if (row.role !== 'advmod' || row.index !== head.index + 1 || head.tag !== 'VBN'
    || !adjectiveObjectVerbs.has(head.lemma) || !/^(?:ADV|ADJ)$/u.test(row.pos)) return;
  const frame = children[head.index];
  if (!frame.some(part => part.role === 'nsubj:pass') || !frame.some(part => part.role === 'aux:pass')
    || frame.some(part => /^(?:obj|iobj|ccomp|xcomp)$/u.test(part.role))
    || children[row.index].some(part => /^(?:case|mark|cop)$/u.test(part.role))) return;
  const readings = new Map(fallbackPos(row.word.toLowerCase()));
  if (readings.has('adjective') && !readings.has('adverb')) row.role = 'xcomp';
}

// Two ordinary subjects often signal a detached topic, a speaker's
// attribution or an apposition. An outer subject belongs to a different
// clause and must survive. Require local punctuation and role evidence.
function refineDoubleSubject(rows: ModelDependencyRow[], head: ModelDependencyRow, children: Children) {
  if (head.role !== 'root') return;
  const frame = children[head.index];
  const subjects = frame.filter(row => /^(?:[nc]subj|expl)(?::|$)/u.test(row.role));
  if (subjects.length !== 2 || !subjects.every(row => row.role === 'nsubj')) return;
  const [first, last] = subjects;
  if (first.index > head.index || !/^(?:PROPN|NOUN|NUM)$/u.test(first.pos)) return;
  const between = rows.slice(first.index, last.index - 1);
  if (!between.some(row => /^[,?!]$/u.test(row.word)) || between.some(row => row.role === 'cop')) return;

  // A fronted fragment of direct speech precedes an inverted reporting
  // verb and its overt subject. Keep an explicit object or quote intact.
  if (last.index > head.index) {
    if (head.pos === 'VERB' && isReportingVerb(head.lemma) && /^(?:NOUN|PROPN)$/u.test(last.pos)
      && /^[,?!]$/u.test(rows[head.index - 2]?.word)
      && !frame.some(row => /^(?:ccomp|parataxis|obj|iobj|aux|cc)$/u.test(row.role))) first.role = 'ccomp';
    return;
  }
  if (between.some(row => /^(?:;|:|—)$/u.test(row.word))) return;
  const stop = frame.find(row => row.index > last.index && row.index < head.index && /^(?:aux|cop)(?::|$)/u.test(row.role)) ?? head;
  const followsComma = rows[stop.index - 2]?.word === ',';
  const introduces = (row: ModelDependencyRow) => children[row.index].some(part => part.role === 'det');
  if (followsComma && /^(?:NOUN|NUM)$/u.test(last.pos) && rows[first.index]?.word === ','
    && (introduces(last) || last.tag === 'CD') && !children[last.index].some(row => /^(?:cc|case|mark)$/u.test(row.role))) {
    last.head = first.index;
    last.role = 'appos';
    return;
  }
  if (rows[last.index - 2]?.word !== ',' || !/^(?:I|we|he|she|they|it|you)$/iu.test(last.word)
    || last.tag !== 'PRP' || followsComma) return;
  const parts = children[first.index];
  if (personalTitle.test(first.word.toLowerCase()) && !introduces(first)
    || /^(?:honou?rs?|majesty)$/iu.test(first.word) && parts.some(row => row.role === 'nmod:poss' && /^your$/iu.test(row.word))) {
    first.role = 'vocative';
    return;
  }
  const initial = frame.find(row => row.role === 'advcl' && row.index < first.index);
  if (initial) {
    // Match parallel objects of a leading subordinate clause. The subject
    // immediately after the final comma belongs to the matrix predicate.
    const object = children[initial.index].find(row => row.role === 'obj' && row.index < first.index);
    if (object && rows[object.index]?.word === ',' && introduces(object) && introduces(first)
      && children[object.index].some(a => a.role === 'amod' && parts.some(b => b.role === 'amod' && b.lemma === a.lemma))) {
      first.head = object.index;
      first.role = 'conj';
    }
    return;
  }
  if (last.word.toLowerCase() === 'it' && introduces(first)
    || last.word.toLowerCase() === 'we' && parts.some(row => row.role === 'conj' && /^i$/iu.test(row.word))) {
    first.role = 'dislocated';
  }
}

// Change predicate heads before inspecting their dependents. Role-only
// adjustments share one index. A resultative can then move to its verb.
export function refineModelClauses(rows: ModelDependencyRow[]) {
  recoverNominalHeads(rows);
  recoverFrontedClause(rows);
  const children: Children = Array.from({ length: rows.length + 1 }, () => []);
  for (const row of rows) children[row.head].push(row);
  for (const head of rows) {
    refineNamingFrame(rows, head, children);
    refinePostnominalClause(head, children);
    refineReferentialIt(head, children);
    refineAgentivePassive(head, children);
    refineDoubleSubject(rows, head, children);
    refineQuotedSequence(rows, head, children);
  }
  for (const row of rows) {
    const head = rows[row.head - 1];
    if (!head) continue;
    refineTimeArgument(row, head, children);
    refinePassiveComplement(row, head, children);
    refineController(row, head, children);
    refinePurposeClause(row, head, children);
    refineInfinitiveFrame(rows, row, head, children);
    refineReportedContent(rows, row, head, children);
    refineClauseBoundary(rows, row, head, children);
    refineExtraposedClause(row, head, children);
    refineGerundSubject(rows, row, head, children);
    refineObjectParticiple(rows, row, head, children);
  }
}
