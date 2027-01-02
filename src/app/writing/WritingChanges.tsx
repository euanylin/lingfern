import { memo, Suspense } from 'react';
import type { WritingRevision } from '../../shared/writing';
import type { WritingFormat, WordPatches } from '../../shared/wordAssistant';
import type { WritingCopy } from './copy';
import type { DocumentSelection } from './offsets';
import type { WritingDiffProps } from './WritingDiff';
import { downloadTextFile } from '../downloadTextFile';
import { fileStem } from './files';
import { lazyPreview } from './lazyPreview';
import { ChangeDetails, ChangeReceipt } from './ChatControls';
import { AssistantMark } from './AssistantMark';
import { WritingIcon } from './WritingIcon';

export type Proposal = {
  id: string; turn:number; base?: WritingRevision; title: string; before: string; after: string; full: string;
  storyNumbers?: ReadonlyMap<string, number>;
  wordPatches?: WordPatches; format?: WritingFormat; word?: DocumentSelection['word']; start?:number; end?:number; alternative?:boolean; summary?:string;
};

const WritingDiff = memo(lazyPreview<WritingDiffProps>(() => import('./WritingDiff'), props =>
  <pre>{'text' in props ? props.text : props.change.before+'\n\n'+props.change.after}</pre>));

export function ProposalHistory({title,text}: {title:string; text:string}) {
  return <ChangeDetails label={title} fallback={text}>
    <WritingDiff text={text}/>
  </ChangeDetails>;
}

function properties(format:WritingFormat,t:WritingCopy) {
  const values:{label:string;value:string|number}[]=[];
  const add=(label:string,value:string|number|boolean|undefined)=>{
    if (value!==undefined) values.push({label,value:typeof value==='boolean' ? value ? '✓' : '×' : value});
  };
  add(t.wordFont,format.font);
  add(t.wordFontSize,format.size);
  add(t.fmtBold,format.bold);
  add(t.fmtItalic,format.italic);
  add(t.fmtUnderline,format.underline);
  add(t.fmtStrike,format.strike);
  if (format.align) add(t.wordAlignment,{left:t.wordAlignLeft,center:t.wordAlignCenter,right:t.wordAlignRight,justify:t.wordAlignJustify}[format.align]);
  if (format.style) add(t.wordParagraphFormat,format.style==='Heading1' ? t.styleHeading1 : format.style==='Heading2' ? t.styleHeading2 :
    format.style==='Normal' ? t.styleParagraph : format.style);
  add(t.wordParagraphFormat,format.direction?.toUpperCase());
  add(t.wordTextColor,format.color && (format.color==='auto' ? format.color : '#'+format.color));
  add(t.wordHighlight,format.highlight);
  if (format.script) add(format.script==='superscript' ? t.wordSuperscript : format.script==='subscript' ? t.wordSubscript :
    t.wordSuperscript+' / '+t.wordSubscript,format.script!=='baseline');
  if (format.lineRule && format.lineRule!=='multiple') {
    add(t.wordLineRule,format.lineRule==='exact' ? t.wordLineExact : t.wordLineMinimum);
    add(t.wordLineSpacingPoints,format.lineSpacing);
  } else add(t.wordLineSpacing,format.lineSpacing);
  add(t.wordSpaceBefore,format.spaceBefore);
  add(t.wordSpaceAfter,format.spaceAfter);
  add(t.wordStartIndent,format.leftIndent);
  add(t.wordEndIndent,format.rightIndent);
  add(t.wordFirstLineIndent,format.firstLineIndent);
  add(t.wordKeepNext,format.keepNext);
  add(t.wordKeepLines,format.keepLines);
  add(t.wordPageBreakBefore,format.pageBreakBefore);
  add(t.wordWidowControl,format.widowControl);
  add(t.wordContextualSpacing,format.contextualSpacing);
  const page=format.page;
  if (page) {
    if (page.orientation) add(t.wordPaper,page.orientation==='portrait' ? t.wordPortrait : t.wordLandscape);
    if (page.width) add(t.wordPaper,page.width+' × '+page.height+' cm');
    for (const [i,side] of (['top','right','bottom','left'] as const).entries()) {
      if (page[side]!==undefined) add([t.wordMarginTop,t.wordMarginRight,t.wordMarginBottom,t.wordMarginLeft][i],page[side]+' cm');
    }
  }
  return values;
}

function formatRows({paragraphs,...all}:WritingFormat,t:WritingCopy) {
  const common=properties(all,t);
  return [
    ...(common.length ? [{scope:'',values:common}] : []),
    ...(paragraphs ?? []).map(({from,to,quote,...style})=>({
      scope:t.paragraphRange.replace('{range}',from+(to && to!==from ? '–'+to : ''))+(quote ? '  “'+quote+'”' : ''),
      values:properties(style,t),
    })),
  ];
}

export function formatSummary(format:WritingFormat,t:WritingCopy) {
  return formatRows(format,t).map(({scope,values})=>[scope,...values.map(({label,value})=>label+' '+value)].filter(Boolean).join(' · ')).join('\n');
}

function wordLocation(target:string,t:WritingCopy,storyNumbers?:Proposal['storyNumbers']) {
  const labels:Record<string,string>={header:t.wordHeader,footer:t.wordFooter,
    footnote:t.wordFootnote,endnote:t.wordEndnote,comment:t.wordComment};
  const [,kind,number,paragraph]=/^([a-z]+)(\d+)(?:\.(\d+))?$/.exec(target) ?? [];
  const location=t.paragraphRange.replace('{range}',paragraph ?? number);
  if (kind==='p') return location;
  const ordinal=storyNumbers?.get(kind+number);
  return labels[kind]+(ordinal ? ' '+ordinal : '')+' · '+location;
}

export function patchSummary(patches:WordPatches,t:WritingCopy,storyNumbers?:Proposal['storyNumbers']) {
  return patches.map(({target,before,after})=>wordLocation(target,t,storyNumbers)+' · '+before+' → '+after).join('\n');
}

function ChangePreview({item,t}:{item:Proposal;t:WritingCopy}) {
  const {format,wordPatches,before}=item;
  if (wordPatches) return <div className="writing-target-changes">
    {wordPatches.map((patch,index)=><section key={index}>
      <strong>{wordLocation(patch.target,t,item.storyNumbers)}</strong>
      <WritingDiff change={patch} literal t={t}/>
    </section>)}
  </div>;
  const styleOnly=format && item.full===item.base?.markdown;
  return <>
    {styleOnly && item.start!==undefined && <blockquote dir="auto" className="writing-selection-quote"><WritingDiff text={before}/></blockquote>}
    {format && <div className="writing-format-changes">
      {formatRows(format,t).map(({scope,values},i)=><div key={i}>
        {scope && <bdi>{scope}</bdi>}
        <dl>{values.map(({label,value},j)=><div key={j}>
          <dt>{label}</dt><dd dir="auto">{value}</dd>
        </div>)}</dl>
      </div>)}
    </div>}
    {!styleOnly && <WritingDiff change={item} t={t}/>}
  </>;
}

export function AppliedChanges({items,label,t,disabled,undo}:{
  items:Proposal[];label:string;t:WritingCopy;disabled:boolean;undo:()=>void;
}) {
  return <div className="writing-chat-message" data-role="assistant">
    <ChangeReceipt label={label} t={t} disabled={disabled} undo={undo}>
      {()=>items.map(item=><div key={item.id} className="writing-receipt-detail">
        <strong dir="auto">{item.title}</strong>
        <ChangePreview item={item} t={t}/>
      </div>)}
    </ChangeReceipt>
  </div>;
}

export function PendingChanges({items,t,busy,blocked,recover,accept,reject}:{
  items:Proposal[];t:WritingCopy;busy:boolean;blocked:boolean;recover:boolean;
  accept:(items:Proposal[])=>void;reject:(item:Proposal)=>void;
}) {
  if (!items.length) return null;
  return <Suspense fallback={<AssistantMark thinking/>}><div className="writing-proposals">
    {items.map((item,index)=><article className="writing-proposal" key={item.id+'-'+index}>
      <h3><WritingIcon name="document"/><span dir="auto">{item.alternative && (index+1)+' · '}{item.title}</span></h3>
      <ChangePreview item={item} t={t}/>
      <div className="writing-actions">
        <button type="button" className="primary" disabled={blocked || busy} onClick={()=>accept([item])}>
          <WritingIcon name="check"/>{t.accept}
        </button>
        <button type="button" className="button" disabled={busy} onClick={()=>reject(item)}>
          <WritingIcon name="close"/>{t.reject}
        </button>
        {recover && item.full && item.full!==item.base?.markdown &&
          <button type="button" className="button writing-export-change" onClick={()=>
            downloadTextFile(fileStem(item.title)+'.md',item.full,'text/markdown')}><WritingIcon name="download"/>{t.export} Markdown</button>}
      </div>
    </article>)}
    {items.length>1 && !items.some(item=>item.alternative) && <div className="writing-actions">
      <button type="button" className="primary" disabled={blocked || busy} onClick={()=>accept(items)}>
        <WritingIcon name="check"/>{t.acceptAll}
      </button>
    </div>}
  </div></Suspense>;
}
