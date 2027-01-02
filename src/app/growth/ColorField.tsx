import { isImeKey } from '../ime';
import { useId, useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import { hex } from '../../growth/appearance';
import { useExitPresence } from '../DisclosurePanel';
import { RangeInput } from '../RangeInput';
import { dismissOnScroll, editorPickerViewport, pickerMenuPosition } from '../SettingsPicker';
import { WritingIcon } from '../writing/WritingIcon';
import type { Copy } from './copy';
import { fromHsv, rgb, toHex, toHsv, type Hsv } from './color';

type Props = {
  name:string; value:string; t:Copy; confirm:string;
  update:(color:string,record:boolean)=>void;
};
type Dropper = new()=>{open:(options:{signal:AbortSignal})=>Promise<{sRGBHex:string}>};
const clamp=(n:number)=>Math.max(0,Math.min(1,n));

function position(popup:HTMLElement,button:HTMLElement,opening=false) {
  const visual=window.visualViewport;
  const screen={left:visual?.offsetLeft??0,top:visual?.offsetTop??0,width:visual?.width??innerWidth,height:visual?.height??innerHeight};
  // Reserve four touch targets, gaps and screen insets. The keyboard may displace the preview.
  const measure=()=>editorPickerViewport(button,screen,222);
  let bounds=measure();
  if(opening && bounds?.revealBy){
    window.scrollBy({top:bounds.revealBy,behavior:'instant'});
    bounds=measure();
  }
  const viewport=bounds??screen;
  popup.toggleAttribute('data-compact',viewport.height<238 && viewport.width>=500);
  popup.style.maxWidth=Math.max(0,viewport.width-16)+'px';
  popup.style.maxHeight=Math.max(0,viewport.height-16)+'px';
  const anchor=button.parentElement!.getBoundingClientRect();
  const rtl=getComputedStyle(button).direction==='rtl';
  const pos=pickerMenuPosition(anchor,popup.getBoundingClientRect(),viewport,rtl?'right':'left');
  popup.style.left=pos.left+'px';
  popup.style.top=pos.top+'px';
  const field=document.activeElement;
  if(popup.scrollHeight>popup.clientHeight && field instanceof HTMLInputElement && popup.contains(field)){
    const bounds=field.getBoundingClientRect();
    if(bounds.bottom>pos.top+popup.clientHeight)popup.scrollTop+=bounds.bottom-pos.top-popup.clientHeight+4;
    else if(bounds.top<pos.top)popup.scrollTop+=bounds.top-pos.top-4;
  }
}

export function ColorField({name,value,t,confirm,update}:Props) {
  const trigger=useRef<HTMLButtonElement>(null),menu=useRef<HTMLDivElement>(null);
  const [open,setOpen]=useState(false);
  const [empty,clear]=useState<number>();
  const [hsv,setHsv]=useState(()=>toHsv(value));
  const first=useRef(true),id=useId(),present=useExitPresence(open,menu);
  const eyedropper=useRef<AbortController|null>(null);
  const pending=useRef<{id:number;x:number;y:number;frame:number}|undefined>(undefined);
  const EyeDropper=(window as Window & {EyeDropper?:Dropper}).EyeDropper;
  const channels=rgb(value);

  // Preserve hue at white and black. Keep rounded RGB values out of the drag loop.
  function close(){
    trigger.current?.focus({preventScroll:true});
    setOpen(false);
  }
  useLayoutEffect(()=>{
    if(!open || !menu.current || !trigger.current)return;
    const popup=menu.current,button=trigger.current;
    if(!popup.matches(':popover-open'))popup.showPopover();
    const place=()=>position(popup,button);
    position(popup,button,true);
    popup.querySelector('input')?.focus({preventScroll:true});
    const away=(e:Event)=>{
      if(e.target instanceof Node && !popup.contains(e.target) && !button.contains(e.target))setOpen(false);
    };
    const stop=dismissOnScroll(popup,close,{update:place,onViewportScroll:place});
    document.addEventListener('pointerdown',away);
    window.addEventListener('resize',place);
    window.visualViewport?.addEventListener('resize',place);
    return ()=>{
      stop();eyedropper.current?.abort();
      if(pending.current)cancelAnimationFrame(pending.current.frame);
      pending.current=undefined;
      document.removeEventListener('pointerdown',away);
      window.removeEventListener('resize',place);
      window.visualViewport?.removeEventListener('resize',place);
    };
  },[open]);

  function paint(color:string,next=toHsv(color,hsv.h)){
    setHsv(next);
    if(color===value)return;
    // One visit to the picker is one undo operation, even for long drags.
    update(color,first.current);first.current=false;
  }
  function adjust(partial:Partial<Hsv>){
    const next={...hsv,...partial};
    paint(fromHsv(next),next);
  }
  function pick(plane:HTMLDivElement,x:number,y:number){
    const {left,top,width,height}=plane.getBoundingClientRect();
    if(width && height)adjust({s:clamp((x-left)/width),v:clamp(1-(y-top)/height)});
  }
  // One preview per frame, and always apply the last sample before release.
  function move({currentTarget:plane,pointerId:id,clientX:x,clientY:y}:PointerEvent<HTMLDivElement>){
    if(!plane.hasPointerCapture(id))return;
    if(pending.current){pending.current.x=x;pending.current.y=y;return;}
    const frame=requestAnimationFrame(()=>{
      const point=pending.current;
      pending.current=undefined;
      if(point)pick(plane,point.x,point.y);
    });
    pending.current={id,x,y,frame};
  }
  function finish(event:PointerEvent<HTMLDivElement>){
    const point=pending.current;
    if(point?.id!==event.pointerId)return;
    cancelAnimationFrame(point.frame);
    pending.current=undefined;
    pick(event.currentTarget,point.x,point.y);
  }
  async function sample(){
    if(!EyeDropper)return;
    const controller=new AbortController();
    eyedropper.current=controller;
    try{
      const result=await new EyeDropper().open({signal:controller.signal});
      if(!controller.signal.aborted && hex.safeParse(result.sRGBHex).success)paint(result.sRGBHex);
    }catch{ /* Native cancellation or denial leaves manual controls available. */ }
    finally{eyedropper.current=null;}
  }
  return <div className="growth-color" onBlur={event=>{
    if(event.relatedTarget && !event.currentTarget.contains(event.relatedTarget))setOpen(false);
  }}>
    <button ref={trigger} type="button" className="growth-swatch" aria-label={name} aria-description={value}
      aria-haspopup="dialog" aria-expanded={open} aria-controls={open?id:undefined}
      onClick={()=>{
        if(open){close();return;}
        first.current=true;clear(undefined);setHsv(toHsv(value));setOpen(true);
      }}>
      <bdi>{name}</bdi><span className="growth-paint" style={{backgroundColor:value}}/>
    </button>
    {present && <div ref={menu} id={id} className="setting-menu growth-picker" popover="manual" role="dialog" tabIndex={-1} aria-label={name}
      inert={!open} aria-hidden={!open} data-open={open}
      onKeyDown={event=>{
        if(isImeKey(event.nativeEvent))return;
        if(event.key==='Escape' || event.key==='Enter' && event.target instanceof HTMLInputElement){
          event.preventDefault();close();
        }
      }}>
      <div className="growth-plane" dir="ltr" style={{backgroundColor:`hsl(${hsv.h} 100% 50%)`}}
        onPointerDown={event=>{
          if(event.button!==0 || !event.isPrimary)return;
          event.preventDefault();event.currentTarget.setPointerCapture(event.pointerId);
          pick(event.currentTarget,event.clientX,event.clientY);
        }}
        onPointerMove={move} onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish}>
        <input className="sr-only" type="range" aria-label={t.saturation} value={Math.round(hsv.s*100)}
          aria-valuetext={Math.round(hsv.s*100)+'%'} onChange={e=>adjust({s:e.target.valueAsNumber/100})}
          onKeyDown={e=>{
            if(e.key==='ArrowUp' || e.key==='ArrowDown'){
              e.preventDefault();adjust({v:clamp(hsv.v+(e.key==='ArrowUp'?1:-1)/100)});
            }
          }}/>
        <input className="sr-only" type="range" aria-label={t.brightness} aria-orientation="vertical" value={Math.round(hsv.v*100)}
          aria-valuetext={Math.round(hsv.v*100)+'%'} onChange={e=>adjust({v:e.target.valueAsNumber/100})}/>
        <span style={{left:hsv.s*100+'%',top:(1-hsv.v)*100+'%',backgroundColor:value}}/>
      </div>
      <div className="growth-hue">
        <RangeInput dir="ltr" className="growth-range" max={360} value={Math.round(hsv.h)}
          aria-label={t.hue} aria-valuetext={Math.round(hsv.h)+'°'} onChange={e=>adjust({h:e.target.valueAsNumber})}/>
      </div>
      <div className="growth-rgb" dir="ltr">
        {channels.map((channel,i)=><label key={i}>{'RGB'[i]}
          <input type="number" min="0" max="255" inputMode="numeric" value={empty===i?'':channel}
            onFocus={e=>e.currentTarget.select()} onBlur={()=>clear(undefined)} onChange={e=>{
              if(!e.target.value){clear(i);return;}
              clear(undefined);
              const n=e.target.valueAsNumber;
              if(!Number.isInteger(n) || n<0 || n>255)return;
              paint(toHex(channels.map((c,j)=>i===j?n:c)));
            }}/>
        </label>)}
      </div>
      <div className="growth-pick-actions">
        <span className="growth-paint" style={{backgroundColor:value}}/>
        <HexInput value={value} label="HEX" onColor={paint}/>
        {EyeDropper && <button type="button" className="growth-icon" aria-label={t.eyedropper} title={t.eyedropper} onClick={()=>void sample()}>
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m14 10 5-5a2 2 0 0 0-3-3l-5 5m-2-1 8 8M12 9l-8 8-1 4 4-1 8-8"/></svg>
        </button>}
        <button type="button" className="growth-icon" aria-label={confirm} onClick={close}><WritingIcon name="check"/></button>
      </div>
    </div>}
    <HexInput inline value={value} label={name+' HEX'} onColor={paint}
      onFocus={()=>{first.current=true;setOpen(false);}}/>
  </div>;
}

function HexInput({value,label,onColor,onFocus,inline}:{
  value:string;label:string;onColor:(color:string)=>void;onFocus?:()=>void;inline?:boolean;
}){
  const [typing,setTyping]=useState<string>();
  const input=typing??value;
  const normalized=(v:string)=>v.startsWith('#')?v:'#'+v;
  return <input type={inline?'text':undefined} dir="ltr" aria-label={label} spellCheck={false} autoCapitalize="off"
    value={input} maxLength={7} aria-invalid={!hex.safeParse(normalized(input)).success}
    onFocus={e=>{onFocus?.();e.currentTarget.select();}} onBlur={()=>setTyping(undefined)}
    onKeyDown={e=>{
      if(isImeKey(e.nativeEvent))return;
      if(e.key==='Escape' || e.key==='Enter'){
        setTyping(undefined);
        if(inline)e.currentTarget.blur();
      }
    }}
    onChange={e=>{
      const color=hex.safeParse(normalized(e.target.value));
      setTyping(color.success?undefined:e.target.value);
      if(color.success && color.data!==value)onColor(color.data);
    }}/>;
}
