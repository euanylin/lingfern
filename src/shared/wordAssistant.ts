import { z } from 'zod';
import { wordSizePoints } from './wordSizes';

// The wire format uses points, except for page dimensions (cm) and multiple line spacing.
const pt = z.number().min(-1584).max(1584);
const space = z.number().min(0).max(1584);
const flag = z.boolean().optional();
export const highlightColors = ['none','black','blue','cyan','green','magenta','red','yellow','white',
  'darkBlue','darkCyan','darkGreen','darkMagenta','darkRed','darkYellow','darkGray','lightGray'] as const;
export const paragraphFlags = ['keepNext','keepLines','pageBreakBefore','widowControl','contextualSpacing'] as const;
const character = {
  font: z.string().trim().min(1).max(128).regex(/^[\p{L}\p{M}\p{N} ._()+-]+$/u).optional(),
  size: z.preprocess(wordSizePoints, z.number().min(1).max(1638).refine(value => Number.isInteger(value * 2))).optional(),
  bold: flag, italic: flag, underline: flag, strike: flag,
  color: z.string().regex(/^(?:#?[0-9a-fA-F]{6}|auto)$/).transform(value=>value==='auto' ? value : value.replace('#','').toUpperCase()).optional(),
  highlight: z.enum(highlightColors).optional(),
  script: z.enum(['baseline','superscript','subscript']).optional(),
};
const paragraph = {
  style: z.string().trim().min(1).max(128).optional(),
  align: z.enum(['left','center','right','justify']).optional(),
  direction: z.enum(['ltr','rtl']).optional(),
  lineSpacing: z.number().positive().max(1584).optional(),
  lineRule: z.enum(['multiple','exact','atLeast']).optional(),
  spaceBefore: space.optional(), spaceAfter: space.optional(),
  leftIndent: pt.optional(), rightIndent: pt.optional(), firstLineIndent: pt.optional(),
  keepNext: flag, keepLines: flag, pageBreakBefore: flag, widowControl: flag, contextualSpacing: flag,
};
const style = { ...character, ...paragraph };
const number = z.int().positive();
const cm = z.number().nonnegative().max(55.88);
const page = z.strictObject({
  width: cm.positive().optional(), height: cm.positive().optional(),
  orientation:z.enum(['landscape','portrait']).optional(),
  top:cm.optional(), right:cm.optional(), bottom:cm.optional(), left:cm.optional(),
}).refine(value => Object.keys(value).length > 0 && (value.width === undefined) === (value.height === undefined));
function validLine(value:{lineRule?:string;lineSpacing?:number}) {
  if (value.lineSpacing === undefined) return !value.lineRule;
  return value.lineRule && value.lineRule !== 'multiple' ? value.lineSpacing >= 0.05 : value.lineSpacing >= 0.1 && value.lineSpacing <= 20;
}
const region = z.strictObject({
  from:number, to:number.optional(), quote:z.string().min(1).max(5000).optional(), ...style,
}).refine(row => validLine(row) && (row.to ?? row.from) >= row.from && Object.keys(style).some(key=>key in row)
  && (!row.quote || (row.to ?? row.from) === row.from && !Object.keys(paragraph).some(key=>key in row)));
export const writingFormat = z.strictObject({
  ...style, page:page.optional(), paragraphs:z.array(region).min(1).max(200).optional(),
}).refine(value => validLine(value) && Object.values(value).some(item => item !== undefined));
export type WritingFormat = z.infer<typeof writingFormat>;
export type WordStyle = Omit<WritingFormat, 'page'|'paragraphs'>;
export const wordPatches = z.array(z.strictObject({
  target:z.string().regex(/^(?:p[1-9]\d*|(?:header|footer|footnote|endnote|comment)\d+\.[1-9]\d*)$/),
  before:z.string().min(1).max(16000), after:z.string().max(16000),
})).min(1).max(80);
export type WordPatches = z.infer<typeof wordPatches>;

// Resolve against the original text. Replacements can contain another
// quoted phrase and must not move subsequent matches.
export function editRanges(text:string,changes:readonly {before:string;after:string}[]) {
  const ranges = changes.map(({before,after})=>{
    const start=text.indexOf(before);
    return {start,end:start+before.length,after};
  });
  if (changes.some(({before,after},i)=>/[\uD800-\uDFFF]/u.test(after) || !uniqueQuote(text,before,ranges[i].start))) return;
  ranges.sort((a,b)=>a.start-b.start);
  if (ranges.some(({start},i)=>i>0 && start<ranges[i-1].end)) return;
  return ranges;
}

export function groupWordEdits(patches:WordPatches) {
  const groups = new Map<string,WordPatches>();
  for (const patch of patches) {
    const group = groups.get(patch.target);
    if (group) group.push(patch);
    else groups.set(patch.target,[patch]);
  }
  return groups;
}

export type WordTargets = {
  count:number;
  paragraphs?: {n:number; text?:string; target?:string}[];
  styles?:string[];
  page?:unknown;
  parts?:{target?:string;text:string}[];
};

export function formatFields(input: unknown): unknown {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return input;
  const fields = { ...input } as Record<string, unknown>;
  const aliases = {
    fontFamily:'font', fontSize:'size', fontSizePt:'size', alignment:'align', textAlign:'align', fontColor:'color',
    spaceBeforePt:'spaceBefore', spaceAfterPt:'spaceAfter', spacingBefore:'spaceBefore', spacingAfter:'spaceAfter',
    indentLeft:'leftIndent', indentRight:'rightIndent', firstLine:'firstLineIndent', paragraph:'from', styleId:'style',
    startParagraph:'from', endParagraph:'to', lineSpacingRule:'lineRule', paragraphSpacingBefore:'spaceBefore',
    paragraphSpacingAfter:'spaceAfter', firstLineIndentPt:'firstLineIndent', strikethrough:'strike',
  };
  for (const [alias,key] of Object.entries(aliases)) {
    if (alias in fields && !(key in fields)) {
      fields[key] = fields[alias];
      delete fields[alias];
    }
  }
  if (fields.align === 'both' || fields.align === 'justified') fields.align = 'justify';
  if (fields.align === 'centre') fields.align = 'center';
  const spacing = fields.lineSpacing;
  if (spacing && typeof spacing === 'object' && !Array.isArray(spacing) && 'value' in spacing && 'rule' in spacing
    && !('lineRule' in fields) && Object.keys(spacing).length === 2) {
    fields.lineSpacing = spacing.value;
    fields.lineRule = spacing.rule;
  }
  if (fields.page && typeof fields.page==='object' && !Array.isArray(fields.page)) {
    const page = {...fields.page} as Record<string,unknown>;
    for (const key of ['width','height','left','top','right','bottom']) {
      const value = page[key];
      if (typeof value!=='string') continue;
      const parsed = /^(\d+(?:[.,]\d+)?)\s*(cm|厘米|公分|mm|毫米|in|英寸)?$/i.exec(value.trim());
      if (parsed) page[key]=Number(parsed[1].replace(',','.')) *
        (/^(mm|毫米)$/i.test(parsed[2]) ? .1 : /^(in|英寸)$/i.test(parsed[2]) ? 2.54 : 1);
    }
    fields.page=page;
  }
  for (const key of ['spaceBefore','spaceAfter','leftIndent','rightIndent','firstLineIndent','lineSpacing']) {
    const value = fields[key];
    if (typeof value !== 'string') continue;
    const parsed = /^(-?\d+(?:[.,]\d+)?)\s*(pt|磅|倍|x|cm|厘米|in|英寸)?$/i.exec(value.trim());
    if (!parsed) continue;
    const unit = parsed[2]?.toLowerCase();
    if (unit && (key === 'lineSpacing' && (!fields.lineRule || fields.lineRule === 'multiple')) !== ['倍','x'].includes(unit)) continue;
    fields[key] = Number(parsed[1].replace(',','.')) * (unit==='cm' || unit==='厘米' ? 72/2.54 : unit==='in' || unit==='英寸' ? 72 : 1);
  }
  if (Array.isArray(fields.paragraphs)) fields.paragraphs = fields.paragraphs.map(row => {
    if (row && typeof row === 'object' && 'paragraphs' in row) return row;
    return formatFields(row);
  });
  return fields;
}

// The server can advertise targets, but the client checks the exact snapshot
// that was actually sent, including the limits of any selected passage.
export function checkWordTargets(layout: WordTargets | undefined, format?: WritingFormat, patches?: WordPatches, selected = false) {
  if (format?.page && (selected || !layout?.page)) throw Error('SCOPE');
  const checkStyle = (style?: string) => {
    if (style && !layout?.styles?.includes(style)) throw Error('WRITING_STYLE');
  };
  checkStyle(format?.style);
  const rows = layout?.paragraphs ?? [];
  const byNumber = new Map(rows.map(row=>[row.n,row]));
  for (const {from,to=from,quote,style} of format?.paragraphs ?? []) {
    if (to-from>=rows.length || to>(layout?.count ?? 0)) throw Error('WRITING_STYLE');
    for (let n=from;n<=to;n++) if (!byNumber.has(n)) throw Error('WRITING_STYLE');
    checkStyle(style);
    if (quote) {
      const text = byNumber.get(from)?.text;
      if (!text || !uniqueQuote(text,quote)) throw Error('WRITING_STYLE');
    }
  }
  if (patches) {
    if (!layout || selected) throw Error('SCOPE');
    const targets = new Map([...rows,...(layout.parts ?? [])].map(row => [row.target,row.text]));
    for (const [target,changes] of groupWordEdits(patches)) {
      const text = targets.get(target);
      if (!text || !editRanges(text,changes) || changes.some(row=>/[^\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/u.test(row.after))) throw Error('WRITING_PATCH');
    }
  }
}

export function uniqueQuote(text:string,quote:string,index=text.indexOf(quote)) {
  return !!quote && !/[\uD800-\uDFFF]/u.test(quote) && index >= 0 && text.indexOf(quote,index+1) < 0;
}
