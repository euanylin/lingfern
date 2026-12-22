import { followMotionPreference } from '../motion';
import { liveQuery } from 'dexie';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { emptyPreferences, matchingPreset, presetConfigKey, readPreferences, writePreferences, type TreePreferences } from '../../data/treePreferences';
import { messages } from '../../locales';
import type { Locale } from '../../shared/locale';
import { containsCredential } from '../../shared/assistant';
import { languageChoice, presetName, type SavedPreset } from '../../shared/treePreset';
import { analysisLanguages, diagramLanguage, selectedLanguage } from '../../shared/tree-language';
import { localTreeLanguages } from '../../data/treeAnalyzers';
import { convertTheory, convertible } from '../../shared/theory-conversion';
import { blankTree, editorForm, editorTheory, type TreeDiagram } from '../../shared/tree-diagram';
import { syntaxIssue } from '../../shared/tree-conformance';
import { treeClipboardText } from '../../shared/tree';
import { labelLines, layoutTree, scriptParts, treeEdgeLabelPoint, treeEdgePath, treeArrowPath, treeFamily, linePitch } from '../../shared/tree-render';
import { morphologyView } from '../../shared/morphology-view';
import { expandedSyntax, generatePhrases } from '../../shared/tree-phrases';
import {
  fitsTreeForm, formDefault, frameworkDefaults, initialDisplay, morphologyFrameworks, presetNames, presetOf, projections,
  syntaxForms, syntaxFrameworks, theoryConflict, theoryPresets, type Mode, type Preset, type SyntaxTheory, type TreeDisplay, type TreeTheory,
} from '../../shared/tree-theory';
import { AnimatedDetails } from '../AnimatedDetails';
import { CopyField } from '../CopyField';
import { DisclosurePanel } from '../DisclosurePanel';
import { closeModal, isBackdropClick, showModal } from '../modal';
import { SettingsPicker } from '../SettingsPicker';
import { SingleLineField } from '../SingleLineField';
import { WritingIcon } from '../writing/WritingIcon';
import { treeSkillPack } from './skills';
import { TreeResetButton } from './TreeResetButton';

const syntaxNames = {traditional:'PSG',xbar:'X-bar',gb:'GB',minimalist:'MP'};
function presetLabel(preset:TreeTheory) {
  if (preset.mode === 'morphology') return frameworkLabels[preset.framework];
  if (preset.lexical) return 'BPS';
  return [(preset.framework === 'gb' || preset.framework === 'minimalist') && syntaxNames[preset.framework],
    preset.dp ? 'DP' : 'NP',preset.littleV && 'vP',preset.clause,
    preset.cp === 'root' ? 'CP' : preset.cp === 'embedded' && '(CP)'].filter(Boolean).join(' ');
}
const frameworkLabels: Record<TreeTheory['framework'],string> = {
  traditional:'Phrase Structure Grammar',xbar:'X-bar',gb:'Government and Binding',minimalist:'Minimalist Program',
  morpheme:'Morpheme-based',lexeme:'Lexeme-based',arrangement:'Item and Arrangement',process:'Item and Process',
  paradigm:'Word and Paradigm',distributed:'Distributed Morphology',
};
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
  if (preset === 'intro') return 'PSG (CP)';
  if (preset === 'gb') return 'GB';
  if (preset === 'bare') return 'BPS';
  if (preset === 'minimalist') return 'MP';
  return [syntaxNames[theory.framework],theory.dp && 'DP',
    theory.clause !== 'S' && theory.clause,theory.cp === 'root' && 'CP',theory.littleV && 'vP'].filter(Boolean).join(' ');
}

function TreePreview({tree,stage,locale,generated}:{tree:TreeDiagram;stage:'before'|'after';locale:Locale;generated:boolean}) {
  const view = useMemo(()=>tree.nodes.length <= 240 ? layoutTree(morphologyView(tree,false),undefined,{compact:true,generated}) : undefined,[tree,generated]);
  const t = messages('structure')[locale];
  const title = t[stage];
  return <section>
    <b>{title}</b>
    {view && <div className="theory-graph" dir="ltr" role="region" aria-label={title}>
      <svg width={view.width} height={view.height} data-color={view.style?.color || undefined}
        viewBox={`0 0 ${view.width} ${view.height}`} strokeLinejoin="round" aria-hidden="true">
        {view.edges.map((edge,i)=><path key={i} fill="none" stroke={edge.movement ? 'var(--accent)' : 'currentColor'} strokeWidth={edge.movement ? 2 : 1.5} d={treeEdgePath(edge)}/>)}
        {view.edges.map((edge,i)=>edge.arrow && <path key={i} fill={edge.movement ? 'var(--accent)' : 'currentColor'} d={treeArrowPath(edge)}/>)}
        {view.edges.map((edge,i)=>edge.label && <text key={'role-'+i} {...treeEdgeLabelPoint(edge)}
          textAnchor="middle" dominantBaseline="central" fill="currentColor" fontSize={12}>{edge.label}</text>)}
        {view.nodes.map(node=>labelLines(node.label).map((line,i,lines)=>
          <text key={node.id+'-'+i} data-tone={node.tone} textAnchor="middle" dominantBaseline="central" x={node.x+node.width/2}
            y={node.y+node.height/2+linePitch(view.style)*(i-(lines.length-1)/2)} fill="currentColor"
            fontFamily={treeFamily(view.style)} fontSize={view.style?.size ?? 17}>
            {scriptParts(node.script?.base ?? line).map((part,j)=>part.script
              ? <tspan key={j} className="tree-script">{part.text}</tspan> : part.text)}
            {node.script && <tspan className="tree-script" dy={node.script.upper ? '-.5em' : '.3em'} fontSize="70%">{node.script.text}</tspan>}
          </text>))}
      </svg>
    </div>}
    <CopyField multiline text={treeClipboardText(tree,generated)} labels={{copy:stage==='before' ? t.copyBefore : t.copyAfter,
      copied:messages('mcpSettings')[locale].copied,failed:messages('treeDiagram')[locale].copyFailed}}/>
  </section>;
}

function PresetActions({preset,presets,locale,saving,change}:{
  preset:SavedPreset; presets:SavedPreset[]; locale:Locale; saving:boolean; change:(name?:string)=>Promise<boolean>;
}) {
  const w=messages('writing')[locale], deletion=messages('historyDeletion')[locale];
  const [edit,setEdit]=useState<'rename'|'delete'>();
  const [draft,setDraft]=useState('');
  const [failed,setFailed]=useState(false);
  const actions=useRef<HTMLDivElement>(null);
  const closingEdit=useRef<typeof edit>(undefined);
  const trimmed=draft.trim();
  const duplicate=presets.some(p=>p.id!==preset.id && p.name===trimmed);
  const invalid=edit==='rename' && (duplicate || trimmed===preset.name || !presetName.safeParse(trimmed).success);
  function finish() {
    closingEdit.current=edit;
    setEdit(undefined);
  }
  useLayoutEffect(()=>{
    const row=actions.current;
    const previous=closingEdit.current;
    if (!row || (!edit && !previous)) return;
    const field=row.querySelector('textarea');
    const choice=row.parentElement?.querySelector<HTMLButtonElement>('.setting-choice');
    if (edit) {
      (field ?? row.querySelector('button'))?.focus({preventScroll:true});
      field?.select();
      row.scrollIntoView({block:'nearest'});
    } else {
      choice?.focus({preventScroll:true});
      closingEdit.current=undefined;
    }
    if (!document.documentElement.hasAttribute('data-pointer-input') || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timing={duration:150,easing:'cubic-bezier(.23,1,.32,1)'};
    const animations=Array.from(row.querySelectorAll('svg'),icon=>icon.animate(
      [{opacity:.25,transform:'scale(.78)'},{opacity:1,transform:'scale(1)'}],timing));
    const label=field ?? (previous==='rename' && choice);
    if (label) animations.push(label.animate([{opacity:.25},{opacity:1}],timing));
    animations.forEach(animation=>followMotionPreference(animation));
    return ()=>animations.forEach(animation=>animation.cancel());
  },[edit]);
  async function confirm() {
    if (!edit || saving || invalid) return;
    // Keep focus inside the picker while its action buttons are disabled or removed.
    actions.current?.closest('.setting')?.querySelector<HTMLButtonElement>('.setting-trigger')?.focus({preventScroll:true});
    if (await change(edit==='rename' ? trimmed : undefined)) finish();
    else setFailed(true);
  }
  function start(action:'rename'|'delete') {
    setDraft(preset.name);setFailed(false);setEdit(action);
  }
  const rename=w.rename+' '+preset.name, remove=deletion.remove+' '+preset.name;
  return <div ref={actions} className="preset-actions" data-edit={edit}
    onKeyDown={event=>{
      if (edit && event.key==='Escape' && !event.nativeEvent.isComposing) {
        event.preventDefault();event.stopPropagation();
        if (!saving) finish();
      }
    }}>
    {!edit ? <>
      <button key="first" type="button" aria-label={rename} title={w.rename} disabled={saving} onClick={()=>start('rename')}><WritingIcon name="rename"/></button>
      <button key="last" type="button" aria-label={remove} title={deletion.remove} disabled={saving} onClick={()=>start('delete')}><WritingIcon name="trash"/></button>
    </> : <>
      {edit==='rename' && <SingleLineField aria-label={rename} dir="auto" value={draft} maxLength={48} pastedLineBreak=" "
        readOnly={saving} onChange={e=>{setDraft(e.target.value);setFailed(false);}}
        onKeyDown={e=>{if (e.key==='Enter') {e.preventDefault();void confirm();}}}/>}
      <button key={edit==='rename'?'first':'last'} type="button" aria-label={w.cancel} title={w.cancel} disabled={saving} onClick={finish}><WritingIcon name="close"/></button>
      <button key={edit==='rename'?'last':'first'} type="button" className="preset-confirm" disabled={saving || invalid} onClick={()=>void confirm()}
        aria-label={edit==='rename'?w.save:deletion.confirm} title={edit==='rename'?w.save:deletion.confirm}>
        <WritingIcon name={edit==='rename'?'check':'trash'}/>
      </button>
      {failed && <small role="alert">{w.saveError}</small>}
      {edit==='rename' && duplicate && <small role="alert">{messages('structure')[locale].presetExists}</small>}
    </>}
  </div>;
}

type Props = {
  tree:TreeDiagram; generated:boolean; pending?:boolean; canReparse?:boolean; profileId:string; locale:Locale; prefs:TreePreferences; current:()=>boolean;
  apply:(next:TreeDiagram,deferred?:boolean)=>void; applyDisplay:(display:TreeDisplay)=>void; close:()=>void;
};
export function TheoryPanel({tree,generated,pending,canReparse,profileId,locale,prefs,current,apply,applyDisplay,close}:Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const t = messages('structure')[locale], w = messages('writing')[locale];
  const info = tree.analysis!;
  const form = editorForm(tree);
  const [theory,setTheory] = useState<TreeTheory>(()=>editorTheory(tree));
  const [language,setLanguage] = useState(selectedLanguage(info));
  const resolved = useMemo(()=>language === selectedLanguage(info)
    ? {language:info.language,autoLanguage:info.autoLanguage} : diagramLanguage(tree,language),[tree,info,language]);
  const [display,setDisplay] = useState(info.display ?? initialDisplay);
  const [preferences,update] = useState(prefs);
  const [base,setBase] = useState(prefs);
  const [name,setName] = useState('');
  // Keep the selected revision while editing so a sync cannot silently change the update target.
  const [selected,setSelected] = useState<string | SavedPreset>(() =>
    matchingPreset(prefs.presets,{theory,display,language}) ?? presetOf(theory) ?? 'custom');
  const [changed,setChanged] = useState(false);
  const reproject = changed || (resolved.language !== info.language && !!tree.basis && info.theory?.mode === 'syntax');
  const [saving,setSaving] = useState(false);
  const [error,setError] = useState('');
  useEffect(()=>{
    if (preferences === base && !saving) { update(prefs);setBase(prefs); }
  },[prefs]);
  const conflict = theoryConflict(theory);
  const [compare,setCompare] = useState(false);
  const advanced = useRef<HTMLDetailsElement>(null);
  const comparison = useRef<HTMLDivElement>(null);
  const allowed = convertible(tree);
  const safe = allowed && !conflict && languageChoice.safeParse(language).success;
  const config = {theory,display,language};
  const {mode} = theory;
  const defaultId = formDefault(mode,form);
  const showReset = allowed && presetOf(theory)!==defaultId;
  const presetTrigger = useRef<HTMLButtonElement>(null);
  const skillPack = treeSkillPack(mode,locale,preferences.disabled);
  const codes = [...new Set(['auto',...analysisLanguages,...localTreeLanguages,language])];
  const languageNames = new Intl.DisplayNames(locale,{type:'language'});
  const custom = w.wordCustom.replace(/…$/u,'');
  const frameworks = syntaxFrameworks.filter(key=>syntaxForms[key] === form);
  const options = presetNames.filter(key => fitsTreeForm(theoryPresets[key],mode,form)).map(key => {
    const preset = theoryPresets[key];
    const group = preset.mode === 'morphology' ? undefined : preset.framework === 'traditional' ? 'PSG'
      : frameworkLabels[preset.framework];
    return {value:key as string,label:presetLabel(preset),group};
  });
  const visiblePresets = preferences.presets.filter(preset=>fitsTreeForm(preset.theory,mode,form));
  const original = typeof selected==='string' ? undefined : visiblePresets.find(p=>p.id===selected.id);
  const originalKey = original && presetConfigKey(original);
  const stale = original && typeof selected!=='string' && originalKey!==presetConfigKey(selected);
  const canUpdate = original && safe && !saving && !stale && !name.trim() && originalKey!==presetConfigKey(config);
  const duplicate = visiblePresets.some(p=>p.name===name.trim());
  const canSave = safe && !saving && presetName.safeParse(name).success && visiblePresets.length < 36 && !duplicate;
  const savedOptions = visiblePresets.map(preset => ({
    value:'user'+preset.id,label:preset.name,group:t.myPresets,
    actions:<PresetActions preset={preset} presets={visiblePresets} locale={locale} saving={saving} change={async name=>{
      const presets=preferences.presets.flatMap(p=>p.id!==preset.id ? [p] : name ? [{...p,name}] : []);
      if (!await save({...preferences,presets})) return false;
      if (!name && original?.id===preset.id) setSelected(presetOf(theory) ?? 'custom');
      return true;
    }}/>
  }));
  const choices=[...options,...savedOptions,{value:'custom',label:custom}];
  const selectedValue=original ? 'user'+original.id : typeof selected==='string' ? selected : presetOf(theory) ?? 'custom';
  const cancel = () => { if (!saving) closeModal(dialog.current,close); };
  useLayoutEffect(() => { showModal(dialog.current); },[]);
  const preview = useMemo<{next?:TreeDiagram; error?:string; deferred?:boolean}>(() => {
    if (!reproject || !allowed) return {next:tree};
    if (conflict) return {error:conflict};
    // A finished lexical BPS response may not have a recoverable category
    // graph. Save the target locally and wait for an explicit resubmission.
    const defer=()=>({deferred:true,next:{...blankTree(form),analysis:{
      mode:info.mode,original:'',convention:info.convention,...resolved,theory,preference:theory,
    }}});
    try {
      const input = {...expandedSyntax(tree),analysis:{...info,...resolved}};
      const next=convertTheory(input,theory);
      if (canReparse && changed && theory.mode==='syntax' && syntaxIssue(next,theory)) return defer();
      return {next};
    } catch (e) {
      const code = e instanceof Error ? e.message : '';
      if (canReparse && changed && ['TREE_MODE','TREE_RULE','TREE_YIELD'].includes(code)) return defer();
      return {error:code === 'TREE_YIELD' ? t.orderError : code === 'TREE_MODE' ? t.modeError : code === 'TREE_RULE' ? t.conflict : t.invalid};
    }
  },[tree,info,resolved,theory,conflict,t,reproject,allowed,canReparse,changed,form]);
  const after = useMemo(()=>{
    if (!preview.next) return;
    const next = {...preview.next,analysis:{...preview.next.analysis!,...resolved,display}};
    return generated || tree.phraseSource ? generatePhrases(next) : next;
  },[preview.next,resolved,display,generated,tree.phraseSource]);
  const nextAnalysis=pending || preview.deferred;
  const comparing = !nextAnalysis && compare && !!after;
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
    if (saving || !choices.some(option=>option.value === id)) return;
    const saved = visiblePresets.find(p=>id === 'user'+p.id);
    setError(''); setSelected(saved ?? id);
    if (saved) {
      setTheory(saved.theory); setLanguage(saved.language); setDisplay(saved.display); setChanged(true);
    } else if (id === 'custom') {
      const details = advanced.current;
      if (details && !details.open) details.querySelector('summary')?.click();
    } else {
      setTheory(theoryPresets[id as Preset]); setChanged(true);
    }
  }
  function change(next:TreeTheory) {
    if (!original) setSelected(presetOf(next) ?? 'custom');
    setChanged(true); setTheory(next); setError('');
  }
  function adjust(patch:Partial<SyntaxTheory>) {
    if (theory.mode !== 'syntax') return;
    change({...theory,lexical:undefined,...patch,...(patch.dp === false && {nullD:false}),
      ...(patch.clause === 'S' && {vpSubject:false}),...(patch.vpSubject && theory.clause === 'S' && {clause:'TP'})});
  }
  async function save(next: TreePreferences) {
    if (!current()) { setError(t.stale); return false; }
    if (next.custom && containsCredential(next.custom)) { setError(t.invalid); return false; }
    setSaving(true); setError('');
    try {
      const stored=await writePreferences(profileId,mode,base,next);
      setBase(stored); update(stored); return stored;
    } catch { setError(w.saveError); return false; }
    finally { setSaving(false); }
  }
  async function savePreset(action:'update'|'create') {
    if (action==='update' ? !canUpdate : !canSave) return;
    const target=action==='update' ? original : undefined;
    const id=target?.id ?? crypto.randomUUID();
    const presets=target
      ? preferences.presets.map(p=>p.id===id ? {...p,...config} : p)
      : [...preferences.presets,{...config,id,name:name.trim()}];
    const stored=await save({...preferences,presets});
    if (stored) {
      setSelected(stored.presets.find(p=>p.id===id)!);
      setName('');
    }
  }
  async function commit() {
    if (saving || !after) return;
    if (preferences !== base && !await save(preferences)) return;
    if (!current()) { setError(t.stale); return; }
    if (changed || language !== selectedLanguage(info)) apply(after,preview.deferred);
    else if (JSON.stringify(display) !== JSON.stringify(info.display ?? initialDisplay)) applyDisplay(display);
    closeModal(dialog.current,close);
  }
  const toggle = (label:string,value:boolean,onChange:(next:boolean)=>void,disabled=false) =>
    <label className="theory-check" key={label}><input type="checkbox" disabled={disabled} checked={value} onChange={e=>onChange(e.target.checked)}/><bdi>{label}</bdi></label>;
  function choice<T extends string>(label:string,value:T,items:readonly T[],onChange:(value:T)=>void,names:Partial<Record<T,string>> = {}) {
    return <SettingsPicker key={label} floating label={label} value={value} options={items.map(k=>({value:k,label:names[k] ?? k}))}
      onChange={value=>onChange(value as T)}/>;
  }
  const head = ['auto','initial','final'] as const;
  const dir = {auto:t.automatic,initial:t.headInitial,final:t.headFinal};
  return createPortal(<dialog ref={dialog} aria-labelledby="theory-title" className="offline-remove-dialog theory-panel" data-comparing={comparing || undefined}
    onCancel={e=>{e.preventDefault();cancel();}} onClick={e=>{if(isBackdropClick(e))cancel();}} onKeyDown={e=>e.stopPropagation()}>
    <div className="tree-shortcuts-heading"><h2 id="theory-title">{!allowed ? t.syntaxSkills : mode === 'syntax' ? t.syntaxTheory : t.morphologyTheory}</h2>
      <button type="button" className="button" disabled={saving} onClick={cancel}>{w.close}</button>
    </div>
    <div className="theory-body">
      {allowed && <>
        <div className="theory-presets" data-mode={mode} data-reset={showReset}>
          <SettingsPicker floating triggerRef={presetTrigger} label={t.preset} value={selectedValue} options={choices} onChange={select}/>
          <TreeResetButton locale={locale} visible={showReset} disabled={saving} onClick={()=>{
            presetTrigger.current?.focus({preventScroll:true});
            select(defaultId);
          }}/>
        </div>
        {choice(t.language,language,codes,setLanguage,Object.fromEntries(codes.map(code=>[code,code==='auto' ? t.automatic : languageNames.of(code) ?? code])))}
        <AnimatedDetails ref={advanced} resizeDialog>
          <summary>{t.advanced}</summary>
          {theory.mode === 'morphology' ? choice(t.framework,theory.framework,morphologyFrameworks,framework=>change({...theory,framework}),frameworkLabels)
            : <>
              {frameworks.length > 1 && choice(t.framework,theory.framework,frameworks,framework=>change(frameworkDefaults(theory,framework)),frameworkLabels)}
              {choice(t.clause,theory.clause,['S','IP','TP'],clause=>adjust({clause}))}
              {choice('CP',theory.cp,['off','embedded','root'],cp=>adjust({cp}),{off:'—',embedded:t.automatic,root:t.rootCP})}
              <div className="theory-grid">
                {toggle('DP',theory.dp,dp=>adjust({dp}))}
                {toggle('∅D',theory.nullD,nullD=>adjust({nullD}),!theory.dp)}
                {toggle(t.vpSubject,theory.vpSubject,vpSubject=>adjust({vpSubject}))}
                {toggle('vP',theory.littleV,littleV=>adjust({littleV}))}
              </div>
              {theory.projection === 'simple' && choice(t.branching,theory.branching,['binary','nary'],branching=>adjust({branching}),{binary:t.binary,nary:t.nary})}
              {choice(t.movement,theory.movement,['trace','copy'],movement=>adjust({movement}),{trace:t.trace,copy:t.copy})}
              {choice(t.head,theory.head,head,value=>adjust({head:value}),dir)}
              <AnimatedDetails resizeDialog>
                <summary>{t.direction}</summary>
                {(['NP','DP','VP','AP','PP','AdvP','CP','TP','IP'] as const).map(label=>choice(label,theory.heads?.[label] ?? 'auto',head,value=>{
                  const heads = {...theory.heads};
                  if (value === 'auto') delete heads[label]; else heads[label]=value;
                  adjust({heads:Object.keys(heads).length ? heads : undefined});
                },dir))}
              </AnimatedDetails>
              <div className="theory-grid theory-projections">{projections.map(tag=>toggle(tag,theory.functional.includes(tag),
                on=>adjust({functional:on ? [...theory.functional,tag] : theory.functional.filter(item=>item!==tag)})))}</div>
            </>}
          <div className="theory-save-group">
            {original && <button type="button" className="button" title={original.name} disabled={!canUpdate}
              onClick={()=>void savePreset('update')}>{t.updatePreset}</button>}
            <form className="theory-save" onSubmit={event=>{event.preventDefault();void savePreset('create');}}>
              <label className="backup-export-field">
                <SingleLineField maxLength={48} dir="auto" aria-label={w.extensionName} placeholder={w.extensionName}
                  pastedLineBreak=" " value={name} readOnly={saving} aria-invalid={duplicate || undefined} onChange={e=>setName(e.target.value)}/>
              </label>
              <button type="submit" className="button" disabled={!canSave}>{original ? w.fileSaveAs : w.save}</button>
            </form>
          </div>
          {stale && <p className="error" role="alert">{t.presetChanged}</p>}
          {duplicate && <p className="error" role="alert">{t.presetExists}</p>}
        </AnimatedDetails>
        {mode === 'syntax' && <AnimatedDetails resizeDialog>
          <summary>{t.display}</summary>
          <div className="theory-grid">
            {(['indices','arrows','copies','empty','unary','intermediate','heads'] as const).map(key =>
              toggle(key === 'heads' ? 'X⁰' : t[key],display[key],value=>setDisplay({...display,[key]:value})))}
          </div>
          {choice('X′',display.prime,['prime','ascii'],prime=>setDisplay({...display,prime}),{prime:'X′',ascii:"X'"})}
        </AnimatedDetails>}
      </>}
      <AnimatedDetails resizeDialog>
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
      {allowed && !nextAnalysis && <div ref={comparison} className="theory-comparison">
        <button type="button" aria-label={t.compare} aria-controls="theory-previews" aria-expanded={comparing} disabled={!preview.next}
          onClick={()=>setCompare(!compare)}>{t.compare}</button>
        <DisclosurePanel id="theory-previews" open={comparing}>{()=>after && <div className="theory-compare">
          <TreePreview stage="before" tree={tree} locale={locale} generated={generated}/>
          <TreePreview stage="after" tree={after} locale={locale} generated={generated && !reproject}/>
        </div>}</DisclosurePanel>
      </div>}
    </div>
    {(error || preview.error) && <p className="error" role="alert">{error || preview.error}</p>}
    <div className="theory-actions">
      <button type="button" className="primary" disabled={saving || !!preview.error} onClick={()=>void commit()}>{!allowed ? w.save : nextAnalysis ? t.nextAnalysis : t.apply}</button>
    </div>
  </dialog>,document.body);
}
