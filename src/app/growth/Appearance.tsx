import { useId, useMemo, useRef } from 'react';
import { previewAt } from '../../growth/progress';
import { Accessory, Pot } from './Decorations';
import { Background } from './Background';
import { Ground } from './Setting';
import { Artwork } from './Artwork';
import { ColorField } from './ColorField';
import { choices, defaultLook, type Appearance } from '../../growth/appearance';
import { capabilities } from '../../growth/work';
import { layerParts, stylesFor } from './Style';
import { SettingsPicker } from '../SettingsPicker';
import type { Draft } from './Preview';
import { rangeStyle } from './Preview';
import { workColors, type Copy } from './copy';

const schemes=[
  ['#295845','#60916d','#e3ad49','#e49476','#8ab99c'],
  ['#314a65','#81a9c1','#edd1a5','#bc7754','#7188ad'],
  ['#603f66','#a7769a','#e89578','#deb674','#817aa3'],
  ['#764735','#d78c53','#efc780','#99645c','#61857c'],
];
type Choice='variant'|keyof typeof choices;

type ChoiceValue=NonNullable<Appearance[Choice]>;
function Sample({draft,kind,value}:{draft:Draft;kind:Choice;value:ChoiceValue}){
  const prefix=useId().replace(/\W/g,'')+'-';
  const {work}=draft.prepared;
  const empty=value==='bare'||value==='none'||value==='clear';
  const box=empty?'0 0 64 44':kind==='base'?'43 121 154 59':kind==='accessory'?'-31 -17 62 42':
    kind==='ground'?'0 108 240 88':'0 0 240 180';
  return <span className="growth-sample" aria-hidden="true">
    {kind==='variant'?<Artwork thumbnail prepared={draft.prepared} state={previewAt(work.thumbnail)}
      look={{colors:draft.look.colors,variant:value as Appearance['variant']}} label=""/>:
      <svg viewBox={box} fill="none" strokeLinecap="round" strokeLinejoin="round">
        {empty?<path d="M21 33L43 11" stroke="currentColor" strokeWidth="1.8" opacity=".44"/>:
          kind==='base'?<Pot base={value as Appearance['base']}/>:
          kind==='accessory'?<Accessory item={value as Appearance['accessory']} x={0} y={0}/>:
          kind==='ground'?<Ground plant={work.category==='plant'} item={value as Appearance['ground']}/>:
          <Background scene={value as Appearance['scene']} prefix={prefix}/>}
      </svg>}
  </span>;
}

export function AppearancePanel({draft,t,edit,confirm,reduced}:{draft:Draft;t:Copy;confirm:string;reduced:boolean;edit:(look:Appearance,record?:boolean)=>void}) {
  const {look,prepared:{work}}=draft;
  const alternate=look.variant==='alternate';
  const info=useMemo(()=>{
    const parts=layerParts(work,alternate);
    const channels=new Set(parts.flatMap(p=>p.paths?.flatMap(path=>[path.fill,path.stroke])??[]));
    const available=capabilities({...work,parts});
    return {...available,colors:available.colors.filter(key=>channels.has('$'+key)),neck:parts.some(p=>p.id==='neck')};
  },[work,alternate]);
  const gesture=useRef<{key:string;recorded:boolean}|undefined>(undefined);
  const values={...defaultLook,...look};
  const customized=Object.entries(look).some(([key,value])=>
    key==='colors'?Object.keys(look.colors??{}).length>0:value!==defaultLook[key as keyof Appearance]);
  const colors=workColors(work,look,draft.brand);
  const styles=useMemo(()=>stylesFor(work),[work]);
  const presets=useMemo(()=>schemes.map((scheme,i)=>Object.fromEntries(info.colors.map((key,index)=>[key,
    key==='ink'?'#242432':key==='bib'?['#f2e9c7','#ffedd8','#ffe0ce','#faf0de'][i]:scheme[index%scheme.length]]))),[info]);
  function choice(key:Choice) {
    const options=key==='variant'?styles:choices[key];
    return <SettingsPicker floating label={key==='variant'?t.design:t[key]} value={key==='variant' && !styles.some(v=>v===values.variant)?'standard':values[key]}
      onChange={value=>{if(value!==values[key])edit({...look,[key]:value});}} options={options.map(option=>({value:option,label:t[option],preview:<Sample draft={draft} kind={key} value={option}/>}))}/>;
  }
  function slider(key:'intensity'|'effects',max:number){
    return <label className="growth-field"><span>{t[key]}</span>
      <input className="growth-range" type="range" style={rangeStyle(values[key],max)} aria-label={t[key]} aria-valuetext={Math.round(values[key]*100)+'%'} min="0" max={max} step=".05" value={values[key]}
        disabled={key==='intensity' && reduced}
        onPointerDown={()=>{gesture.current={key,recorded:false};}} onPointerUp={()=>{gesture.current=undefined;}}
        onPointerCancel={()=>{gesture.current=undefined;}} onKeyDown={()=>{gesture.current=undefined;}}
        onChange={e=>{
          const drag=gesture.current;
          edit({...look,[key]:e.target.valueAsNumber},!drag?.recorded);
          if(drag?.key===key)drag.recorded=true;
        }}/>
      <span dir="ltr">{Math.round(values[key]*100)}%</span></label>;
  }
  return <div className="growth-options">
    {!!info.colors.length && <fieldset><legend>{t.colors}</legend>
      {info.colors.some(key=>key!=='ink') && <div className="growth-presets">
        {presets.map((next,i)=>{
          const selected=info.colors.every(key=>next[key]===colors[key]);
          return <button type="button" key={i} aria-label={t.palette+' '+(i+1)} aria-pressed={selected}
            onClick={()=>{if(!selected)edit({...look,colors:{...look.colors,...next}});}}>
            {[...new Set(Object.values(next))].map(c=><span key={c} style={{backgroundColor:c}}/>)}
          </button>;
        })}
      </div>}
      <div className="growth-colors">{info.colors.map(key=>
        <ColorField t={t} confirm={confirm} name={Object.hasOwn(t.channels,key)?t.channels[key as keyof Copy['channels']]:key} key={key}
          value={colors[key]} update={(value,record)=>edit({...look,colors:{...look.colors,[key]:value}},record)}/>)}</div>
    </fieldset>}
    <fieldset className="growth-choices">
      <legend className="sr-only">{t.appearance}</legend>
      {styles.length>1 && choice('variant')}
      {work.category==='plant'?choice('base'):info.neck && choice('accessory')}
      {choice('scene')}{choice('ground')}
    </fieldset>
    {(info.idle || info.grow || info.tap || info.effects) && <fieldset>
      <legend>{t.motion}</legend>
      <div className="growth-motion">
        {info.idle && <label className="growth-toggle"><span>{t.idle}</span><input type="checkbox" disabled={reduced} checked={values.idle} onChange={e=>edit({...look,idle:e.target.checked})}/></label>}
        {(info.idle || info.grow || info.tap) && slider('intensity',1.5)}
        {info.effects && slider('effects',1)}
      </div>
      {reduced && (info.idle || info.grow || info.tap) && <span className="muted">{t.disabled}</span>}
    </fieldset>}
    <button type="button" className="growth-text" disabled={!customized} onClick={()=>edit({})}>{t.reset}</button>
  </div>;
}
