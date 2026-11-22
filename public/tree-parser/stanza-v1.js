import { Tensor, graphLoader, modelJson } from './onnx-v1.js';
import { decodeStanza, stanzaInference } from './stanza-decoder-v1.js';
import { loadUDPipe } from './udpipe-runtime-v1.js';

const base = '/resources/tree-stanza-v1/';
const ptb = new Map(Object.entries({
  '(': '-LRB-', ')': '-RRB-', '[': '-LSB-', ']': '-RSB-', '{': '-LCB-', '}': '-RCB-', '"': '``',
}));
let tagger;
let model;

async function loadModel() {
  const [loadGraph, metadata] = await Promise.all([graphLoader(base), modelJson(base, 'metadata')]);
  const sessions = {};
  for (const graph of ['words', 'constituent', 'transition', 'predict', 'reduce']) sessions[graph] = await loadGraph(graph);
  return { metadata, infer: stanzaInference({ Tensor }, sessions, metadata.width) };
}

function taggedWords(conllu) {
  const rows = conllu.split('\n').filter(line => /^\d+\t/u.test(line));
  if (!rows.length || rows.length > 100) throw new Error('TREE_MODEL_INPUT');
  let inQuote = false;
  return rows.map((line, index) => {
    const [id, word, , , tag, , head, role] = line.split('\t');
    if (Number(id) !== index + 1 || !word || !tag || tag === '_' || /\s/u.test(word)) throw new Error('TREE_MODEL_TAGS');
    // UDPipe can give a standalone quotation mark a lexical POS. PTB punctuation
    // supplies the neural parser with the boundary while the leaf retains its spelling.
    if (/^[“”"]$/u.test(word)) {
      const opens = word === '“' || word === '"' && (tag === '``' || tag !== "''" && !inQuote);
      inQuote = opens;
      return [word, opens ? '``' : "''", Number(head), role];
    }
    // The checkpoint shares its two bracket POS tags across all three delimiter shapes.
    if (['(', '[', '{'].includes(word)) return [word, '-LRB-', Number(head), role];
    if ([')', ']', '}'].includes(word)) return [word, '-RRB-', Number(head), role];
    return [word, tag, Number(head), role];
  });
}

// An in-order parse can bury the matrix VP inside a subject relative. The tagger
// has already produced independent dependency heads for these same token positions.
function recoverRelativeMatrix(fragment, tagged) {
  if (fragment.label !== 'FRAG') return fragment;
  const [subject, ...tail] = fragment.children;
  if (subject?.label !== 'NP' || subject.children.length !== 2 || tail.some(part => part.label !== '.')) return fragment;
  const [antecedent, relative] = subject.children;
  if (antecedent.label !== 'NP' || relative.label !== 'SBAR' || relative.children.length !== 2) return fragment;
  const [operator, clause] = relative.children;
  const [vp] = clause.children;
  if (operator.label !== 'WHNP' || operator.children.length !== 1 || clause.label !== 'S'
    || clause.children.length !== 1 || vp.label !== 'VP' || vp.children.length !== 2) return fragment;
  const [local, matrix] = vp.children;
  if (local.label !== 'VBD' || matrix.label !== 'VP' || matrix.children[0]?.label !== 'VBD') return fragment;
  const size = node => node.children ? node.children.reduce((sum, child) => sum + size(child), 0) : 1;
  const marker = size(antecedent), main = marker + 2;
  if (tagged[marker]?.[3] !== 'nsubj' || tagged[marker][2] !== marker + 2 || tagged[marker + 1]?.[3] !== 'acl:relcl'
    || tagged[main]?.[3] !== 'root' || tagged[main][2] !== 0 || !tagged.slice(0, marker).some(row => row[3] === 'nsubj' && row[2] === main + 1)) return fragment;
  vp.children = [local];
  return { label: 'S', children: [subject, matrix, ...tail] };
}

function brackets(node) {
  if (!node.children) {
    const word = ptb.get(node.label) ?? node.label;
    return /[()[\]"]/u.test(word) ? '"' + word.replaceAll('"', '""') + '"' : word;
  }
  return '(' + node.label + ' ' + node.children.map(brackets).join(' ') + ')';
}

self.addEventListener('message', async ({ data }) => {
  try {
    if (typeof data !== 'string' || !data || data.length > 4096 || /[<>]/u.test(data)) throw new Error('TREE_MODEL_INPUT');
    const engine = await (tagger ??= loadUDPipe());
    const tagged = taggedWords(engine.parseToConllu(data));
    const { metadata, infer } = await (model ??= loadModel());
    const root = await decodeStanza(tagged, metadata, infer);
    self.postMessage(root?.children?.length === 1 ? '(S1 ' + brackets(recoverRelativeMatrix(root.children[0], tagged)) + ')' : null);
  } catch {
    self.postMessage(null);
  }
});
