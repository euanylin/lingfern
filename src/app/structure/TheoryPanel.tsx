import { liveQuery } from 'dexie';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { emptyPreferences, readPreferences, writePreferences, type TreePreferences } from '../../data/treePreferences';
import { messages } from '../../locales';
import type { Locale } from '../../shared/locale';
import { containsCredential } from '../../shared/assistant';
import { convertTheory, convertible } from '../../shared/theory-conversion';
import type { TreeDiagram } from '../../shared/tree-diagram';
import { treeText } from '../../shared/tree';
import { labelLines, layoutTree, treeArrowPath } from '../../shared/tree-render';
import { morphologyView } from '../../shared/morphology-view';
import {
  frameworkDefaults, inferTheory, initialDisplay, languageTag, morphologyFrameworks, presetNames, presetOf, projections,
  syntaxFrameworks, theoryConflict, theoryPresets, type Mode, type Preset, type SyntaxTheory, type TreeTheory,
} from '../../shared/tree-theory';
import { AnimatedDetails } from '../AnimatedDetails';
import { CopyField } from '../CopyField';
import { DisclosurePanel } from '../DisclosurePanel';
import { closeModal, isBackdropClick, showModal } from '../modal';
import { SettingsPicker } from '../SettingsPicker';
import { SingleLineField } from '../SingleLineField';
import { treeSkillPack } from './skills';

const names: Record<Preset,string> = {
  basic:'Basic Phrase Structure',intro:'Introductory Linguistics',xbar:'Standard X-bar','xbar-dp':'X-bar + DP',
  'xbar-full':'X-bar + DP, TP, CP',gb:'Government and Binding',minimalist:'Minimalist Syntax',
  traditional:'Traditional Morphology',distributed:'Distributed Morphology',
};
const frameworkLabels: Record<TreeTheory['framework'],string> = {
  traditional:'Phrase Structure Grammar',xbar:'X-bar',gb:'Government and Binding',minimalist:'Minimalist Program',
  morpheme:'Morpheme-based',lexeme:'Lexeme-based',arrangement:'Item and Arrangement',process:'Item and Process',
  paradigm:'Word and Paradigm',distributed:'Distributed Morphology',
};
const languageCodes = ['en','zh','ja','ko','fr','de','it','es','pt','ar','tr','hi','id','ru','tl','sw','ms','vi','ur','fa','he','th','ta','fi','hu','pl'];
export function useTreePreferences(profileId:string,mode:Mode) {
  const key = profileId + '/' + mode;
  const [loaded,setLoaded] = useState<{key:string;value:TreePreferences;failed?:boolean}>();
  useEffect(() => {
    if (!profileId) return;
    const sub = liveQuery(() => readPreferences(profileId,mode)).subscribe({
      next:value => setLoaded({key,value}),error:() => setLoaded({key,value:emptyPreferences,failed:true}),
    });
    return () => sub.unsubscribe();
  },[profileId,mode,key]);
  return {prefs:loaded?.key === key ? loaded.value : emptyPreferences,ready:loaded?.key === key,failed:loaded?.key === key && loaded.failed};
}
export function theoryLabel(theory:TreeTheory) {
  const preset = presetOf(theory);
  if (theory.mode === 'morphology') return frameworkLabels[theory.framework];
  if (preset === 'basic') return 'PSG';
  if (preset === 'gb') return 'GB';
  if (preset === 'minimalist') return 'Minimalist';
  return [theory.framework === 'traditional' ? 'PSG' : frameworkLabels[theory.framework],theory.dp && 'DP',
    theory.clause !== 'S' && theory.clause,theory.cp === 'root' && 'CP',theory.littleV && 'vP'].filter(Boolean).join(' · ');
}

function TreePreview({tree,title,locale}:{tree:TreeDiagram;title:string;locale:Locale}) {
  const view = useMemo(()=>tree.nodes.length <= 240 ? layoutTree(morphologyView(tree,false),undefined,true) : undefined,[tree]);
  const t = messages('treeDiagram')[locale];
  return <section>
    <b>{title}</b>
    {view && <div className="theory-graph" dir="ltr" role="region" aria-label={title}>
      <svg width={view.width} height={view.height}
        viewBox={`0 0 ${view.width} ${view.height}`} aria-hidden="true">
        {view.edges.map(({x1,y1,x2,y2,bend},i)=><path key={i} fill="none" stroke="currentColor" strokeWidth={1.5}
          d={`M ${x1} ${y1} ` + (bend ? `Q ${(x1+x2)/2} ${Math.min(y1,y2)-bend} ` : 'L ') + `${x2} ${y2}`}/>)}
        {view.edges.map((edge,i)=>edge.arrow && <path key={i} fill="currentColor" d={treeArrowPath(edge)}/>)}
        {view.nodes.map(node=>labelLines(node.label).map((line,i,lines)=>
          <text key={node.id+'-'+i} textAnchor="middle" dominantBaseline="central" x={node.x+node.width/2}
            y={node.y+node.height/2+18*(i-(lines.length-1)/2)} fill="currentColor" fontSize={17}>{line}</text>))}
      </svg>
    </div>}
    <CopyField multiline text={treeText(tree)} labels={{copy:title+' · '+t.copy,copied:messages('mcpSettings')[locale].copied,failed:t.copyFailed}}/>
  </section>;
}

type Props = {
  tree:TreeDiagram; profileId:string; locale:Locale; prefs:TreePreferences; current:()=>boolean;
  apply:(next:TreeDiagram)=>void; close:()=>void;
};
export function TheoryPanel({tree,profileId,locale,prefs,current,apply,close}:Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const t = messages('structure')[locale], w = messages('writing')[locale];
  const info = tree.analysis!;
  const [theory,setTheory] = useState<TreeTheory>(()=>inferTheory(tree));
  const [language,setLanguage] = useState(info.language);
  const [display,setDisplay] = useState(info.display ?? initialDisplay);
  const [preferences,update] = useState(prefs);
  const [base,setBase] = useState(prefs);
  const [name,setName] = useState('');
  const [selected,setSelected] = useState(() => presetOf(theory) ?? 'custom' as string);
  const [changed,setChanged] = useState(false);
  const [saving,setSaving] = useState(false);
  const [error,setError] = useState('');
  const [status,setStatus] = useState('');
  const conflict = theoryConflict(theory);
  const [compare,setCompare] = useState(false);
  const comparison = useRef<HTMLDivElement>(null);
  const allowed = convertible(tree);
  const safe = allowed && !conflict && languageTag.safeParse(language).success;
  const config = {theory,display,language};
  const {mode} = theory;
  const skillPack = treeSkillPack(mode,locale,preferences.disabled);
  const codes = [...new Set([...languageCodes,language])];
  const languageNames = new Intl.DisplayNames(locale,{type:'language'});
  const options = presetNames.filter(key => theoryPresets[key].mode === mode).map(key => ({value:key as string,label:names[key]}));
  options.push(...preferences.presets.map((preset,i) => ({value:'user'+i,label:preset.name})),{value:'custom',label:w.wordCustom.replace(/…$/u,'')});
  const cancel = () => { if (!saving) closeModal(dialog.current,close); };
  useLayoutEffect(() => { showModal(dialog.current); },[]);
  const preview = useMemo(() => {
    if (!changed || !allowed) return {next:tree};
    if (conflict) return {error:conflict};
    try {
      const input = {...tree,analysis:{...info,language}};
      return {next:convertTheory(input,theory)};
    } catch (e) {
      const code = e instanceof Error ? e.message : '';
      return {error:code === 'TREE_YIELD' ? t.orderError : code === 'TREE_MODE' ? t.modeError : code === 'TREE_RULE' ? t.conflict : t.invalid};
    }
  },[tree,info,language,theory,conflict,t,changed,allowed]);
  const comparing = compare && !!preview.next;
  useLayoutEffect(()=>{
    const row = comparison.current, body = row?.parentElement;
    if (!comparing || !row || !body) return;
    // Follow the expanding row inside the dialog, stopping at its heading.
    const inset = parseFloat(getComputedStyle(body).scrollPaddingTop);
    const reveal = () => { body.scrollTop = row.offsetTop - inset; };
    reveal();
    const transitions = row.querySelector('#theory-previews')?.getAnimations() ?? [];
    if (!transitions.length) return;
    const observer = new ResizeObserver(reveal);
    observer.observe(row);
    void Promise.allSettled(transitions.map(a=>a.finished)).then(()=>observer.disconnect());
    return ()=>observer.disconnect();
  },[comparing]);

  function select(id:string) {
    setError(''); setSelected(id);
    const saved = preferences.presets.find((_,i)=>id === 'user'+i);
    if (saved) {
      setTheory(saved.theory); setLanguage(saved.language); setDisplay(saved.display); setChanged(true);
    } else if (id !== 'custom') {
      setTheory(theoryPresets[id as Preset]); setChanged(true);
    }
  }
  function change(next:TreeTheory) {
    setSelected('custom'); setChanged(true); setTheory(next); setError('');
  }
  function adjust(patch:Partial<SyntaxTheory>) {
    if (theory.mode !== 'syntax') return;
    change({...theory,...patch,...(patch.dp === false && {nullD:false}),
      ...(patch.projection && patch.projection !== 'simple' && {branching:'binary'}),
      ...(patch.clause === 'S' && {vpSubject:false}),...(patch.vpSubject && theory.clause === 'S' && {clause:'TP'})});
  }
  async function save(next: TreePreferences) {
    if (!current()) { setError(t.stale); return false; }
    if (next.custom && containsCredential(next.custom)) { setError(t.invalid); return false; }
    setSaving(true); setError('');
    try {
      await writePreferences(profileId,mode,base,next);
      setBase(next); update(next); setStatus(w.saved); return true;
    } catch { setError(w.saveError); return false; }
    finally { setSaving(false); }
  }
  async function commit() {
    if (saving || !preview.next) return;
    if (preferences !== base && !await save(preferences)) return;
    if (!current()) { setError(t.stale); return; }
    const next = preview.next;
    const different = changed || language !== info.language || JSON.stringify(display) !== JSON.stringify(info.display ?? initialDisplay);
    if (different) apply({...next,analysis:{...next.analysis!,language,display}});
    closeModal(dialog.current,close);
  }
  const toggle = (label:string,value:boolean,onChange:(next:boolean)=>void,disabled=false) =>
    <label className="theory-check" key={label}><input type="checkbox" disabled={disabled} checked={value} onChange={e=>onChange(e.target.checked)}/><bdi>{label}</bdi></label>;
  function choice<T extends string>(label:string,value:T,items:readonly T[],onChange:(value:T)=>void,names:Partial<Record<T,string>> = {}) {
    return <SettingsPicker key={label} floating label={label} value={value} options={items.map(k=>({value:k,label:names[k] ?? k}))}
      onChange={value=>onChange(value as T)}/>;
  }
  const head = ['auto','initial','final'] as const;
  const dir = {auto:w.effortDefault,initial:'Head-initial',final:'Head-final'};
  return createPortal(<dialog ref={dialog} aria-labelledby="theory-title" className="offline-remove-dialog theory-panel" data-comparing={comparing || undefined}
    onCancel={e=>{e.preventDefault();cancel();}} onClick={e=>{if(isBackdropClick(e))cancel();}} onKeyDown={e=>e.stopPropagation()}>
    <div className="tree-shortcuts-heading"><h2 id="theory-title">{t.theory} · {t[mode]}</h2>
      <button type="button" className="button" disabled={saving} onClick={cancel}>{w.close}</button>
    </div>
    <div className="theory-body">
      {allowed && <>
        <SettingsPicker floating label={t.preset} value={selected} options={options} onChange={select}/>
        {choice(t.language,language,codes,setLanguage,Object.fromEntries(codes.map(code=>[code,languageNames.of(code) ?? code])))}
        {language !== 'en' && <p className="theory-note">{t.localLimit}</p>}
        <AnimatedDetails>
          <summary>{t.advanced}</summary>
          {theory.mode === 'morphology' ? choice(t.framework,theory.framework,morphologyFrameworks,framework=>change({...theory,framework}),frameworkLabels)
            : <>
              {choice(t.framework,theory.framework,syntaxFrameworks,framework=>change(frameworkDefaults(theory,framework)),frameworkLabels)}
              {choice(t.clause,theory.clause,['S','IP','TP'],clause=>adjust({clause}))}
              {choice('CP',theory.cp,['off','embedded','root'],cp=>adjust({cp}),{off:'—',embedded:t.embedded,root:'CP + '+t.embedded})}
              <div className="theory-grid">
                {toggle('DP',theory.dp,dp=>adjust({dp}))}
                {toggle('∅ D',theory.nullD,nullD=>adjust({nullD}),!theory.dp)}
                {toggle('VP-internal subject',theory.vpSubject,vpSubject=>adjust({vpSubject}))}
                {toggle('vP · Little v',theory.littleV,littleV=>adjust({littleV}))}
              </div>
              {choice(t.projection,theory.projection,['simple','full','bare'],projection=>adjust({projection}),{simple:'Simplified',full:'Full X-bar',bare:'Bare Phrase Structure'})}
              {choice(t.branching,theory.branching,['binary','nary'],branching=>adjust({branching}),{binary:'Binary',nary:'N-ary'})}
              {choice(t.movement,theory.movement,['trace','copy'],movement=>adjust({movement}),{trace:'Trace',copy:'Copy'})}
              {choice(t.head,theory.head,head,value=>adjust({head:value}),dir)}
              <AnimatedDetails>
                <summary>{t.direction}</summary>
                {(['NP','DP','VP','AP','PP','AdvP','CP','TP','IP'] as const).map(label=>choice(label,theory.heads?.[label] ?? 'auto',head,value=>{
                  const heads = {...theory.heads};
                  if (value === 'auto') delete heads[label]; else heads[label]=value;
                  adjust({heads});
                },dir))}
              </AnimatedDetails>
              <div className="theory-grid theory-projections">{projections.map(tag=>toggle(tag,theory.functional.includes(tag),
                on=>adjust({functional:on ? [...theory.functional,tag] : theory.functional.filter(item=>item!==tag)})))}</div>
            </>}
          <div className="theory-save">
            <label className="backup-export-field">
              <SingleLineField maxLength={48} dir="auto" aria-label={w.extensionName} placeholder={w.extensionName}
                pastedLineBreak=" " value={name} onChange={e=>setName(e.target.value)}/>
            </label>
            <button type="button" className="button" disabled={!safe || saving || !name.trim() || preferences.presets.length >= 36 || preferences.presets.some(p=>p.name===name.trim())}
              onClick={async()=>{if(await save({...preferences,presets:[...preferences.presets,{...config,name:name.trim()}]})) {
                setSelected('user'+preferences.presets.length);setName('');
              }}}>{w.save}</button>
          </div>
          <div className="theory-actions">
            <button type="button" className="button" disabled={saving || !safe} onClick={()=>void save({...preferences,default:config})}>{t.setDefault}</button>
            <button type="button" className="button" disabled={saving} onClick={()=>{
              select(mode==='syntax'?'basic':'traditional');setDisplay(initialDisplay);setLanguage('en');
              void save({...preferences,default:undefined});
            }}>{t.reset}</button>
          </div>
        </AnimatedDetails>
        {mode === 'syntax' && <AnimatedDetails>
          <summary>{t.display}</summary>
          <div className="theory-grid">
            {(['indices','arrows','copies','empty','unary','intermediate','heads'] as const).map(key =>
              toggle(key === 'heads' ? 'X⁰' : t[key],display[key],value=>setDisplay({...display,[key]:value})))}
          </div>
          {choice('X′',display.prime,['prime','ascii'],prime=>setDisplay({...display,prime}),{prime:'X′',ascii:"X'"})}
        </AnimatedDetails>}
      </>}
      <AnimatedDetails>
        <summary>{t.skills}</summary>
        <div className="theory-grid">
          {skillPack.skills.map(({id,label,installed}) => toggle(label,installed,on=>update({...preferences,
            disabled:on ? preferences.disabled.filter(item=>item!==id) : [...preferences.disabled,id]})))}
        </div>
        {toggle(t.custom,!!preferences.customEnabled,customEnabled=>update({...preferences,customEnabled}))}
        {preferences.customEnabled && <div className="tree-field">
          <textarea dir="auto" maxLength={3000} rows={3} aria-label={t.custom} value={preferences.custom ?? ''}
            onFocus={event=>event.target.scrollIntoView({block:'nearest'})}
            onChange={e=>update({...preferences,custom:e.target.value})}/>
        </div>}
      </AnimatedDetails>
      {allowed && <div ref={comparison} className="theory-comparison">
        <button type="button" aria-label={t.compare} aria-controls="theory-previews" aria-expanded={comparing} disabled={!preview.next}
          onClick={()=>setCompare(!compare)}>{t.compare}</button>
        <DisclosurePanel id="theory-previews" open={comparing}>{()=>preview.next && <div className="theory-compare">
          <TreePreview title={t.before} tree={tree} locale={locale}/>
          <TreePreview title={t.after} tree={{...preview.next,analysis:{...preview.next.analysis!,display}}} locale={locale}/>
        </div>}</DisclosurePanel>
      </div>}
    </div>
    {(error || preview.error) ? <p className="error" role="alert">{error || preview.error}</p>
      : status && <p role="status">{status}</p>}
    <div className="theory-actions">
      <button type="button" className="primary" disabled={saving || !!preview.error} onClick={()=>void commit()}>{allowed ? t.apply : w.save}</button>
    </div>
  </dialog>,document.body);
}
