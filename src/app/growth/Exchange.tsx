import { useRef, useState, type ReactNode } from 'react';
import type { Locale } from '../../shared/locale';
import { messages } from '../../locales';
import { SettingsPicker } from '../SettingsPicker';
import { WritingIcon } from '../writing/WritingIcon';
import { isBuiltin } from '../../growth/catalogue';
import { checkWork, limits, newId, type Work } from '../../growth/work';
import { canAddStage, imageLabel, importWork, addStage, exportPackage, workText } from '../../growth/exchange';
import { downloadBlob, downloadTextFile } from '../downloadTextFile';
import { growthCopy, localWork, workColors, workName } from './copy';
import type { Prepared } from '../../growth/assets';
import type { Draft } from './Preview';

type Props={
  draft:Draft; locale:Locale; input:string; change:(s:string,editing?:string)=>void;
  run:(fn:()=>Promise<Prepared>, keep:boolean, source?:File|string)=>void;
  fail:(error:unknown)=>void; duplicate?:()=>void; error:string; repair?:ReactNode;
};
export function Exchange({draft,locale,input,change,run,fail,duplicate,error,repair}:Props){
  const {work}=draft.prepared,t=growthCopy[locale],tools=messages('treeDiagram')[locale];
  const built=isBuiltin(work.id);
  const [kind,choose]=useState(work.category);
  const category=built?kind:work.category;
  const file=useRef<HTMLInputElement>(null), extra=useRef<HTMLInputElement>(null);
  const editor=useRef<HTMLTextAreaElement>(null);
  const pending=!!input.trim();
  const canExport=!pending && !!work.name.trim();
  const canExtend=canAddStage(work);
  const editable=()=>({...localWork(work,t),...(built?{id:newId(),revision:1}:{}),
    colors:workColors(work,draft.look,draft.brand)});
  function exportJson(){
    try{
      const data=checkWork(editable());
      downloadTextFile(data.id+'.json',workText(data),'application/json');
    }catch(error){fail(error);}
  }
  function edit(){
    const data=editable();
    change(workText(data),data.id);
    const field=editor.current!;
    field.focus({preventScroll:true});
    field.setSelectionRange(0,0);
    field.scrollTop=0;
  }
  return <div className="growth-exchange">
    <div className="growth-actions growth-file">
      <button type="button" className="button" title="JSON · ZIP · SVG · PNG · WebP · JPEG" onClick={()=>file.current?.click()}>
        <WritingIcon name="upload"/>{t.load}
      </button>
      {built && <SettingsPicker floating label={t.category} value={category} onChange={value=>choose(value as Work['category'])}
        options={[{value:'plant',label:t.plant},{value:'animal',label:t.animal}]}/>}
      <input hidden type="file" ref={file} aria-label={t.load} accept=".json,.zip,.svg,.png,.webp,.jpg,.jpeg" onChange={e=>{
        const value=e.target.files?.[0];e.target.value='';
        if(value)run(()=>importWork(value,category,t.static),false,value);
      }}/>
      {canExtend && <><button className="button" type="button" disabled={pending} onClick={()=>extra.current?.click()}>{t.addStage}</button>
        <input hidden type="file" ref={extra} aria-label={t.addStage} accept=".svg,.png,.webp,.jpeg,.jpg" onChange={e=>{
          const value=e.target.files?.[0];e.target.value='';
          if(value)run(async()=>addStage(work,(await importWork(value,category,t.static)).work,imageLabel(value.name,t.stages)),true);
        }}/></>}
    </div>
    <div className="growth-paste">
      <textarea ref={editor} dir="ltr" rows={6} aria-label={t.paste} placeholder={t.paste} spellCheck={false}
        autoCapitalize="off" autoCorrect="off" aria-invalid={!!error && pending} value={input}
        maxLength={limits.bytes} onChange={e=>change(e.target.value)}/>
      <div className="growth-actions">
        <button type="button" className="growth-text" onClick={pending?()=>change(''):edit}>{pending?tools.clear:t.edit}</button>
        <button type="button" className="button" onClick={()=>run(()=>importWork(input,category,t.static),false,input)} disabled={!pending}>{t.validate}</button>
      </div>
    </div>
    {error && <div className="growth-actions growth-response"><div className="growth-alert" role="alert" dir="auto">{error}</div>{repair}</div>}
    <div className="growth-actions growth-export" role="group" aria-label={workName(work,t)}>
      {duplicate && <button type="button" className="button" disabled={pending} onClick={duplicate}>{t.newCopy}</button>}
      <button type="button" className="button" disabled={!canExport} onClick={()=>{const data=editable();void exportPackage(data).then(blob=>downloadBlob(data.id+'.zip',blob)).catch(fail);}}>{tools.export} ZIP</button>
      <button type="button" className="button" disabled={!canExport} onClick={exportJson}>{tools.export} JSON</button>
    </div>
    {(work.license || work.author || work.source) && <p className="muted"><bdi>{[work.author,work.source,work.license].filter(Boolean).join(' · ')}</bdi></p>}
  </div>;
}
