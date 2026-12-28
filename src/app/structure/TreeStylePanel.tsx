import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactElement, type RefObject } from 'react';
import type { TreeDiagram } from '../../shared/tree-diagram';
import { regroupBrackets } from '../../shared/tree-notation';
import { messages } from '../../locales';
import type { Locale } from '../../shared/locale';
import { defaultTreeStyle, treeFontSizes, type TreeDisplay, type TreeStyle } from '../../shared/tree-theory';
import { SettingsPicker } from '../SettingsPicker';
import { RangeInput } from '../RangeInput';
import { treeStyleOptions } from './treeStyleOptions';
import { StyleChecks } from './StyleChecks';
import { TreeResetButton } from './TreeResetButton';

type Props = {
  locale:Locale; display:TreeDisplay; disabled:boolean;
  tree:TreeDiagram; generated:boolean; brackets:boolean; groupingSource?:string;
  apply:(next:TreeDisplay,resetStyle?:boolean)=>void;
};
const styleKeys = Object.keys(defaultTreeStyle) as (keyof TreeStyle)[];
export function TreeStylePanel({ locale,display,disabled,apply,tree,generated,brackets,groupingSource }:Props) {
  const t = messages('treeDiagram')[locale], labels = t.appearance;
  const style = display.style ?? defaultTreeStyle;
  const showReset = styleKeys.some(key=>style[key]!==defaultTreeStyle[key]);
  const alignTrigger = useRef<HTMLButtonElement>(null);
  const change = (next:TreeStyle) => apply({...display,style:next});
  const targets = useMemo(()=>treeStyleOptions(tree,generated),[tree,generated]);
  // Keep the same rows throughout the disclosure's closing transition.
  const canRegroup = useMemo(()=>!!groupingSource && !!regroupBrackets(groupingSource,!style.phrases),[groupingSource,style.phrases]);
  const available = {...targets,highlight:brackets,live:brackets,phrases:targets.phrases || canRegroup};
  const option = (key:'align'|'font'|'size', choices:readonly (string|number)[]) =>
    <SettingsPicker floating label={labels[key]} value={String(style[key])} disabled={disabled}
      triggerRef={key==='align' ? alignTrigger : undefined}
      options={choices.map(value=>({value:String(value),label:typeof value === 'number' ? String(value) : labels[value as keyof typeof labels]}))}
      onChange={value=>change({...style,[key]:key === 'size' ? Number(value) : value})}/>;
  return <section className="tree-style" data-reset={showReset} aria-label={labels.title}>
    <div className="tree-style-options">
      {option('align',['top','leaves','bottom'])}
      {option('font',['sans-serif','serif','monospace'])}
      {option('size',treeFontSizes)}
      <label className="tree-spacing"><span>{labels.spacing}</span>
        <RangeInput min={75} max={150} value={style.spacing} disabled={disabled}
          aria-label={labels.spacing} aria-valuetext={style.spacing+'%'}
          onChange={e=>change({...style,spacing:e.currentTarget.valueAsNumber})}/>
        <bdi dir="ltr">{style.spacing}%</bdi>
      </label>
    </div>
    <TreeResetButton className="tree-style-reset" locale={locale} visible={showReset} disabled={disabled} onClick={()=>{
      alignTrigger.current?.focus({preventScroll:true});
      apply({...display,style:defaultTreeStyle},true);
    }}/>
    <StyleChecks>
      {(['arrows','color','numbering','triangles','terminals','highlight','live','phrases'] as const).filter(key=>available[key]).map(key =>
        <label key={key} data-option={key} className="theory-check">
          <input type="checkbox" disabled={disabled} checked={key === 'arrows' ? display.arrows : style[key]}
            onChange={e=>key === 'arrows' ? apply({...display,arrows:e.target.checked}) : change({...style,[key]:e.target.checked})}/>
          {key === 'arrows' ? t.movementArrows : labels[key]}
        </label>)}
    </StyleChecks>
  </section>;
}

// Highlight only the innermost balanced phrase. Ignore literal brackets in
// quoted labels, including quotes escaped by doubling them.
export function bracketContext(value:string, caret = -1) {
  const stack:number[] = [];
  let unmatched = 0, range: readonly [number,number] | undefined;
  let quoted = false;
  for (let i=0;i<value.length;i++) {
    const char = value[i];
    if (char === '"') {
      if (quoted && value[i+1] === '"') i++;
      else quoted = !quoted;
    } else if (!quoted && (char === '[' || char === '(')) stack.push(i);
    else if (!quoted && (char === ']' || char === ')')) {
      const start = stack.pop();
      if (start === undefined || value[start] !== (char === ']' ? '[' : '(')) unmatched++;
      else if (!range && start <= caret && caret <= i) range = [start,i+1];
    }
  }
  return {range,unmatched:unmatched+stack.length};
}

export function BracketHighlight({field,children,enabled,value}:{
  field:RefObject<HTMLTextAreaElement|null>; children:ReactElement; enabled:boolean; value:string;
}) {
  const [caret,setCaret] = useState(-1);
  const overlay = useRef<HTMLSpanElement>(null);
  const range = enabled && caret >= 0 ? bracketContext(value,caret).range : undefined;
  const sync = () => {
    if (overlay.current && field.current) {
      overlay.current.scrollTop = field.current.scrollTop;
      overlay.current.scrollLeft = field.current.scrollLeft;
    }
  };
  useLayoutEffect(sync);
  useEffect(()=>{
    const input = field.current;
    if (!input || !enabled) return;
    const update = () => setCaret(input.selectionStart === input.selectionEnd ? input.selectionStart : -1);
    const clear = () => setCaret(-1);
    input.addEventListener('scroll',sync);
    input.addEventListener('focus',update);
    input.addEventListener('selectionchange',update);
    input.addEventListener('blur',clear);
    if (document.activeElement === input) update();
    return ()=>{
      input.removeEventListener('scroll',sync);
      input.removeEventListener('focus',update);
      input.removeEventListener('selectionchange',update);
      input.removeEventListener('blur',clear);
    };
  },[enabled,field]);
  return <span className="tree-highlight" dir="ltr">
    {children}
    {range && <span className="tree-highlight-layer" aria-hidden="true" ref={overlay}>
      {value.slice(0,range[0])}<mark>{value.slice(...range)}</mark>{value.slice(range[1])}
    </span>}
  </span>;
}
