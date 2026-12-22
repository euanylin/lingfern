import type { TreeForm } from './tree-diagram';

export const boardRules = 'For reviews, fixes and edits use currentBoard and the nearest inherited localTheory. Treat generationDefault, pendingAnalysis and saved preferences as separate from this tree. Check the original language, including its own word order and omitted material, independently of the reply language. Respect hidden nodes. Do not call another framework’s convention an error. Check every proposed change with its parent, siblings, heads, coindices and any affected dependents. Group all interdependent operations. Preserve the pronounced words, their order and the selected form and theory. If a change cannot satisfy these rules inside the authorized scope, explain the limitation without proposing the change.';

const chain = ' For successive movement use one unique numeric index on the pronounced head or whole moved constituent and every licensed intermediate and base occurrence. Follow the configured trace or copy notation at each site. Use separate indices for independent chains. Preserve parallel gaps and in-situ phrases. Never add an English movement step by analogy or write drawing arrows.';

export const lexicalMerge = 'Use lexical BPS. Every binary Merge has two distinct ordered children and inherits its projecting child’s word as label. Reuse the label, never the node ID. A displaced head projects its pronounced spelling. Use T[∅] or C[∅] for a licensed silent head. No unary shells, POS nodes, XP or bar labels.'+chain;

// The Worker and the external-agent path use the same wire notation.
export const treeNotation = {
  constituency:'Use phrase-structure constituents and POS nodes over unannotated words. Keep the selected clause and nominal categories. Omit bar levels.'+chain,
  xbar:'Use X-bar structure. Each XP projects its own X′, which contains the X head or a recursive X′. Attach specifiers outside X′. Include unary projections. Give each head its own surface or silent child.'+chain,
  bare:'Use binary Merge without bar levels. For lexical BPS inherit the projecting child label on every merge, with no unary shells. Otherwise use the selected category projections, including their actual heads.'+chain,
  feature:'Use phrase|HEAD word on each constituent. The head must be inherited from a child. Label lexical leaves word|POS, with the exact source spelling before the bar. Punctuation can be untagged.'+chain,
  ast:'Produce the simplified constituent tree. Keep phrase nodes and surface words, omit POS nodes, redundant unary chains and standalone punctuation. Copy punctuation in original.'+chain,
  dependency:'Use one node per surface token including punctuation. The label is the token itself. Use contiguous numeric order from 1. The root is a real token. Give each other token its dependency role and put its ID in the governor’s children. No phrase nodes or synthetic ROOT.',
  ccg:'Use CCG derivations. Label every leaf word|category and internal nodes with the resulting category. Check each slash direction and application or composition. Use X/X or X\\X for punctuation. Escape backslashes in JSON. Express extraction through categories and combinators without movement arrows, traces or copies.',
  morphology:'Put the exact word in root morph.form. Use morph.form and morph.surface for bases and realizations, morph.pos, morph.roles, morph.features and morph.operation for the evidence. Use typed links for non-linear mappings.',
} satisfies Record<Exclude<TreeForm,'tag'|'cst'>|'morphology',string>;
