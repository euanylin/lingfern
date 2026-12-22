import { orderedDependencyNodes, type TreeDiagram } from './tree-diagram';
import { ccgStep } from './tree-forms';
import { columnArrow, isTraceLabel, movementPairs, movementPositions, withoutIndex, writtenGapSuffix } from './tree-movement';
import { isPunctuation } from './tree-punctuation';
import { headDirection, localTheories, needsEmbeddedCP, projections, type MorphologyTheory, type SyntaxTheory, type TreeTheory } from './tree-theory';
import { copyLabel, lowerCopy, silentNode } from './tree-validation';

type Node = TreeDiagram['nodes'][number];
const category = (node:Node) => withoutIndex(node.label).split('|')[0].replace(/(?:⁰|\^0)$/u,'').replace(/(?<=\p{L})'$/u,'′');
const issue = (node:Node, rule:string) => 'Node '+node.id+' — '+rule;
export const clauseCategory = /^(?:S|SQ|SINV|TP|IP)$/u;
const phrase = /^(?:[NDVPACITv]|Adv|Conj|Voice|Neg|Asp|Mod|Agr|Num|Deg|Poss|Pred)P$/u;
const prime = /^[a-zA-Z]+′$/u;
export const placeholderCategory = /^(?:ROOT|TOP|X)$/u;
const modifier = /^(?:Neg|Asp|Mod|Agr|Voice)(?:P|′)?$/u;
const subjectPhrase = /^(?:NP|DP|ConjP)$/u;
const predicateChild = (nodes:Node[]) => nodes.find(n=>/^(?:VP|vP)$/u.test(category(n))) ??
  nodes.find(n=>modifier.test(category(n)) && (/[P′]$/u.test(category(n)) || n.children.length>1));

// Pure checks on a complete graph. Never rebuild an existing tree just to
// validate a proposed edit, especially when only a subtree is writable.
export function syntaxIssue(tree:TreeDiagram, selected:SyntaxTheory, before?:TreeDiagram) {
  const map = new Map(tree.nodes.map(node=>[node.id,node]));
  const overrides = localTheories(tree);
  const theoryAt = (node:Node)=>{
    const local=overrides.get(node.id);
    return local?.mode==='syntax' ? local : selected;
  };
  const parent = new Map(tree.nodes.flatMap(node=>node.children.map(id=>[id,node] as const)));
  const oldParent = before && new Map(before.nodes.flatMap(node=>node.children.map(id=>[id,node] as const)));
  const parts = (node:Node)=>node.children.map(id=>map.get(id)!).filter(child=>!isPunctuation(category(child)));
  const root = map.get(tree.root)!;
  const global=theoryAt(root);
  const language = tree.analysis?.language ?? 'en';
  const original=tree.analysis?.original ?? '';
  const word = (node:Node)=>node.children.length===1 ? map.get(node.children[0])! : node;
  const silent = (node:Node)=>silentNode(word(node),node);
  const pairs = movementPairs(tree.nodes,tree.root,{bare:global.lexical});
  const moved = new Map(pairs.map(p=>[p.trace,map.get(p.antecedent)!]));
  const copies = new Map<string,string>();
  const inside = (id:string,container:Node)=>{
    for (let n=parent.get(id); n; n=parent.get(n.id)) if (n===container) return true;
    return false;
  };
  // A gap inside an argument or another finite clause cannot stand in for
  // the subject. Allow a wrapped trace, passive objects and raising to TP/IP.
  const subjectPosition = (trace:string,domain:Node)=>{
    let site=parent.get(trace);
    if (site?.children.length===1 && subjectPhrase.test(category(site))) site=parent.get(site.id);
    for (let n=site;n;n=parent.get(n.id)) {
      if (n===domain) return true;
      const tag=category(n);
      if (n===site && /^(?:TP|IP)$/u.test(tag)) continue;
      // A shared passive argument can occur within each verbal
      // conjunct. Do not cross nominal or clausal coordinations.
      if (/^Conj(?:P|′)?$/u.test(tag) && parts(n).some(part=>/^(?:v|V|Voice)P$/u.test(category(part)))) continue;
      if (!modifier.test(tag) && !/^(?:V|v|Pred)(?:P|′)?$/u.test(tag)) return false;
    }
    return false;
  };
  // A model can carry the VP-internal subject of GB into an NP S
  // analysis. Do not mistake a lower object, wh gap or embedded trace
  // for that specific same-clause subject position.
  if (!global.lexical) {
    for (const {antecedent,trace} of pairs) {
      const upper=map.get(antecedent)!;
      const top=parent.get(antecedent), low=parent.get(trace);
      if (!top || !low || !subjectPhrase.test(category(upper)) || !clauseCategory.test(category(top)) ||
        low.children[0]!==trace || !/^(?:VP|vP|V′|v′|VoiceP)$/u.test(category(low))) continue;
      let host=parent.get(low.id);
      while (host && !clauseCategory.test(category(host))) host=parent.get(host.id);
      if (host===top && !theoryAt(top).vpSubject) return issue(upper,'Omit the unselected VP-internal subject occurrence.');
    }
    if (!root.children.length) return issue(root,'Supply a category above the lexical item.');
    const hasPhrase=tree.nodes.some(n=>n.children.length && (phrase.test(category(n)) || clauseCategory.test(category(n))));
    if (!hasPhrase && (global.projection!=='simple' || tree.nodes.some(n=>n.children.length && n.children.some(id=>map.get(id)!.label===n.label))))
      return issue(root,'Build a headed projection for the word, phrase or clause.');
    if (category(root)==='CP' && !tree.nodes.some(n=>n.children.length && clauseCategory.test(category(n))))
      return issue(root,'Project the selected clause below CP.');
    if (global.cp==='root' && clauseCategory.test(category(root)))
      return issue(root,'Wrap the main clause in CP with a C head.');
    if (before && phrase.test(category(root)) && category(root)!=='CP') {
      const was=before.nodes.find(n=>n.id===root.id);
      if (was && clauseCategory.test(category(was)) && was.children.join()===root.children.join() &&
        parts(root).some(n=>category(n)==='VP') && parts(root).some(n=>/^(?:DP|NP)$/u.test(category(n))))
        return issue(root,'Keep the selected clause over the subject and predicate.');
    }
  }
  for (const node of tree.nodes) {
    const config=theoryAt(node);
    const above=parent.get(node.id);
    if (isTraceLabel(node.label)) {
      const antecedent=moved.get(node.id);
      if (antecedent && inside(node.id,antecedent)) return issue(node,'A moved constituent cannot dominate its own lower occurrence.');
      if (antecedent && !movementPositions(antecedent,node,map,parent))
        return issue(node,'Check that the landing c-commands the gap and that both positions are at the same movement level.');
      if (lowerCopy(node.label)!==(config.movement==='copy'))
        return issue(node,config.movement==='copy' ? 'Use an indexed lower copy ⟨…⟩₁.' : 'Use an indexed trace t₁.');
      if (antecedent && config.movement==='copy') {
        const expected=copies.get(antecedent.id) ?? copyLabel(tree,antecedent,original);
        copies.set(antecedent.id,expected);
        if (withoutIndex(node.label)!==expected) return issue(node,'Copy the pronounced material of the indexed antecedent.');
      }
    }
    if (!node.children.length) {
      if (!config.lexical && above && !silentNode(node,above) && !isPunctuation(node.label)) {
        const parentCategory=category(above);
        const old=oldParent?.get(node.id);
        // Compact PSG input may omit tags. Do not strip an existing tag
        // or turn an overt item into a direct child of a bar projection.
        const hadTag=old && old.children.length===1 && !phrase.test(category(old)) && !clauseCategory.test(category(old));
        if ((config.projection!=='simple' || hadTag) && (prime.test(parentCategory) ||
          phrase.test(parentCategory) || clauseCategory.test(parentCategory)))
          return issue(node,'Retain a lexical category above the pronounced word.');
      }
      continue;
    }
    const cat=category(node);
    const kids=parts(node);
    const labels=kids.map(category);
    if (config.lexical) {
      // In "What did Mary buy?" the lower T inherits did through t₂.
      if (node.children.length!==2 || !node.children.some(id=>withoutIndex((moved.get(id) ?? map.get(id)!).label)===withoutIndex(node.label)))
        return issue(node,'Each lexical Merge must be binary and inherit the projecting head label from a child.');
      continue;
    }
    if (placeholderCategory.test(cat)) return issue(node,'Use the actual phrase or head instead of a placeholder.');
    if (config.projection!=='simple' && above && /^(?:T|I|C|v|V|D)$/u.test(cat) &&
      ![cat,cat+'P',cat+'′'].includes(category(above)) && !node.localTheory)
      return issue(node,'Keep each projecting head inside its own projection.');
    if (node.label.includes('|HEAD ')) return issue(node,'Keep feature bundles out of phrase-structure categories.');
    if (config.branching==='binary' && kids.length>2) return issue(node,'Use binary branching.');
    if (clauseCategory.test(cat) && (config.clause==='S' ? cat==='TP' || cat==='IP' : cat!==config.clause && cat!=='SQ'))
      return issue(node,'Use '+config.clause+' for clauses.');
    if (config.cp!=='off' && cat==='S' && parent.has(node.id) && /^(?:VP|V′)$/u.test(category(parent.get(node.id)!)))
      return issue(node,'Project a CP for the selected embedded clause.');
    if (cat==='CP' && config.cp==='off') return issue(node,'CP is disabled.');
    if (cat==='CP' && node===root && config.cp==='embedded' && !/[?？؟]$/u.test(original)) {
      const body=kids.length===1 && labels[0]==='C′' ? parts(kids[0]) : kids;
      if (body.length===2 && body.some(n=>category(n)==='C' && silent(n)) && body.some(n=>clauseCategory.test(category(n))))
        return issue(node,'Remove the silent root CP on an ordinary declarative.');
    }
    if (cat==='DP' && !config.dp) return issue(node,'Use NP without a DP layer.');
    if (cat==='D' && !config.nullD && silent(node)) return issue(node,'Empty D is disabled.');
    if (cat==='vP' && !config.littleV) return issue(node,'Remove the unselected little v layer.');
    if (projections.some(tag=>tag===cat && !config.functional.includes(tag)))
      return issue(node,'Use only the selected additional functional projections.');
    if (/^(?:Neg|Asp|Mod)$/u.test(cat) && config.functional.some(p=>p===cat+'P')) {
      if (!above || ![cat+'P',cat+'′',cat].includes(category(above))) return issue(node,'Project the selected '+cat+'P around its head.');
    }
    if (cat==='NP' && config.dp) {
      // The NP complement sits under Num′/Poss′ in a full projection.
      // Follow the matching bar to its own phrase before checking D.
      const outer = above && parent.get(above.id);
      let container = above ? category(above) : '';
      if (outer && /^(?:Num|Poss)′$/u.test(container) && category(outer) === container.slice(0,-1)+'P')
        container = category(outer);
      if (labels.some(label=>/^(?:D|Det|DT|PRP\$)$/u.test(label)) ||
        config.nullD && !kids.every(silent) && !/^(?:D[P′]?|NP|N′|NumP|PossP)$/u.test(container))
        return issue(node,'Project nominal arguments as DP with a D head over NP.');
    }
    const bar=prime.test(cat);
    const xp=phrase.test(cat);
    if (config.projection==='bare' && kids.length===2 && /^(?:V|N|A|P|Adv|T|I|C|D|v)$/u.test(cat) && !labels.includes(cat))
      return issue(node,'Keep the projecting head in each binary category projection.');
    if (bar && config.projection!=='full') return issue(node,'Omit intermediate bar levels.');
    if (!bar && !xp) continue;
    if (kids.length===1 && silentNode(kids[0],node)) continue;
    const head=cat.slice(0,-1);
    const intermediate=head+'′';
    if (bar && (!above || ![head+'P',cat].includes(category(above))))
      return issue(node,'Keep each bar level under its own phrase or a recursive bar of the same category.');
    if (xp && config.projection==='full' && !labels.includes(intermediate) && !labels.includes(cat))
      return issue(node,'Add '+intermediate+' under '+cat+' with its projecting head.');
    if (bar && !labels.includes(head) && !labels.includes(cat))
      return issue(node,'Give '+cat+' a '+head+' head or recursive '+cat+'.');
    if (xp && (config.projection!=='simple' || /^(?:CP|TP|IP|DP|vP)$/u.test(cat)) && !labels.some(l=>l===head || l===intermediate || l===cat))
      return issue(node,'Supply the head of '+cat+'.');
    const at = labels.indexOf(head);
    if (at>=0 && kids.length===2 && !labels.includes(cat) && !labels.includes(intermediate)) {
      const direction = headDirection(config,head+'P',language);
      const explicit = config.head!=='auto' || Object.hasOwn(config.heads ?? {},head+'P');
      if (direction && (explicit || silent(kids[at])) && at!==Number(direction==='final') && kids[at].children.length===1 &&
        (bar || phrase.test(labels[1-at]) && !labels.includes(head+'P')))
        return issue(node,'Use a head-'+direction+' '+head+'P without reordering pronounced words.');
    }
    if (cat==='TP' || cat==='IP') {
      const core=kids.find(child=>category(child)===intermediate || category(child)===head && child.children.length>1)
        ?? kids.find(child=>category(child)===cat);
      const body=core ? parts(core) : kids;
      const subject=kids.find(child=>subjectPhrase.test(category(child)));
      const auxiliary=body.find(n=>category(n)===head);
      const higher=auxiliary && word(auxiliary);
      if (above && /^(?:VP|V′|V)$/u.test(category(above)) && subject && !silent(subject) &&
        needsEmbeddedCP(config,language,higher ? category(higher).toLowerCase() : ''))
        return issue(node,'Project a CP for the selected embedded clause.');
      // A functional layer can intervene between T/I and the lexical VP.
      // Only follow this projection spine, never a clause inside an argument.
      const domain=predicateChild(body);
      if (!domain) continue;
      let predicate:Node | undefined=domain;
      while (predicate && modifier.test(category(predicate))) predicate=predicateChild(parts(predicate));
      if (!predicate) continue;
      if (config.littleV && category(predicate)==='VP') {
        const children=parts(predicate);
        const verb=children.find(n=>/^(?:V|V′)$/u.test(category(n)));
        // The selected English projection omits little v for a raised
        // subject and for a copula already linked to the tense head.
        const raising=subject && children.some(n=>clauseCategory.test(category(n)) &&
          pairs.some(p=>p.antecedent===subject.id && n.children.includes(p.trace)));
        const copula=higher && pairs.some(p=>p.antecedent===(moved.get(higher.id) ?? higher).id && inside(p.trace,domain));
        if (verb && !raising && !copula) return issue(predicate,'Project the selected little v above the lexical VP.');
      }
      if (subject && config.vpSubject && !silent(subject) && !pairs.some(p=>p.antecedent===subject.id && subjectPosition(p.trace,domain)))
        return issue(subject,'Coindex the overt subject with its lower occurrence inside the predicate.');
    }
  }
}

function morphologyIssue(tree:TreeDiagram, config:MorphologyTheory) {
  const root=tree.nodes.find(node=>node.id===tree.root)!;
  const original=tree.analysis?.original;
  if (original && (root.morph?.form ?? root.label).normalize('NFC')!==original.normalize('NFC'))
    return issue(root,'Preserve the complete original word in the root form.');
  const hasRole = (role:string)=>tree.nodes.some(node=>node.morph?.roles===role);
  if (config.framework!=='distributed' && (hasRole('categoriser') || tree.nodes.some(n=>n.label.startsWith('√'))) ||
      config.framework!=='paradigm' && hasRole('paradigm cell')) {
    return issue(root,'Rebuild the word under the selected morphology framework.');
  }
  switch (config.framework) {
    case 'distributed': {
      const roots=tree.nodes.filter(n=>n.label.startsWith('√'));
      if (!roots.length || !hasRole('categoriser'))
        return issue(root,'Separate a category-neutral √root from its categoriser (morph.roles "categoriser").');
      const parents=new Map(tree.nodes.flatMap(n=>n.children.map(id=>[id,n] as const)));
      const heads=new Set(tree.nodes.filter(n=>n.morph?.roles==='categoriser').map(n=>n.id));
      for (const stem of roots) {
        if (stem.morph?.pos || stem.children.length || !parents.get(stem.id)?.children.some(id=>heads.has(id)))
          return issue(stem,'Keep the category-neutral root and its categoriser together.');
      }
      break;
    }
    case 'paradigm': {
      const items=tree.nodes.filter(n=>root.children.includes(n.id));
      const lexeme=items.find(n=>n.morph?.roles==='lexeme');
      const cell=items.find(n=>n.morph?.roles==='paradigm cell');
      if (!lexeme || !cell?.morph?.links?.some(link=>link.relation==='realises' && link.target===lexeme.id) ||
        items.some(n=>n!==lexeme && n.morph?.roles!=='paradigm cell'))
        return issue(root,'Link the paradigm cell to the lexeme with realises.');
      break;
    }
    case 'process':
    case 'lexeme':
      if (tree.nodes.some(n=>n.children.length && !n.morph?.operation?.trim() ||
        /(?:pre|suf|in|circum)fix/u.test(n.morph?.roles ?? '') || /^(?:pre|suf|in|circum)fix$/iu.test(n.label)))
        return issue(root,'Represent the operation on its base or lexeme, without free-standing affix children.');
      break;
    case 'arrangement':
      if (root.children.length>1 && tree.nodes.some(n=>n!==root && n.children.length>1 && !n.morph?.links?.length))
        return issue(root,'Use ordered morphs and explicit links for discontinuous realizations.');
      break;
  }
}

function astIssue(tree:TreeDiagram) {
  const map=new Map(tree.nodes.map(n=>[n.id,n]));
  const reducible=/^(?:S|SBAR|NP|VP|PP|AP|ADJP|ADVP|TP|CP|PRT|WHNP|WHADVP|WHADJP|WHPP|WhP|ConjP)$/u;
  for (const node of tree.nodes) {
    const cat=category(node);
    if (isPunctuation(cat) || node.label.includes('|HEAD ') || prime.test(cat))
      return issue(node,'Omit standalone punctuation, feature bundles and bar levels from the simplified tree.');
    if (!node.children.length) continue;
    if (placeholderCategory.test(cat)) return issue(node,'Use a named phrase in the simplified tree.');
    if (/^(?:N|NNP?S?|V|VB[DGNZP]?|IN|DT|Det|D|A|JJ[RS]?|Adv|RB[RS]?|PRP\$?|P|T|I|C|MD|TO|POS|NOUN|VERB)$/u.test(cat))
      return issue(node,'Use surface words directly under constituents, without POS nodes.');
    const child=map.get(node.children[0])!;
    if (node.children.length===1 && child.children.length && reducible.test(cat) && reducible.test(category(child)))
      return issue(node,'Collapse redundant unary phrase chains in the simplified tree.');
  }
}

export function annotatedIssue(tree:TreeDiagram) {
  const map=new Map(tree.nodes.map(n=>[n.id,n]));
  const ccg=tree.form==='ccg';
  const tag=(n:Node)=>n.label.slice(n.label.lastIndexOf('|')+1);
  const head=(n:Node)=>n.children.length ? n.label.split('|HEAD ')[1] : withoutIndex(tag(n)===n.label ? n.label : n.label.slice(0,n.label.lastIndexOf('|')));
  // The installed CCG parser uses punctuation categories (e.g. ?|.).
  // Punctuation attachment preserves the other child's exact category.
  const punctuation=(n:Node)=>!n.children.length && isPunctuation(tag(n)) && isPunctuation(head(n));
  for (const node of tree.nodes) {
    const children=node.children.map(id=>map.get(id)!);
    if (!children.length && (node.label.lastIndexOf('|')<=0 || !tag(node).trim() || tag(node).startsWith('HEAD ') ||
      !ccg && /[/\\]/u.test(tag(node)))) {
      if (!ccg && (isPunctuation(node.label) || silentNode(node))) continue;
      return issue(node,ccg ? 'Use word|category on every CCG leaf.' : 'Use word|POS on each lexical leaf.');
    }
    if (ccg) {
      if (punctuation(node) || children.length === 2 && children.some(punctuation)
        && children.some(child => !punctuation(child) && tag(child) === node.label)) continue;
      if (children.length && node.label.includes('|') || !ccgStep(tag(node),children.map(tag)))
        return issue(node,'Check CCG slash directions, arguments and the resulting category.');
    } else if (children.length && !isPunctuation(node.label) && (node.label.indexOf('|HEAD ')<=0 || !head(node) || !children.some(n=>head(n)===head(node)))) {
      return issue(node,'Use phrase|HEAD word with the lexical head of a child.');
    }
  }
}

export function dependencyIssue(tree:TreeDiagram) {
  for (const [i,node] of orderedDependencyNodes(tree).entries()) {
    const root=node.id===tree.root;
    if (node.order!==i+1 || (root ? node.role && node.role!=='root' : !node.role || node.role.toLowerCase()==='root' || node.role==='_'))
      return issue(node,'Use contiguous order from 1. Give every dependent a non-root role.');
  }
}

export function analysisIssue(tree:TreeDiagram,config:TreeTheory,before?:TreeDiagram) {
  if (tree.kind==='dependency') return dependencyIssue(tree);
  const ordered=tree.nodes.find(n=>n.order!==undefined);
  if (ordered) return issue(ordered,'Only dependency tokens use order.');
  if (config.mode==='morphology') return morphologyIssue(tree,config);
  const previous=new Map(before?.nodes.map(n=>[n.id,n.label]));
  for (const node of tree.nodes) {
    if (isTraceLabel(node.label) && (tree.form==='ccg' || node.children.length))
      return issue(node,'Use movement only at silent terminal positions in a phrase tree.');
    if (previous.get(node.id)===node.label) continue;
    if (columnArrow.test(node.label)) return issue(node,'Use coindices for movement, not drawing coordinates.');
    if (writtenGapSuffix(node.label))
      return issue(node,'Use one numeric coindex shared by a unique antecedent and all lower occurrences.');
  }
  if (tree.form==='ccg' || tree.form==='feature') return annotatedIssue(tree);
  if (tree.form==='ast') return astIssue(tree);
  return syntaxIssue(tree,config,before);
}
