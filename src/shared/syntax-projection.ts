import { category as cat, word, type Branch, type ProjectionBuilder } from './projection';
import { isTraceLabel, labelIndex, withIndex, withoutIndex } from './tree-movement';
import { relationalOf, selectsNominalPreposition, selectsObjectPP, selectsPrepositionalVerb, takesObjectControl } from './tree-forms';
import { headDirection, type SyntaxTheory } from './tree-theory';

const tags: Record<string,string> = {
  NN:'N', NNS:'N', NNP:'N', NNPS:'N', PRP:'N', DT:'Det', PDT:'Det', 'PRP$':'Det',
  VBD:'V', VBP:'V', VBZ:'V', VB:'V', VBN:'V', VBG:'V', JJ:'A', JJR:'A', JJS:'A',
  RB:'Adv', RBR:'Adv', RBS:'Adv', IN:'P', CC:'Conj', RP:'Prt', WDT:'Wh', WP:'Wh', WRB:'Wh',
};
const be = /^(?:am|is|are|was|were|be|been|being|'m|'s|'re)$/;
const auxiliary = /^(?:did|do|does|have|has|had|can|could|may|might|must|will|would|shall|should)$/;
const unaccusative = /^(?:open(?:s|ed)?|breaks?|broke|arrive[sd]?|fall[s]?|fell|die[sd]?|happen(?:s|ed)?|disappear(?:s|ed)?|melt(?:s|ed)?)$/;
const raising = /^(?:seems?|seemed|appear(?:s|ed)?|tend(?:s|ed)?|prove[sd]?)$/;
const subjectControl = /^(?:promise[sd]?|tr(?:y|ies|ied)|hope[sd]?|agree[sd]?|refuse[sd]?|plan(?:s|ned)?|decide[sd]?|want(?:s|ed)?)$/;
const punct = (node: Branch) => /^(?:[.,:!?]|PUNCT|\x60\x60|'')$/u.test(cat(node));
const lexical = (node: Branch) => Object.hasOwn(tags,cat(node)) ? tags[cat(node)] : cat(node);

// Project the current constituency analysis. English frames inspect only English input.
export function syntaxProjection(builder: ProjectionBuilder, config: SyntaxTheory, language: string) {
  const {make,coindex} = builder;
  const en = language.split('-')[0] === 'en';
  const full = config.projection === 'full', bare = config.projection === 'bare';
  const binary = config.branching === 'binary';
  const extra = (tag: SyntaxTheory['functional'][number]) => config.functional.includes(tag);
  const final = (label: string) => headDirection(config,label,language) === 'final';
  const order = (label: string, head: Branch, complement: Branch) => final(label) ? [complement,head] : [head,complement];
  const head = (label: string, node: Branch) => make(label,node.children,node);
  const silent = (label: string, text = '∅') => make(label,[make(text)]);
  const simple = (label: string, parts: Branch[], original?: Branch): Branch => {
    if (binary && parts.length > 2) {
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
    // Lift D across recursive NP adjuncts, never across a possessor.
    const nounParts = [...parts];
    while (cat(nounParts[0]) === 'NP' && nounParts.length > 1 &&
      nounParts.slice(1).every(n => ['PP','SBAR','CP'].includes(cat(n))) && nounParts[0].children.length) {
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

  function verbal(node: Branch, parts: Branch[], subject?: Branch, base?: Branch): Branch {
    const at = parts.findIndex(part => lexical(part) === 'V');
    const main = word(parts[at]);
    const headFinal = at > 0 && final('VP') && !base;
    const object = (headFinal ? parts.slice(0,at).reverse() : parts.slice(at+1)).find(part => ['NP','DP'].includes(cat(part)));
    const infinitive = parts.find(part => cat(part) === 'VP' && cat(part.children[0]) === 'TO');
    const raiser = en && infinitive && raising.test(main);
    const internal = en && !object && unaccusative.test(main);
    const lower = config.vpSubject && subject && !raiser && !isTraceLabel(subject.label) && !labelIndex(subject.label)
      ? coindex(subject) : undefined;
    const items: Branch[] = [];
    for (const part of parts) {
      if (part === infinitive && config.clause !== 'S') {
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
    if (headFinal && left.length && /^(?:NP|DP|PP|CP|TP|IP|VP|AP|S)$/u.test(cat(left.at(-1)))) core.unshift(left.pop()!);
    while (core.length > 1) {
      const last = core.at(-1)!;
      if (cat(last) === 'AdvP' || cat(last) === 'PP' && en && !selectsPrepositionalVerb(main,word(last))
        && !(object && selectsObjectPP(main,word(last)))) right.unshift(core.pop()!);
      else break;
    }
    if (core.length > 2 && cat(core[1]) === 'PRT' && binary) core.splice(0,2,make('V',core.slice(0,2)));
    // A binary VP shell keeps the object and clause in separate positions.
    if (binary && core.length === 3 && cat(core[0]) === 'V' && ['NP','DP'].includes(cat(core[1])) &&
      (['TP','IP','CP','NP','DP','PP'].includes(cat(core[2])) || isTraceLabel(core[2].label))) {
      const [verb,first,second] = core;
      core.splice(1,2,phrase('VP',[make('V',[coindex(verb)]),second],[first]));
    }
    const specs = lower && !internal ? [lower] : [];
    const shell = config.littleV && !raiser && !base;
    const voice = extra('VoiceP') && !raiser && !internal && !base;
    let vp = phrase('VP',core,shell || voice ? [] : specs,node,left,right);
    if (shell) vp = functional('vP',vp,object && en && unaccusative.test(main) ? '∅CAUSE' : '∅',voice ? [] : specs);
    if (voice) vp = functional('VoiceP',vp,'∅',specs);
    return vp;
  }

  function clause(node: Branch, parts: Branch[], root: boolean, parent: string): Branch {
    const punctuation:Branch[] = [];
    let body = parts.slice();
    while (body.length && punct(body.at(-1)!)) punctuation.unshift(body.pop()!);
    const out = (result: Branch) => { result.children.push(...punctuation); return result; };
    const coord = coordinated(node,body);
    if (coord) return out(coord);
    if (root && body.length===1 && /^(?:NP|PP|ADJP|ADVP|AP|AdvP|FRAG)$/u.test(cat(body[0]))) {
      const single = body[0];
      if (cat(single)==='NP' && single.children.length===1 && lexical(single.children[0])==='A')
        return out(phrase('AP',[head('A',single.children[0])],[],single));
      return out(project(single));
    }
    if (body.length>1 && cat(body.at(-1))==='S' && !body.some(item=>cat(item)==='VP' || /^WH/u.test(cat(item)))) {
      const main = project(body.pop()!,parent,root);
      const adjuncts = body.map(item=>project(item));
      return out(simple(cat(main),[...adjuncts,main],node));
    }
    const shell = body.length === 1 && ['SBARQ','SQ','S'].includes(cat(body[0])) ? body[0] : undefined;
    if (shell) body = shell.children.slice();
    const wh = /^WH/u.test(cat(body[0])) && body.length > 1 ? project(body.shift()!) : undefined;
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
    const index = body.findIndex(part => cat(part) === 'VP');
    const subjectParts = body.slice(0,index < 0 ? 1 : index);
    const specs = subjectParts.map(part => project(part,label));
    const subject = specs.find(n => ['NP','DP','ConjP'].includes(cat(n)));
    const predicate = index < 0 ? undefined : body[index];
    const words = predicate ? [...predicate.children] : body.slice(subjectParts.length);
    const v = words.find(part => lexical(part) === 'V' || cat(part) === 'MD');
    const key = word(v);
    const fronted = operator && head(config.cp === 'off' ? label[0] : 'C',operator);
    const tense = cat(v) === 'VBD' || en && /^(?:left|ran|saw|went|bought|fell|broke)$/.test(key) ? 'past' : 'pres';
    let t = fronted ? make(label[0],[coindex(fronted)]) : silent(label[0],en ? tense : '∅');
    let vp: Branch;
    const auxiliaryHead = en && !fronted && v && words[0] === v &&
      (cat(v) === 'MD' || be.test(key) || auxiliary.test(key) && cat(words[1]) === 'VP');
    const neg = extra('NegP') && en;
    let negative: Branch | undefined;
    if (auxiliaryHead && v) {
      words.shift();
      t = head(label[0],v);
    }
    const soleVP = words.length === 1 && cat(words[0]) === 'VP' ? words[0] : undefined;
    const copula = en && be.test(word(operator ?? v)) && (fronted || auxiliaryHead) && !soleVP;
    if (soleVP) {
      const embedded = [...soleVP.children];
      if (neg && /^(?:not|n't)$/.test(word(embedded[0]))) negative = embedded.shift();
      vp = verbal(soleVP,embedded,subject);
    } else if (words.length || copula) {
      if (neg && /^(?:not|n't)$/.test(word(words[0]))) negative = words.shift();
      const base = copula ? make('V',[coindex(fronted ?? t)]) : undefined;
      vp = verbal(predicate ?? make('VP'),words,subject,base);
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
    if (extra('AgrP') && tense === 'pres' && subject) vp = functional('AgrP',vp);
    const tp = phrase(label,final(label) && !auxiliaryHead && !fronted ? [vp,t] : [t,vp],specs,node);
    if (config.cp === 'off' && (fronted || wh)) {
      const sq = fronted ? simple('SQ',[fronted,tp]) : tp;
      return out(wh ? simple('SBARQ',[wh,sq],shell) : sq);
    }
    const cp = fronted || wh || (root ? config.cp === 'root' : config.cp !== 'off' && parent === 'VP');
    if (!cp) return out(tp);
    const c = fronted ?? silent('C');
    return out(phrase('CP',fronted ? [c,tp] : order('CP',c,tp),wh ? [wh] : [],shell));
  }

  function project(node: Branch, parent = '', root = false): Branch {
    if (!node.children.length) return node;
    const label = cat(node);
    const parts = node.children;
    if (['S','SQ','SBARQ'].includes(label)) return clause(node,parts,root,parent);
    if (label === 'SBAR') {
      const wh = /^WH/u.test(cat(parts[0])) ? project(parts[0]) : undefined;
      const marker = cat(parts[0]) === 'IN' ? parts[0] : undefined;
      const rest = parts.slice(wh || marker ? 1 : 0).map(part => project(part,'SBAR'));
      if (config.cp === 'off') return simple('SBAR',[...(wh ? [wh] : marker ? [marker] : []),...rest],node);
      const heads = !marker && rest.length === 1 ? order('CP',silent('C'),rest[0]) : [marker ? head('C',marker) : silent('C'),...rest];
      return phrase('CP',heads,wh ? [wh] : [],node);
    }
    const coord = coordinated(node,parts);
    if (coord) return coord;
    if (label === 'NP') return noun(node,parts);
    if (label === 'WHNP' && parts.length>1 && cat(parts[0])==='WDT' && cat(parts[1])==='NOM') {
      const marker=parts[0], token=marker.children[0];
      const index=token && labelIndex(token.label);
      if (index) token.label=withoutIndex(token.label);
      const phraseNode=noun(node,[{...marker,label:'DT'},...parts[1].children,...parts.slice(2)]);
      if (index) phraseNode.label=withIndex(phraseNode.label,index);
      return phraseNode;
    }
    if (label === 'VP') return verbal(node,parts);
    if (['ADVP','AdvP','ADJP','AP','PP','WHNP','WHADVP','WhP'].includes(label)) {
      const tag = label === 'ADVP' ? 'AdvP' : label === 'ADJP' ? 'AP' : label.startsWith('WH') ? 'WhP' : label;
      const projected = parts.map(item => project(item,tag));
      if (tag === 'AP' && extra('DegP') && projected.length > 1 && cat(projected[0]) === 'Adv') {
        const complement=projected.length===2 && cat(projected[1])==='AP' ? projected[1] : phrase('AP',projected.slice(1));
        return phrase('DegP',[head('Deg',projected[0]),complement],[],node);
      }
      return phrase(tag,projected,[],node);
    }
    if (Object.hasOwn(tags,label)) return head(lexical(node),node);
    if (label === 'CP' && (config.cp === 'off' || root && config.cp === 'embedded')) {
      const body = parts.filter(part=>!punct(part));
      const marker = body.find(part=>cat(part)==='C');
      const silentC = marker && /^(?:∅|Ø)$/u.test(word(marker)) && !marker.role;
      const clauseBody = body.filter(part=>part!==marker);
      if (silentC && clauseBody.length===1) {
        const inner = project(clauseBody[0],parent,root);
        inner.children.push(...parts.filter(punct));
        return inner;
      }
      if (config.cp==='off') {
        const question = body.some(part=>/^Wh|^WH/u.test(cat(part))) || marker && labelIndex(marker.label);
        const content = parts.flatMap(part=>part!==marker ? [project(part,'SBAR')] :
          silentC ? [] : [head(question ? 'Aux' : 'IN',part)]);
        return simple(question && root ? 'SBARQ' : 'SBAR',content,node);
      }
    }
    if (label === 'vP' && !config.littleV) {
      const v = parts.find(part=>cat(part)==='v' && /^(?:∅(?:cause)?|Ø)$/u.test(word(part)) && !part.role);
      const predicate = parts.find(part=>cat(part)==='VP');
      if (v && predicate) return verbal(predicate,parts.flatMap(part=>part===v ? [] : part===predicate ? predicate.children : [part]));
    }
    if (label === 'TP' || label === 'IP') {
      const complement = parts.find(part => cat(part) === 'VP' || cat(part) === 'vP');
      const t = parts.find(part => cat(part) === label[0]);
      if (complement && t) {
        const others = parts.filter(part => part !== t && part !== complement && !punct(part));
        if (config.clause === 'S') {
          const silentT = /^(?:pres|past|inf|∅|Ø)$/u.test(word(t)) || t.children.length===1 && isTraceLabel(t.children[0].label);
          if (!silentT) {
            const index = labelIndex(t.label);
            const trace = index && complement.children.find(part=>cat(part)==='V' && part.children.length===1 &&
              isTraceLabel(part.children[0].label) && labelIndex(part.children[0].label)===index);
            if (trace) complement.children[complement.children.indexOf(trace)] = head('V',{...t,label:withoutIndex(t.label)});
            else complement.children.unshift(head('V',t));
          }
          return clause(node,[...others,complement,...parts.filter(punct)],root,parent);
        }
        const specs = others.map(part => project(part));
        const predicate = cat(complement) === 'VP' ? verbal(complement,complement.children,specs[0]) : project(complement);
        const result = phrase(config.clause,parts.indexOf(t) < parts.indexOf(complement)
          ? [head(config.clause[0],t),predicate] : [predicate,head(config.clause[0],t)],specs,node);
        result.children.push(...parts.filter(punct));
        return root && config.cp === 'root' ? functional('CP',result) : result;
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
    if (['CP','DP','vP','NegP','VoiceP'].includes(label)) return phrase(label,parts.map(part => project(part,label)),[],node);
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
  flattenBars(builder.root);
  return project(builder.root,'',true);
}
