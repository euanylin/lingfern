import { WritingNumericPopover } from './WritingNumericPopover';
import { centimetersToTwips, defaultPageHeight, defaultPageMargin, defaultPageWidth, maxPageLength, twipsToCentimeters } from './pageLayout';
import { dismissOnScroll, SettingsPicker } from '../SettingsPicker';
import { useEffect, useLayoutEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import type { Editor, EditorCommand, RunFormatting } from '@docx-editor.dev/core';
import { WritingCombo } from './WritingCombo';
import { WritingIcon } from './WritingIcon';
import type { WritingCopy } from './copy';

export type FormatAction = EditorCommand | { type: 'script'; slot: 'script.super' | 'script.sub' } | {
  type: 'wordField'; slot: 'font.family' | 'font.size' | 'text.color' | 'text.highlight'; value: string;
};
type Position = { index: number; offset: number };
export type FirstFormat = { action: FormatAction; paragraphs: string[]; start: Position; end: Position };
type Apply = (action: FormatAction) => boolean;
type ToolIcon = ComponentProps<typeof WritingIcon>['name'];

// The first Word command converts the draft.
function DraftColor({ t, ready, apply, highlight = false }: { t: WritingCopy; ready: boolean; apply: Apply; highlight?: boolean }) {
  const [hex, setHex] = useState('');
  const menu = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const popup = menu.current;
    if (!popup) return;
    let stop: (() => void) | undefined;
    const toggle = () => {
      stop?.();
      if (popup.matches(':popover-open')) stop = dismissOnScroll(popup, () => popup.hidePopover());
    };
    popup.addEventListener('toggle', toggle);
    return () => { stop?.(); popup.removeEventListener('toggle', toggle); };
  }, []);
  const id = highlight ? 'writing-draft-highlight' : 'writing-draft-color';
  const label = highlight ? t.wordHighlight : t.wordTextColor;
  function pick(value: string) {
    if (apply({ type: 'wordField', slot: highlight ? 'text.highlight' : 'text.color', value })) menu.current?.hidePopover();
  }
  const colors = highlight ? [['yellow', t.wordYellow], ['green', t.wordGreen], ['cyan', t.wordCyan],
    ['magenta', t.wordMagenta], ['red', t.wordRed], ['blue', t.wordBlue], ['lightGray', t.wordLightGray]]
    : ['000000', 'C00000', 'FF0000', 'FFC000', '008000', '00B050', '0070C0', '002060', '7030A0', 'FFFFFF'].map(color => [color, '#' + color]);
  return <>
    <button type="button" className={'button ' + id} disabled={!ready} aria-label={label}
      title={label} popoverTarget={id}><WritingIcon name={highlight ? 'highlight' : 'textColor'}/></button>
    <div popover="auto" ref={menu} className="writing-choices writing-draft-palette" id={id}
      onBeforeToggle={event => {
        if (event.newState !== 'open') return;
        const popup = event.currentTarget;
        const anchor = popup.previousElementSibling!.getBoundingClientRect();
        popup.style.left = Math.max(8, Math.min(anchor.left, innerWidth - 248)) + 'px';
        popup.style.top = anchor.bottom + 4 + 'px';
        setHex('');
      }}>
      <button type="button" className="button" onClick={() => pick(highlight ? 'none' : 'auto')}>
        {highlight ? t.wordNoHighlight : t.wordAutomaticColor}
      </button>
      <div>{colors.map(([color, name]) =>
        <button type="button" key={color} aria-label={name} title={name}
          style={{ background: highlight ? color === 'green' ? '#00ff00' : color : '#' + color }} onClick={() => pick(color)}/>)}</div>
      {!highlight && <form autoComplete="off" onSubmit={event => { event.preventDefault(); pick(hex.replace('#', '').toUpperCase()); }}>
        <input autoComplete="off" aria-label={label} placeholder="#RRGGBB" required pattern="#?[0-9a-fA-F]{6}"
          value={hex} onChange={event => setHex(event.target.value)}/>
        <button type="submit" className="button">{t.confirm}</button>
      </form>}
    </div>
  </>;
}

function WordFormatSelect<Value extends string>({ label, value, options, disabled, apply, icon }: {
  icon: ToolIcon; label: string; value: string; options: readonly (readonly [Value, string])[]; disabled: boolean;
  apply: (value: Value) => void;
}) {
  return <div className="writing-word-setting" title={label}>
    <WritingIcon name={icon}/>
    <SettingsPicker variant="field" floating label={label} disabled={disabled} value={value}
      options={options.map(([value, label]) => ({ value, label }))}
      onChange={next => {
        const option = options.find(([value]) => value === next);
        if (option) apply(option[0]);
      }}/>
  </div>;
}

function WordParagraphTools({ editor, format, t, saving, apply }: {
  editor: Editor | null; format: RunFormatting | null | undefined; t: WritingCopy; saving: boolean; apply: Apply;
}) {
  const alignment = format?.alignment;
  const alignIcon = alignment === 'center' ? 'alignCenter' : alignment === 'right' ? 'alignRight'
    : alignment === 'both' ? 'justify' : 'alignment';
  const spacing = format?.lineSpacing;
  const rule = spacing?.rule ?? 'multiple';
  const indent = format?.indent;
  const disabled = (command: EditorCommand) => saving || !!editor && !editor.can(command).ok;

  function indentField(field: 'left' | 'right' | 'firstLine', label: string) {
    return <WritingCombo editor={editor} label={label}
      icon={field === 'left' ? 'leftIndent' : field === 'right' ? 'rightIndent' : 'firstIndent'} kind="number"
      disabled={disabled({ type: 'setIndent', [field]: 0 })}
      value={indent && !indent.mixed[field] ? String(indent[field] / 20) : ''}
      options={field === 'firstLine' ? ['-18', '0', '18', '24'] : ['0', '18', '36']}
      apply={value => /^-?\d+(?:[.,]\d+)?$/.test(value) && apply({
        type: 'setIndent', [field]: Math.round(Number(value.replace(',', '.')) * 20),
      })}/>;
  }

  return <div className="writing-word-paragraph-fields" role="group" aria-label={t.wordParagraphFormat}>
      <WordFormatSelect icon={alignIcon} label={t.wordAlignment} value={alignment === 'both' ? 'justify' : alignment ?? ''}
        disabled={disabled({ type: 'setAlignment', align: 'left' })}
        options={[['left', t.wordAlignLeft], ['center', t.wordAlignCenter], ['right', t.wordAlignRight], ['justify', t.wordAlignJustify]]}
        apply={align => apply({ type: 'setAlignment', align })}/>
      {indentField('left', t.wordStartIndent)}
      {indentField('right', t.wordEndIndent)}
      {indentField('firstLine', t.wordFirstLineIndent)}
      <span className="writing-tool-divider" aria-hidden="true"/>
      <WordFormatSelect icon="lineRule" label={t.wordLineRule} value={spacing?.rule ?? ''}
        disabled={disabled({ type: 'setLineSpacing', rule: 'multiple', value: 1 })}
        options={[['multiple', t.wordLineMultiple], ['exact', t.wordLineExact], ['atLeast', t.wordLineMinimum]]}
        apply={rule => apply({ type: 'setLineSpacing', rule, value: rule === 'multiple' ? 1.15 : 12 })}/>
      <WritingCombo editor={editor} icon="lineSpacing" label={rule === 'multiple' ? t.wordLineSpacing : t.wordLineSpacingPoints}
        kind="number" disabled={disabled({ type: 'setLineSpacing', rule, value: 1 })}
        value={spacing ? String(spacing.value) : ''} options={rule === 'multiple' ? ['1', '1.15', '1.5', '2', '2.5', '3'] : ['12', '18', '24', '30']}
        apply={value => /^\d+(?:[.,]\d+)?$/.test(value) && apply({
          type: 'setLineSpacing', rule, value: Number(value.replace(',', '.')),
        })}/>
  </div>;
}

// Word stores page dimensions in twips.
const paperSizes = new Map([
  [defaultPageWidth + '×' + defaultPageHeight, 'A4'], ['12240×15840', 'Letter'], ['16838×23811', 'A3'],
  ['8391×11906', 'A5'], ['9978×14173', 'ISO B5'], ['12240×20160', 'Legal'], ['10440×15120', 'Executive'],
]);
const margins = [720, defaultPageMargin, 1440, 1800];

export function WordToolbarScroll({ children, className, label, t, stripClassName = 'writing-word-strip' }: {
  children: ReactNode; className: string; label?: string; t: WritingCopy; stripClassName?: string;
}) {
  const strip = useRef<HTMLDivElement>(null);
  const [overflow, setOverflow] = useState(false);
  useLayoutEffect(() => {
    const row = strip.current!, bar = row.parentElement!;
    // Exclude the arrows from the overflow check.
    const measure = () => {
      const style = getComputedStyle(bar);
      setOverflow(row.scrollWidth > bar.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight));
    };
    const observer = new ResizeObserver(measure);
    const observeControls = () => {
      observer.disconnect();
      observer.observe(bar);
      for (const control of row.children) observer.observe(control);
      measure();
    };
    const changes = new MutationObserver(observeControls);
    changes.observe(row, { childList: true });
    observeControls();
    return () => { observer.disconnect(); changes.disconnect(); };
  }, []);
  function scroll(direction: number) {
    const node = strip.current;
    if (node) node.scrollBy({ left: direction * Math.max(44, node.clientWidth - 44) * (getComputedStyle(node).direction === 'rtl' ? -1 : 1) });
  }
  return <div className={className} role={label ? 'toolbar' : undefined} aria-label={label}>
    {overflow && <button className="button writing-icon-button" type="button" aria-label={t.wordPreviousTools} title={t.wordPreviousTools}
      onMouseDown={event => event.preventDefault()} onClick={() => scroll(-1)}><WritingIcon name="back"/></button>}
    <div className={stripClassName} ref={strip}>
      {children}
    </div>
    {overflow && <button className="button writing-icon-button" type="button" aria-label={t.wordNextTools} title={t.wordNextTools}
      onMouseDown={event => event.preventDefault()} onClick={() => scroll(1)}><WritingIcon name="forward"/></button>}
  </div>;
}

export function WordFormatting({ editor = null, ready, t, apply, fontTools }: {
  fontTools?: ReactNode;
  editor?: Editor | null; ready: boolean; t: WritingCopy; apply: Apply;
}) {
  const [, refresh] = useState(0);
  useEffect(() => {
    if (!editor) return;
    const update = () => refresh(count => count + 1);
    const release = [editor.on('selectionChange', update), editor.on('change', update)];
    return () => release.forEach(stop => stop());
  }, [editor]);
  const page = editor?.snapshot().pageSetup;
  const [customLayout, setCustomLayout] = useState<'paper' | 'margins'>();
  const paperTrigger = useRef<HTMLButtonElement>(null);
  const marginsTrigger = useRef<HTMLButtonElement>(null);
  const side = page?.marginsTwips ?? { top: defaultPageMargin, right: defaultPageMargin, bottom: defaultPageMargin, left: defaultPageMargin };
  const width = page?.pageWidthTwips ?? defaultPageWidth;
  const height = page?.pageHeightTwips ?? defaultPageHeight;
  const gutter = page?.gutterTwips ?? 0;
  const format = editor?.query({ type: 'selectionFormatting' });
  const fontSize = format?.fontSizePt === undefined ? '' : String(format.fontSizePt);
  const pageSize = [width, height].sort((left, right) => left - right).join('×');
  const marginSize = Object.values(side).every(margin => margin === side.left) ? String(side.left) : '';
  const unit = new Intl.NumberFormat(document.documentElement.lang || undefined, {
    style: 'unit', unit: 'centimeter', maximumFractionDigits: 3,
  });
  const cm = (twips: number, paper = false) => unit.format(paper ? Math.round(twipsToCentimeters(twips) * 100) / 100 : twipsToCentimeters(twips));
  function applyLayout(values: number[]) {
    const [a, b, c, d] = values.map(centimetersToTwips);
    if (customLayout === 'paper') {
      if (a <= side.left + side.right + gutter || b <= side.top + side.bottom || a > maxPageLength || b > maxPageLength) return false;
      return apply({ type: 'setPageSetup', scope: 'section', pageWidth: a, pageHeight: b, orientation: a > b ? 'landscape' : 'portrait' });
    }
    if (b + d + gutter >= width || a + c >= height) return false;
    return apply({ type: 'setPageSetup', scope: 'section', marginTop: a, marginRight: b, marginBottom: c, marginLeft: d });
  }
  const layoutField = (label: string, value: number) => ({ label, value: String(Number(twipsToCentimeters(value).toFixed(3))), unit: 'cm' });
  function paper(value: string) {
    const sizes = value.split('×').map(Number);
    if (page?.orientation === 'landscape') sizes.reverse();
    if (sizes[0] <= side.left + side.right + gutter || sizes[1] <= side.top + side.bottom) { setCustomLayout('paper'); return; }
    apply({ type: 'setPageSetup', scope: 'section', pageWidth: sizes[0], pageHeight: sizes[1] });
  }

  const control = (command: FormatAction, label: string, icon: ToolIcon, pressed?: boolean) =>
    <button type="button" className="button writing-icon-button"
      disabled={!ready || !!editor && command.type !== 'script' && command.type !== 'wordField' && !editor.can(command).ok}
      aria-pressed={pressed} aria-label={label} title={label}
      onMouseDown={event => event.preventDefault()} onClick={() => apply(command)}>
      <WritingIcon name={icon}/>
    </button>;

  return <WordToolbarScroll label={t.wordFont + ' · ' + t.wordParagraphFormat} t={t} className="writing-word-tools">
    <WritingCombo editor={editor} label={t.wordFont} value={format?.fontFamily ?? ''}
      unavailable={t.wordFontUnavailable} disabled={!ready}
      apply={value => apply({ type: 'wordField', slot: 'font.family', value })}/>
    <WritingCombo editor={editor} label={t.wordFontSize} value={fontSize}
      disabled={!ready} kind="size"
      apply={value => {
        const size = Number(value.replace(',', '.'));
        return /^\d+(?:[.,][05])?$/.test(value) && size >= 1 && size <= 1638 && apply({ type: 'wordField', slot: 'font.size', value });
      }}/>
    {editor && <>
      <span className="writing-tool-divider" aria-hidden="true"/>
      {fontTools}
      {control({ type: 'undo' }, t.undo, 'undo')}
      {control({ type: 'redo' }, t.redo, 'redo')}
      <span className="writing-tool-divider" aria-hidden="true"/>
    </>}
    {control({ type: 'script', slot: 'script.sub' }, t.wordSubscript, 'subscript', format?.subscript)}
    {control({ type: 'script', slot: 'script.super' }, t.wordSuperscript, 'superscript', format?.superscript)}
    {!editor && <>
      <DraftColor t={t} ready={ready} apply={apply}/>
      <DraftColor t={t} ready={ready} apply={apply} highlight/>
    </>}
    <WordParagraphTools editor={editor} format={format} t={t} saving={!ready} apply={apply}/>
    {control({ type: 'setPageSetup', orientation: 'portrait', scope: 'section' }, t.wordPortrait, 'portrait', page?.orientation === 'portrait')}
    {control({ type: 'setPageSetup', orientation: 'landscape', scope: 'section' }, t.wordLandscape, 'landscape', page?.orientation === 'landscape')}
    <span className="writing-tool-divider" aria-hidden="true"/>
    <div className="writing-word-setting">
      <span>{t.wordPaper}</span>
      <SettingsPicker variant="field" floating triggerRef={paperTrigger} label={t.wordPaper} disabled={!ready} value={pageSize} onChange={value => value === 'custom' ? setCustomLayout('paper') : paper(value)}
        options={[
          ...page && !paperSizes.has(pageSize) ? [{ value: pageSize, label: cm(page.pageWidthTwips, true) + ' × ' + cm(page.pageHeightTwips, true) }] : [],
          ...[...paperSizes].map(([value, label]) => ({ value, label })), { value: 'custom', label: t.wordCustom },
        ]}/>
    </div>
    <div className="writing-word-setting">
      <span>{t.wordMargins}</span>
      <SettingsPicker variant="field" floating triggerRef={marginsTrigger} label={t.wordMargins} disabled={!ready} value={marginSize}
        display={page && !marginSize ? t.wordCustom : undefined}
        options={[...[...new Set([...margins, ...marginSize ? [Number(marginSize)] : []])].map(n => ({ value: String(n), label: cm(n) })),
          { value: 'custom', label: t.wordCustom }]}
        onChange={value => {
          if (value === 'custom') { setCustomLayout('margins'); return; }
          const margin = Number(value);
          if (2 * margin + gutter >= width || 2 * margin >= height) { setCustomLayout('margins'); return; }
          apply({ type: 'setPageSetup', scope: 'section', marginTop: margin, marginRight: margin, marginBottom: margin, marginLeft: margin });
        }}/>
    </div>
    {customLayout && <WritingNumericPopover
      anchor={(customLayout === 'paper' ? paperTrigger : marginsTrigger).current}
      title={customLayout === 'paper' ? t.wordPaper : t.wordMargins}
      confirm={t.confirm} cancel={t.cancel} error={t.wordInvalidLayout}
      fields={customLayout === 'paper'
        ? [layoutField(t.wordPageWidth, width), layoutField(t.wordPageHeight, height)]
        : [layoutField(t.wordMarginTop, side.top), layoutField(t.wordMarginRight, side.right),
          layoutField(t.wordMarginBottom, side.bottom), layoutField(t.wordMarginLeft, side.left)]}
      onApply={applyLayout} onClose={() => setCustomLayout(undefined)}/>}
  </WordToolbarScroll>;
}
