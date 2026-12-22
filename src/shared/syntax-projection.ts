import { category as cat, word, type Branch, type ProjectionBuilder } from './projection';
import { isTenseFeature, isTraceLabel, labelIndex, movementPairs, withIndex, withoutIndex } from './tree-movement';
import { adverbialClause, coordinatedClauses, hasTraceAt, quotedQuestionReport, relationalOf, selectsNominalPreposition, selectsObjectPP, selectsPrepositionalVerb, takesObjectControl, whModifier, whNominalParts } from './tree-forms';
import { isPunctuation } from './tree-punctuation';
import { auxiliaryKey } from './tree-auxiliary';
import { headDirection, needsEmbeddedCP, type SyntaxTheory } from './tree-theory';

const tags: Record<string,string> = {
  NN:'N', NNS:'N', NNP:'N', NNPS:'N', PRP:'N', DT:'Det', PDT:'Det', 'PRP$':'Det',
  VBD:'V', VBP:'V', VBZ:'V', VB:'V', VBN:'V', VBG:'V', JJ:'A', JJR:'A', JJS:'A',
  RB:'Adv', RBR:'Adv', RBS:'Adv', IN:'P', CC:'Conj', RP:'Prt', WDT:'Det', WP:'N', 'WP$':'Det', WRB:'Adv',
};
const be = /^(?:am|is|are|was|were|be|been|being|'m|'s|'re)$/;
const auxiliary = /^(?:did|do|does|have|has|had|can|could|may|might|must|will|would|shall|should)$/;
const unaccusative = /^(?:open(?:s|ed)?|breaks?|broke|arrive[sd]?|fall[s]?|fell|die[sd]?|happen(?:s|ed)?|disappear(?:s|ed)?|melt(?:s|ed)?)$/;
const raising = /^(?:seems?|seemed|appear(?:s|ed)?|tend(?:s|ed)?|prove[sd]?)$/;
const subjectControl = /^(?:promise[sd]?|tr(?:y|ies|ied)|hope[sd]?|agree[sd]?|refuse[sd]?|plan(?:s|ned)?|decide[sd]?|want(?:s|ed)?)$/;
const punct = (node: Branch) => isPunctuation(cat(node));
const lexical = (node: Branch) => Object.hasOwn(tags,cat(node)) ? tags[cat(node)] : cat(node);
const adjectival = (node: Branch) => /^(?:AP|ADJP)$/u.test(cat(node));

// Project the current constituency analysis. English frames inspect only English input.
export function syntaxProjection(builder: ProjectionBuilder, config: SyntaxTheory, language: string) {
  const {make,coindex} = builder;
  const en = language.split('-')[0] === 'en';
  const full = config.projection === 'full' || config.lexical, bare = config.projection === 'bare' && !config.lexical;
  const binary = config.branching === 'binary';
  const extra = (tag: SyntaxTheory['functional'][number]) => config.functional.includes(tag);
  const whPhrase = (node:Branch) => /^(?:WHNP|WHADJP|WHADVP|WHPP)$/u.test(cat(node)) ||
    cat(node) === 'PP' && node.children.some(part=>cat(part)==='WHNP');
  const final = (label: string) => headDirection(config,label,language) === 'final';
  const order = (label: string, head: Branch, complement: Branch) => final(label) ? [complement,head] : [head,complement];
  const head = (label: string, node: Branch) => make(label,node.children,node);
  // A head chain tracks the pronounced word, including successive V–T–C
  // steps. Phrase movement below still coindexes the entire projection.
  const headWord = (node: Branch) => {
    while (node.children.length) node = node.children[0];
    return node;
  };
  const silent = (label: string, text = '∅') => make(label,[make(text)]);
  const simple = (label: string, parts: Branch[], original?: Branch): Branch => {
    if (binary && parts.length > 2 && parts.filter(part => !punct(part)).length > 2) {
      let tail = parts.at(-1)!;
      for (let i = parts.length-2; i > 0; i--) tail = make(label,[parts[i],tail]);
      return make(label,[parts[0],tail],original);
    }
    return make(label,parts,original);
  };
  function phrase(label: string, core: Branch[], specs: Branch[] = [], original?: Branch, left: Branch[] = [], right: Branch[] = []) {
    const key = label.endsWith('P') ? label.slice(0,-1) : label;
    const bar = full ? key + '′' : bare ? key : label;
    if (!binary) return make(label,[...specs,...left,...core,...right],original);
    if (!full && !left.length && !right.length && (!binary || core.length + specs.length <= 2)) {
      if (bare && core.length === 1 && !specs.length && !original && cat(core[0]) === key) return core[0];
      return make(label,[...specs,...core],original);
    }
    let projection = simple(bar,core);
    for (const adjunct of [...left].reverse()) projection = make(bar,[adjunct,projection]);
    for (const adjunct of right) projection = make(bar,[projection,adjunct]);
    if (!full && !specs.length) return make(label,projection.children,original);
    return simple(label,[...specs,projection],original);
  }
  function functional(label: string, complement: Branch, text = '∅', specs: Branch[] = []) {
    return phrase(label,order(label,silent(label.slice(0,-1),text),complement),specs);
  }
  function coordinated(node: Branch, parts: Branch[]) {
    const pos = parts.findIndex(part => ['CC','Conj'].includes(cat(part)));
    if (pos <= 0 || pos >= parts.length-1) return;
    const items = parts.map(part => project(part));
    if (config.framework === 'traditional' && !binary) return make(cat(node),items,node);
    return phrase('ConjP',[head('Conj',items[pos]),...items.slice(pos+1)],items.slice(0,pos),node);
  }
  function noun(node: Branch, parts: Branch[]): Branch {
    if (parts.length === 1 && isTraceLabel(parts[0].label)) return make(config.dp ? 'DP' : 'NP',parts,node);
    if (en && parts.length === 1 && cat(parts[0]) === 'DT' && /^(?:this|that|these|those)$/u.test(word(parts[0])))
      return config.dp ? phrase('DP',[head('D',parts[0])],[],node) : phrase('NP',[head('N',parts[0])],[],node);
    // Lift D across recursive NP adjuncts, never across a possessor.
    const nounParts = [...parts];
    while (cat(nounParts[0]) === 'NP' && nounParts.length > 1 &&
      nounParts.slice(1).every(n => ['PP','SBAR','CP'].includes(cat(n))) && nounParts[0].children.length) {
      // An already anchored relative has its binder on the lower NP.
      // Keep that projection below the relative so it cannot dominate
      // its own gap or share the index of a raised matrix subject.
      if (labelIndex(nounParts[0].label)) {
        const inner = project(nounParts[0]);
        return simple(cat(inner),[inner,...nounParts.slice(1).map(part => project(part))],node);
      }
      nounParts.splice(0,1,...nounParts[0].children);
    }
    let det: Branch | undefined, possessor: Branch | undefined;
    const first = nounParts[0];
    const genitive = first && cat(first) === 'NP' && cat(first.children.at(-1)) === 'POS';
    if (genitive && config.dp && first.children.length > 1) {
      det = head('D',first.children.at(-1)!);
      possessor = noun({...first,children:first.children.slice(0,-1)},first.children.slice(0,-1));
      nounParts.shift();
    } else {
      const at = nounParts.findIndex(n => ['D','DT','PDT','Det','PRP$'].includes(cat(n)));
      if (at >= 0) {
        const token = nounParts.splice(at,1)[0];
        det = head(config.dp ? 'D' : 'Det',token);
      }
    }
    const pronoun = nounParts.length === 1 && (cat(nounParts[0]) === 'PRP' ||
      en && /^(?:i|you|he|she|it|we|they|me|him|her|us|them)$/u.test(word(nounParts[0])));
    const proper = nounParts.length === 1 && (/^NNP/u.test(cat(nounParts[0])) ||
      en && cat(nounParts[0]) === 'NN' && /^\p{Lu}/u.test(nounParts[0].children[0]?.label ?? ''));
    if (config.dp && !det && (pronoun || proper && !config.nullD)) return phrase('DP',[head('D',nounParts[0])],[],node);
    const useD = config.dp && (!!det || config.nullD);
    if (!nounParts.length && det) return phrase(useD ? 'DP' : 'NP',[det],[],node);
    let at = -1;
    nounParts.forEach((part,i) => { if (lexical(part) === 'N') at = i; });
    if (at < 0) at = nounParts.findIndex(part => cat(part) === 'NP');
    const contents = nounParts.map(part => lexical(part) === 'A' ? phrase('AP',[head('A',part)]) : project(part));
    const before = at < 0 ? [] : contents.slice(0,at);
    const after = at < 0 ? [] : contents.slice(at+1);
    const core = at < 0 ? contents : [contents[at]];
    const pp = final('NP') ? before.at(-1) : after[0];
    if (pp && cat(pp) === 'PP' && (!en || word(pp) === 'of' && relationalOf.test(word(core[0])) || selectsNominalPreposition(word(core[0]),word(pp)))) {
      if (final('NP')) core.unshift(before.pop()!);
      else core.push(after.shift()!);
    }
    const post = det && parts.at(-1)?.id === det.id && !possessor;
    if (!useD && post) after.push(det!);
    let np = phrase('NP',core,!useD && det && !post ? [det] : [],useD ? undefined : node,before,after);
    if (extra('NumP') && nounParts.some(n => ['NNS','NNPS','CD'].includes(cat(n)))) np = functional('NumP',np);
    if (!useD) return np;
    if (possessor && extra('PossP') && config.nullD) {
      np = phrase('PossP',[head('Poss',det!),np],[possessor]);
      det = undefined; possessor = undefined;
    }
    const d = det ?? silent('D');
    return phrase('DP',post || !det && final('DP') ? [np,d] : [d,np],possessor ? [possessor] : [],node);
  }

  function verbal(node: Branch, parts: Branch[], subject?: Branch, base?: Branch, selector = ''): Branch {
    // Some constituency engines wrap a selected to-infinitive in a
    // subjectless S. Keep its WH complement inside that infinitive.
    if (en && config.clause !== 'S') parts = parts.map(part => {
      const [vp] = part.children;
      return cat(part) === 'S' && part.children.length === 1 && cat(vp) === 'VP'
        && cat(vp.children[0]) === 'TO' && cat(vp.children[1]) === 'VP' ? vp : part;
    });
    // A projected input can already have the subject occurrence. Place
    // that same node in the selected specifier instead of treating it as
    // a verbal modifier when switching between VP and little vP.
    const carried=config.vpSubject && subject && parts.length>1 && isTraceLabel(parts[0].label)
      && labelIndex(parts[0].label)===labelIndex(subject.label) ? parts[0] : undefined;
    if (carried) parts=parts.slice(1);
    const at = parts.findIndex(part => lexical(part) === 'V');
    const main = word(parts[at]);
    const headFinal = at > 0 && final('VP') && !base;
    const object = (headFinal ? parts.slice(0,at).reverse() : parts.slice(at+1)).find(part => ['NP','DP'].includes(cat(part)));
    const infinitive = parts.find(part => cat(part) === 'VP' && cat(part.children[0]) === 'TO');
    const raiser = en && infinitive && raising.test(main);
    // Perfect have also selects VBN. Only be + a verbal participle
    // licenses a passive slot when projecting a tree without one.
    const passive = be.test(selector) && cat(parts[at]) === 'VBN';
    const internal = en && !object && (passive || unaccusative.test(main));
    const complement = en && (base || be.test(main) || auxiliary.test(main)) && !object
      ? parts.find(part => cat(part) === 'VP' && part !== infinitive) : undefined;
    const subjectIndex = subject && labelIndex(subject.label);
    const supplied = subjectIndex && parts.some(part => hasTraceAt(part,subjectIndex));
    if (!base && supplied) {
      const coord=coordinated(node,parts);
      if (coord) return coord;
    }
    // A WH subject already has a coindex at Spec-TP/IP. Reuse it down
    // to the lexical predicate, without making a second binder at T.
    const lower = carried ?? (config.vpSubject && subject && !supplied && !complement && !raiser && (isTraceLabel(subject.label) || !labelIndex(subject.label))
      ? coindex(subject) : undefined);
    const items: Branch[] = [];
    for (const part of parts) {
      if (part === complement && subject && config.vpSubject && !supplied) {
        items.push(verbal(part,part.children,subject,undefined,base ? selector : main));
      } else if (part === infinitive && config.clause !== 'S') {
        const obj = items.find(item => item.id === object?.id);
        const target = en && takesObjectControl(main) ? obj : subject;
        const controlled = target && (raiser || en && (subjectControl.test(main) || takesObjectControl(main)));
        const spec = controlled ? coindex(target,raiser ? 't' : 'PRO') : undefined;
        const clause = config.clause;
        const vp = part.children.slice(1).map(value => project(value));
        items.push(phrase(clause,[head(clause[0],part.children[0]),...vp],spec ? [spec] : [],part));
      } else items.push(project(part,'VP'));
    }
    if (lower && internal) items.splice(headFinal ? at : at+1,0,lower);
    if (base && extra('PredP') && items.length === 1) items[0] = functional('PredP',items[0]);
    if (base) items.unshift(base);
    const position = base ? 0 : headFinal && lower && internal ? at+1 : at;
    const left = position < 0 ? [] : items.slice(0,position);
    const right: Branch[] = [];
    const core = items.slice(Math.max(0,position));
    // After head movement an intervening adverb still modifies a
    // headed projection. Do not build a headless V′ over Adv + AP.
    if (base && binary) while (core.length > 2 && /^(?:Adv|AdvP)$/u.test(cat(core[1])))
      core.splice(0,2,make(full ? 'V′' : 'V',core.slice(0,2)));
    if (headFinal && left.length && /^(?:NP|DP|PP|CP|TP|IP|VP|AP|S)$/u.test(cat(left.at(-1)))) core.unshift(left.pop()!);
    while (core.length > 1) {
      const last = core.at(-1)!;
      if (cat(last) === 'AdvP' || cat(last) === 'PRN' || en && parts.some(part => part.id === last.id && adverbialClause(node,part))
        || cat(last) === 'PP' && en && !selectsPrepositionalVerb(main,word(last))
        && !(object && selectsObjectPP(main,word(last)))) right.unshift(core.pop()!);
      else break;
    }
    if (base && final('VP') && core[0] === base && core.length === 2) core.reverse();
    if (core.length > 2 && binary && (cat(core[1]) === 'PRT' ||
      !en && cat(core[0])==='V' && cat(core[1])==='Asp' && !extra('AspP'))) core.splice(0,2,make('V',core.slice(0,2)));
    // Group the verb with its lower argument. Grouping the gap with a
    // retained object instead would create a V′ with no verbal head.
    if (en && binary && core.length === 3 && cat(core[0]) === 'V' && isTraceLabel(core[1].label))
      core.splice(0,2,make(full ? 'V′' : 'V',core.slice(0,2)));
    // A binary VP shell keeps the object and clause in separate positions.
    if (en && binary && core.length === 3 && cat(core[0]) === 'V' && ['NP','DP'].includes(cat(core[1])) &&
      (['TP','IP','CP','NP','DP','PP'].includes(cat(core[2])) || isTraceLabel(core[2].label))) {
      const [verb,first,second] = core;
      core.splice(1,2,phrase('VP',[make('V',[coindex(headWord(verb))]),second],[first]));
    }
    const specs = lower && !internal ? [lower] : [];
    const shell = config.littleV && !raiser && !base;
    const voice = extra('VoiceP') && !raiser && !internal && !base;
    let vp = phrase('VP',core,shell || voice ? [] : specs,node,left,right);
    if (shell) vp = functional('vP',vp,object && en && unaccusative.test(main) ? '∅CAUSE' : '∅',voice ? [] : specs);
    if (voice) vp = functional('VoiceP',vp,'∅',specs);
    return vp;
  }

  function clause(node: Branch, parts: Branch[], root: boolean, parent: string, sharedAux?:Branch): Branch {
    const punctuation:Branch[] = [];
    let body = parts.slice();
    while (body.length && punct(body.at(-1)!)) punctuation.unshift(body.pop()!);
    const opening = cat(body[0]) === '``' && punctuation.some(part => cat(part) === "''") ? body.shift() : undefined;
    const out = (result: Branch) => {
      if (opening) result.children.unshift(opening);
      result.children.push(...punctuation);
      return result;
    };
    if (opening && body.length === 1 && ['SBARQ','SQ','S'].includes(cat(body[0]))) return out(project(body[0],parent,root));
    const coord = coordinated(node,body);
    if (coord) return out(coord);
    if (root && body.length===1 && /^(?:NP|PP|ADJP|ADVP|AP|AdvP|FRAG)$/u.test(cat(body[0]))) {
      const single = body[0];
      if (cat(single)==='NP' && single.children.length===1 && lexical(single.children[0])==='A')
        return out(phrase('AP',[head('A',single.children[0])],[],single));
      return out(project(single));
    }
    if (body.length>1 && cat(body.at(-1))==='S' && !body.some(item=>cat(item)==='VP' || whPhrase(item))) {
      const main = project(body.pop()!,parent,root);
      const adjuncts = body.map(item=>project(item));
      return out(simple(cat(main),[...adjuncts,main],node));
    }
    const shell = body.length === 1 && ['SBARQ','SQ','S'].includes(cat(body[0])) ? body[0] : undefined;
    if (shell) body = shell.children.slice();
    const wh = body.length > 1 && whPhrase(body[0]) ? project(body.shift()!) : undefined;
    if (body.length === 1 && ['SQ','S'].includes(cat(body[0]))) body = body[0].children.slice();
    const invert = cat(shell ?? node) === 'SQ' || !!wh;
    const operator = invert && body[0] && (lexical(body[0]) === 'V' || cat(body[0]) === 'MD') ? body.shift() : undefined;
    if (config.clause === 'S') {
      const constituents = body.map(part => project(part,'S'));
      const question = (wh || operator) && config.cp !== 'off';
      const s = simple('S',[...(operator && !question ? [project(operator)] : []),...constituents],node);
      if (question) return out(phrase('CP',[operator ? head('C',operator) : silent('C'),s],wh ? [wh] : [],shell));
      if (wh) return out(simple('SBARQ',[wh,s]));
      return out((root && config.cp === 'root') || !root && config.cp !== 'off' && parent === 'VP' ? functional('CP',s) : s);
    }
    const label = config.clause;
    if (en && wh && operator && /^(?:do|does|did)$/u.test(word(operator)) && body.length===1 && coordinatedClauses(body[0])) {
      const [left,join,right]=body[0].children;
      const aux=head(config.cp==='off' ? 'Aux' : 'C',operator);
      const projectClause=(part:Branch)=>clause(part,part.children,false,'ConjP',aux);
      const first=projectClause(left);
      const conjuncts=phrase('ConjP',[head('Conj',join),projectClause(right)],[first],body[0]);
      return out(config.cp==='off' ? simple('SBARQ',[wh,simple('SQ',[aux,conjuncts])],node)
        : phrase('CP',[aux,conjuncts],[wh],node));
    }
    // A verb-initial analysis need not have a preverbal subject. Do not
    // silently put the first verb in a nominal specifier position.
    if (!en && body.length && lexical(body[0])==='V' && !body.some(part=>cat(part)==='VP')) body=[make('VP',body)];
    const clitic = en && operator && cat(body[0]) === 'RB' && auxiliaryKey(word(body[0])) === "n't" ? body.shift() : undefined;
    const index = body.findIndex(part => cat(part) === 'VP');
    const subjectParts = body.slice(0,index < 0 ? 1 : index);
    const specs = subjectParts.map(part => project(part,label));
    const subject = specs.find(n => ['NP','DP','ConjP'].includes(cat(n)))
      ?? (wh && en ? specs.find(part => isTraceLabel(part.label)) : undefined);
    const predicate = index < 0 ? undefined : body[index];
    // Raised be/have select the whole lower predicate. Flattening it
    // places two heads under one V′ and loses the participle's arguments.
    const frontKey = auxiliaryKey(word(operator));
    const raised = en && operator && (be.test(frontKey) || /^(?:have|has|had)$/u.test(frontKey) && predicate);
    const words = predicate && !raised ? [...predicate.children] : body.slice(subjectParts.length);
    const v = words.find(part => lexical(part) === 'V' || cat(part) === 'MD');
    const key = en ? auxiliaryKey(word(v)) : word(v);
    let fronted = operator && head(config.cp === 'off' ? 'Aux' : 'C',operator);
    if (clitic && fronted) fronted = make(fronted.label, [fronted, head('Adv',clitic)]);
    const tense = en && parent === 'that' && cat(v) === 'VB' ? 'subj'
      : cat(v) === 'VBD' || en && /^(?:left|ran|saw|went|bought|fell|broke)$/.test(key) ? 'past' : 'pres';
    const movedAux = fronted ?? sharedAux;
    let t = movedAux ? make(label[0],[coindex(headWord(movedAux))]) : silent(label[0],en ? tense : '∅');
    let vp: Branch;
    const auxiliaryHead = en && !fronted && v && words[0] === v &&
      (cat(v) === 'MD' || be.test(key) || auxiliary.test(key) && cat(words[1]) === 'VP');
    const neg = extra('NegP') && en;
    let negative: Branch | undefined;
    if (auxiliaryHead && v) {
      words.shift();
      t = head(label[0],v);
    }
    // Only promote an explicitly tagged edge auxiliary. No lexical lookup
    // or inferred tense is appropriate for a different analysis language.
    if (!en && !fronted && words.length>1) {
      const at=final(label) ? words.length-1 : 0;
      if (['Aux','AUX',label[0]].includes(cat(words[at]))) t=head(label[0],words.splice(at,1)[0]);
    }
    const markers:{tag:string; token:Branch; final:boolean}[]=[];
    while (!en && words.length>1) {
      const at=[0,words.length-1].find(i=>{
        const name=cat(words[i]);
        return ['Neg','Asp','Mod'].includes(name) && config.functional.some(tag=>tag===name+'P');
      });
      if (at===undefined) break;
      const token=words.splice(at,1)[0];
      markers.push({token,tag:cat(token)+'P',final:at>0});
    }
    const soleVP = words.length === 1 && cat(words[0]) === 'VP' ? words[0] : undefined;
    const fromVerb = raised || auxiliaryHead && (be.test(key) || /^(?:have|has|had)$/u.test(key));
    // A predicate can already be a headed AP. Do not invent a headless
    // VP between it and T, or promote its degree modifier to a verb.
    if (!en && !predicate && words.length===1 && adjectival(words[0])) {
      vp = project(words[0],label);
    } else if (soleVP && !fromVerb) {
      const embedded = [...soleVP.children];
      if (neg && /^(?:not|n't)$/.test(word(embedded[0]))) negative = embedded.shift();
      vp = verbal(soleVP,embedded,subject,undefined,key);
    } else if (words.length || fromVerb) {
      if (neg && /^(?:not|n't)$/.test(word(words[0]))) negative = words.shift();
      const base = fromVerb ? make('V',[coindex(headWord(fronted ?? t))]) : undefined;
      vp = verbal(predicate && !raised ? predicate : make('VP'),words,subject,base,raised ? frontKey : key);
    } else return out(simple(label,[...specs,t],node));
    if (extra('AspP') && auxiliaryHead && /^(?:has|have|had|is|are|was|were)$/.test(key) && soleVP) vp = functional('AspP',vp);
    if (negative) {
      let token = negative;
      while (token.children[0]?.children.length) token = token.children[0];
      vp = phrase('NegP',[head('Neg',token),vp],[],negative === token ? undefined : negative);
    }
    if (extra('ModP') && cat(v) === 'MD' && auxiliaryHead) {
      vp = phrase('ModP',[head('Mod',t),vp]);
      t = silent(label[0]);
    }
    for (const marker of markers.reverse()) {
      vp=phrase(marker.tag,marker.final ? [vp,marker.token] : [marker.token,vp]);
    }
    if (extra('AgrP') && tense === 'pres' && subject) vp = functional('AgrP',vp);
    const tp = phrase(label,final(label) && !auxiliaryHead ? [vp,t] : [t,vp],specs,node);
    if (config.cp === 'off' && (fronted || wh)) {
      const sq = fronted ? simple('SQ',[fronted,tp]) : tp;
      return out(wh ? simple('SBARQ',[wh,sq],shell) : sq);
    }
    const cp = fronted || wh || (root ? config.cp === 'root' : config.cp !== 'off' && parent === 'VP');
    if (!cp) return out(tp);
    const c = fronted ?? silent('C');
    return out(phrase('CP',fronted ? [c,tp] : order('CP',c,tp),wh ? [wh] : [],shell));
  }

  function clausePredicate(node:Branch,subject?:Branch):Branch {
    const label=cat(node);
    if (label==='VP') return verbal(node,node.children,subject);
    if (/^(?:Neg|Asp|Mod|Agr)P$/u.test(label) && node.children.length===2) {
      const marker=node.children.find(n=>cat(n)===label.slice(0,-1));
      if (marker) return phrase(label,node.children.map(n=>n===marker ? n : clausePredicate(n,subject)),[],node);
    }
    return project(node,'',false,subject);
  }

  function project(node: Branch, parent = '', root = false, clauseSubject?:Branch): Branch {
    if (!node.children.length) return node;
    const label = cat(node);
    const parts = node.children;
    if (en && label === 'SINV' && quotedQuestionReport(node)) {
      const [speech, predicate, speaker, ...stop] = parts;
      const main = project(speech,parent,root);
      return make(cat(main),[main,make('PRN',[project(predicate),project(speaker)]),...stop],node);
    }
    if (['S','SQ','SBARQ'].includes(label)) return clause(node,parts,root,parent);
    // A fronted constituent or intermediate gap can adjoin to an entire
    // clause. Its outer projection follows the reprojected clause, even
    // when the target adds or removes a root CP.
    if (/^(?:TP|IP|CP)$/u.test(label) && cat(parts[1])===label && parts.slice(2).every(punct) &&
      (isTraceLabel(parts[0].label) || /^(?:NP|DP|PP|AP|AdvP|ConjP)$/u.test(cat(parts[0])))) {
      const main=project(parts[1],parent,root);
      const result=simple(cat(main),[project(parts[0]),main],node);
      result.children.push(...parts.slice(2));
      return result;
    }
    if (label === 'SBAR') {
      const wh = whPhrase(parts[0]) ? project(parts[0]) : undefined;
      const marker = cat(parts[0]) === 'IN' ? parts[0] : undefined;
      const body = parts.slice(wh || marker ? 1 : 0);
      const rest = en && body.length === 2 && cat(body[0]) === 'NP' && cat(body[1]) === 'VP'
        ? [clause(make('S'),body,false,'SBAR')]
        : body.map(part => project(part,marker && word(marker) === 'that' ? 'that' : 'SBAR'));
      if (config.cp === 'off') return simple('SBAR',[...(wh ? [wh] : marker ? [marker] : []),...rest],node);
      const heads = !marker && rest.length === 1 ? order('CP',silent('C'),rest[0]) : [marker ? head('C',marker) : silent('C'),...rest];
      return phrase('CP',heads,wh ? [wh] : [],node);
    }
    const coord = coordinated(node,parts);
    if (coord) return coord;
    if (label === 'NP') return noun(node,parts);
    if (label === 'WHNP') return noun(node,whNominalParts(parts));
    if (label === 'VP') return verbal(node,parts);
    const modifier = whModifier(label,parts);
    if (modifier || ['ADVP','AdvP','ADJP','AP','PP','WHPP'].includes(label)) {
      const tag = modifier ?? (label === 'ADVP' ? 'AdvP' : label === 'ADJP' ? 'AP' : label === 'WHPP' ? 'PP' : label);
      if (parts.length === 1 && isTraceLabel(parts[0].label)) return make(tag,parts,node);
      const projected = parts.map(item => tag === 'PP' && cat(item) === 'TO' ? head('P',item) : project(item,tag));
      if (tag === 'AP' && extra('DegP') && projected.length > 1 && cat(projected[0]) === 'Adv') {
        const complement=projected.length===2 && cat(projected[1])==='AP' ? projected[1] : phrase('AP',projected.slice(1));
        return phrase('DegP',[head('Deg',projected[0]),complement],[],node);
      }
      if (tag==='AP' && projected.length===2 && cat(projected[0])==='AdvP' && cat(projected[1])==='A')
        return phrase(tag,[projected[1]],[projected[0]],node);
      if ((modifier || en && tag === 'AP' && cat(projected[1]) === 'AP') && projected.length === 2 && cat(projected[0]) === 'Adv') {
        const [degree,core] = projected;
        if (cat(core) === tag) return make(tag,[degree,...core.children],node);
        return phrase(tag,[core],[degree],node);
      }
      return phrase(tag,projected,[],node);
    }
    if (Object.hasOwn(tags,label)) return head(lexical(node),node);
    if (label === 'CP') {
      const body = parts.filter(part=>!punct(part));
      const marker = body.find(part=>cat(part)==='C');
      const silentC = marker && /^(?:∅|Ø)$/u.test(word(marker)) && !marker.role;
      const clauseBody = body.filter(part=>part!==marker);
      if (silentC && clauseBody.length===1 && (config.cp === 'off' || root && config.cp === 'embedded')) {
        const inner = project(clauseBody[0],parent,root);
        inner.children.push(...parts.filter(punct));
        return inner;
      }
      if (config.cp==='off') {
        const question = body.some(part=>/^Wh|^WH/u.test(cat(part))) || marker && (labelIndex(marker.label) || labelIndex(headWord(marker).label));
        const content = parts.flatMap(part=>part!==marker ? [project(part,'SBAR')] :
          silentC ? [] : [head(question ? 'Aux' : 'IN',part)]);
        return simple(question && root ? 'SBARQ' : 'SBAR',content,node);
      }
      if (marker && silentC && clauseBody.length===1 && !parts.slice(0,-1).some(punct)) {
        const result=phrase('CP',order('CP',marker,project(clauseBody[0],'CP')),[],node);
        result.children.push(...parts.filter(punct));
        return result;
      }
    }
    if (label === 'vP' && !config.littleV) {
      const v = parts.find(part=>cat(part)==='v' && /^(?:∅(?:cause)?|Ø)$/u.test(word(part)) && !part.role);
      const predicate = parts.find(part=>cat(part)==='VP');
      if (v && predicate) return verbal(predicate,parts.flatMap(part=>part===v ? [] : part===predicate ? predicate.children : [part]),clauseSubject);
    }
    if (label === 'TP' || label === 'IP') {
      const complement = parts.find(part => cat(part) === 'VP' || cat(part) === 'vP')
        ?? (config.clause!=='S' ? parts.find(part => /^(?:Neg|Asp|Mod|Agr)P$/u.test(cat(part))) : undefined)
        ?? (!en ? parts.find(adjectival) : undefined);
      const t = parts.find(part => cat(part) === label[0]);
      if (complement && t) {
        const others = parts.filter(part => part !== t && part !== complement && !punct(part));
        if (config.clause === 'S') {
          const silentT = isTenseFeature(word(t)) || /^(?:∅|Ø)$/u.test(word(t)) || t.children.length===1 && isTraceLabel(t.children[0].label);
          if (!silentT) {
            const token = headWord(t);
            const index = labelIndex(t.label) ?? labelIndex(token.label);
            const trace = index && complement.children.find(part=>cat(part)==='V' && part.children.length===1 &&
              isTraceLabel(part.children[0].label) && labelIndex(part.children[0].label)===index);
            if (trace) {
              if (labelIndex(token.label) === index) token.label = withoutIndex(token.label);
              complement.children[complement.children.indexOf(trace)] = head('V',{...t,label:withoutIndex(t.label)});
            }
            else complement.children.unshift(head('V',t));
          }
          return clause(node,[...others,complement,...parts.filter(punct)],root,parent);
        }
        const specs = others.map(part => project(part));
        const subject=specs.find(n=>/^(?:NP|DP|ConjP)$/u.test(cat(n)));
        const predicate=clausePredicate(complement,subject);
        const initial = /^(?:∅|Ø)$/u.test(word(t)) ? !final(config.clause) : parts.indexOf(t) < parts.indexOf(complement);
        const result = phrase(config.clause,initial
          ? [head(config.clause[0],t),predicate] : [predicate,head(config.clause[0],t)],specs,node);
        const embedded = parent==='VP' && subject && word(subject)!=='pro' && needsEmbeddedCP(config,language,word(t));
        const top = root && config.cp === 'root' || embedded ? functional('CP',result) : result;
        top.children.push(...parts.filter(punct));
        return top;
      }
    }
    if (label === 'DP') {
      const d = parts.find(part => cat(part) === 'D');
      const np = parts.find(part => cat(part) === 'NP' || lexical(part)==='N');
      if (d && np && parts.length === 2) {
        const content = parts.flatMap(part=>part===d ? /^(?:∅|Ø)$/u.test(word(d)) ? [] : [d]
          : cat(part)==='NP' && !part.role ? part.children : [part]);
        return noun(node,content);
      }
      if (!config.dp && d && parts.length === 1) return phrase('NP',[head('N',d)],[],node);
    }
    if (['CP','DP','vP','NegP','VoiceP','AspP','ModP'].includes(label)) return phrase(label,parts.map(part => project(part,label)),[],node);
    return simple(label,parts.map(part => project(part,label)),node);
  }
  function flattenBars(node: Branch) {
    const parts: Branch[] = [];
    for (const child of node.children) {
      flattenBars(child);
      const inherited = cat(node) === cat(child)+'P' && child.children.some(grandchild=>cat(grandchild)===cat(child) && grandchild.children.length);
      if ((inherited || /^[A-Za-z]+[′']$/u.test(cat(child))) && child.children.length && !child.role && !labelIndex(child.label)) parts.push(...child.children);
      else parts.push(child);
    }
    node.children = parts;
  }
  // The English bare parser infers English tense and head order. For other
  // languages use the heads of the language-aware projection above instead.
  function merge(node:Branch):Branch {
    if (!node.children.length) return node;
    const name = cat(node);
    const key = name.replace(/[P′']$/u,'');
    const candidates = [key+'′',key,name];
    const head = candidates.map(tag=>node.children.findIndex(item=>cat(item)===tag)).find(i=>i>=0);
    const items = node.children.map(merge);
    if (items.length===1) {
      const child = items[0];
      if ((name==='T' || name==='C') && child.label==='∅') child.label=name+'[∅]';
      const index=labelIndex(node.label);
      if (index) child.label=withIndex(child.label,index,true);
      return child;
    }
    if (head===undefined) throw Error('TREE_RULE');
    let result=items[head];
    // In lexical Merge a displaced head still projects its pronounced
    // spelling. Repeating t₁ on the spine would create extra empty sites.
    const mark=labelIndex(result.label);
    const label=mark && moved.has(mark)
      ? isTraceLabel(result.label) ? moved.get(mark)! : withoutIndex(result.label)
      : result.label;
    for (const right of items.slice(head+1)) result=make(label,[result,right]);
    for (const left of items.slice(0,head).reverse()) result=make(label,[left,result]);
    const index=labelIndex(node.label);
    if (index) result.label=withIndex(label,index,true);
    return result;
  }
  flattenBars(builder.root);
  const projected=project(builder.root,'',true);
  if (!config.lexical) return projected;
  const graph=builder.flatten(projected);
  const nodes=new Map(graph.nodes.map(n=>[n.id,n]));
  const moved=new Map<number,string>();
  for (const {antecedent,index} of movementPairs(graph.nodes,graph.root)) {
    let upper=nodes.get(antecedent)!;
    while (upper.children.length===1) upper=nodes.get(upper.children[0])!;
    moved.set(index,withoutIndex(upper.label));
  }
  return merge(projected);
}
