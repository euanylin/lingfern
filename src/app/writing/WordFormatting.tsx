import { WritingNumericPopover } from './WritingNumericPopover';
import { centimetersToTwips, defaultPageHeight, defaultPageMargin, defaultPageWidth, maxPageLength, twipsToCentimeters } from './pageLayout';
import { SettingsPicker } from '../SettingsPicker';
import { useEditorState } from '@docx-editor.dev/react';
import { useRef, useState, type ComponentProps, type ReactNode } from 'react';
import type { Editor, EditorCommand, RunFormatting } from '@docx-editor.dev/core';
import { WritingCombo } from './WritingCombo';
import { WritingIcon } from './WritingIcon';
import type { WritingCopy } from './copy';

export type FormatAction = EditorCommand | { type: 'script'; slot: 'script.super' | 'script.sub' } | {
  type: 'wordField'; slot: 'font.family' | 'font.size'; value: string;
};
type Apply = (action: FormatAction) => boolean;
type ToolIcon = ComponentProps<typeof WritingIcon>['name'];

function WordFormatSelect<Value extends string>({ label, value, options, disabled, apply, icon }: {
  icon: ToolIcon; label: string; value: string; options: readonly (readonly [Value, string])[]; disabled: boolean;
  apply: (value: Value) => void;
}) {
  return <div className="writing-word-setting" title={label}>
    <SettingsPicker variant="field" floating label={label} fieldIcon={<WritingIcon name={icon}/>} disabled={disabled} value={value}
      options={options.map(([value, label]) => ({ value, label }))}
      onChange={next => {
        const option = options.find(([value]) => value === next);
        if (option) apply(option[0]);
      }}/>
  </div>;
}

// Only the displayed values and command availability matter when the caret moves.
function useFormatControls(editor: Editor | null, ready: boolean) {
  const disabled = (command: EditorCommand) => !ready || !editor || !editor.can(command).ok;
  return useEditorState(({ formatting, pageSetup }) => ({
    format: formatting,
    page: pageSetup,
    undo: disabled({ type: 'undo' }), redo: disabled({ type: 'redo' }),
    portrait: disabled({ type: 'setPageSetup', orientation: 'portrait', scope: 'section' }),
    landscape: disabled({ type: 'setPageSetup', orientation: 'landscape', scope: 'section' }),
    left: disabled({ type: 'setIndent', left: 0 }), right: disabled({ type: 'setIndent', right: 0 }),
    firstLine: disabled({ type: 'setIndent', firstLine: 0 }),
    alignment: disabled({ type: 'setAlignment', align: 'left' }),
    lineRule: disabled({ type: 'setLineSpacing', rule: 'multiple', value: 1 }),
    spacing: disabled({ type: 'setLineSpacing', rule: formatting?.lineSpacing?.rule ?? 'multiple', value: 1 }),
  }), (a, b) => a.page === b.page && (a.format === b.format || JSON.stringify(a.format) === JSON.stringify(b.format))
    && a.undo === b.undo && a.redo === b.redo && a.portrait === b.portrait && a.landscape === b.landscape
    && a.left === b.left && a.right === b.right && a.firstLine === b.firstLine
    && a.alignment === b.alignment && a.lineRule === b.lineRule && a.spacing === b.spacing);
}

function WordParagraphTools({ editor, format, t, disabled, apply }: {
  editor: Editor | null; format: RunFormatting | null | undefined; t: WritingCopy; disabled: ReturnType<typeof useFormatControls>; apply: Apply;
}) {
  const alignment = format?.alignment;
  const alignIcon = alignment === 'center' ? 'alignCenter' : alignment === 'right' ? 'alignRight'
    : alignment === 'both' ? 'justify' : 'alignment';
  const spacing = format?.lineSpacing;
  const rule = spacing?.rule ?? 'multiple';
  const indent = format?.indent;

  function indentField(field: 'left' | 'right' | 'firstLine', label: string) {
    return <WritingCombo editor={editor} label={label} custom={t.wordCustom}
      icon={field === 'left' ? 'leftIndent' : field === 'right' ? 'rightIndent' : 'firstIndent'} kind="number"
      disabled={disabled[field]}
      value={indent && !indent.mixed[field] ? String(indent[field] / 20) : ''}
      options={field === 'firstLine' ? ['-18', '0', '18', '24'] : ['0', '18', '36']}
      apply={value => /^-?\d+(?:[.,]\d+)?$/.test(value) && apply({
        type: 'setIndent', [field]: Math.round(Number(value.replace(',', '.')) * 20),
      })}/>;
  }

  return <div className="writing-word-paragraph-fields" role="group" aria-label={t.wordParagraphFormat}>
      <WordFormatSelect icon={alignIcon} label={t.wordAlignment} value={alignment === 'both' ? 'justify' : alignment ?? ''}
        disabled={disabled.alignment}
        options={[['left', t.wordAlignLeft], ['center', t.wordAlignCenter], ['right', t.wordAlignRight], ['justify', t.wordAlignJustify]]}
        apply={align => apply({ type: 'setAlignment', align })}/>
      {indentField('left', t.wordStartIndent)}
      {indentField('right', t.wordEndIndent)}
      {indentField('firstLine', t.wordFirstLineIndent)}
      <span className="writing-tool-divider" aria-hidden="true"/>
      <WordFormatSelect icon="lineRule" label={t.wordLineRule} value={spacing?.rule ?? ''}
        disabled={disabled.lineRule}
        options={[['multiple', t.wordLineMultiple], ['exact', t.wordLineExact], ['atLeast', t.wordLineMinimum]]}
        apply={rule => apply({ type: 'setLineSpacing', rule, value: rule === 'multiple' ? 1.15 : 12 })}/>
      <WritingCombo editor={editor} icon="lineSpacing" label={rule === 'multiple' ? t.wordLineSpacing : t.wordLineSpacingPoints} custom={t.wordCustom}
        kind="number" disabled={disabled.spacing}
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

export function WordToolbarScroll({ children, className, label, stripClassName = 'writing-word-strip' }: {
  children: ReactNode; className: string; label?: string; stripClassName?: string;
}) {
  return <div className={className} role={label ? 'toolbar' : undefined} aria-label={label}>
    <div className={stripClassName}>{children}</div>
  </div>;
}

export function WordFormatting({ editor, ready, t, apply, fontTools }: {
  fontTools?: ReactNode;
  editor: Editor | null; ready: boolean; t: WritingCopy; apply: Apply;
}) {
  const controls = useFormatControls(editor, ready);
  const { page, format } = controls;
  const [customLayout, setCustomLayout] = useState<'paper' | 'margins'>();
  const paperTrigger = useRef<HTMLButtonElement>(null);
  const marginsTrigger = useRef<HTMLButtonElement>(null);
  const side = page?.marginsTwips ?? { top: defaultPageMargin, right: defaultPageMargin, bottom: defaultPageMargin, left: defaultPageMargin };
  const width = page?.pageWidthTwips ?? defaultPageWidth;
  const height = page?.pageHeightTwips ?? defaultPageHeight;
  const gutter = page?.gutterTwips ?? 0;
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

  const control = (command: FormatAction, label: string, icon: ToolIcon, disabled: boolean, pressed?: boolean) =>
    <button type="button" className="button writing-icon-button"
      disabled={disabled}
      aria-pressed={pressed} aria-label={label} title={label}
      onMouseDown={event => event.preventDefault()} onClick={() => apply(command)}>
      <WritingIcon name={icon}/>
    </button>;

  return <WordToolbarScroll label={t.wordFont + ' · ' + t.wordParagraphFormat} className="writing-word-tools">
    <WritingCombo editor={editor} label={t.wordFont} value={format?.fontFamily ?? ''}
      unavailable={t.wordFontUnavailable} custom={t.wordCustom} disabled={!ready}
      apply={value => apply({ type: 'wordField', slot: 'font.family', value })}/>
    <WritingCombo editor={editor} label={t.wordFontSize} value={fontSize}
      disabled={!ready} kind="size" custom={t.wordCustom}
      apply={value => {
        const size = Number(value.replace(',', '.'));
        return /^\d+(?:[.,][05])?$/.test(value) && size >= 1 && size <= 1638 && apply({ type: 'wordField', slot: 'font.size', value });
      }}/>
    {editor && <>
      <span className="writing-tool-divider" aria-hidden="true"/>
      {fontTools}
      {control({ type: 'undo' }, t.undo, 'undo', controls.undo)}
      {control({ type: 'redo' }, t.redo, 'redo', controls.redo)}
      <span className="writing-tool-divider" aria-hidden="true"/>
    </>}
    {control({ type: 'script', slot: 'script.sub' }, t.wordSubscript, 'subscript', !ready, format?.subscript)}
    {control({ type: 'script', slot: 'script.super' }, t.wordSuperscript, 'superscript', !ready, format?.superscript)}
    <WordParagraphTools editor={editor} format={format} t={t} disabled={controls} apply={apply}/>
    {control({ type: 'setPageSetup', orientation: 'portrait', scope: 'section' }, t.wordPortrait, 'portrait', controls.portrait, page?.orientation === 'portrait')}
    {control({ type: 'setPageSetup', orientation: 'landscape', scope: 'section' }, t.wordLandscape, 'landscape', controls.landscape, page?.orientation === 'landscape')}
    <span className="writing-tool-divider" aria-hidden="true"/>
    <div className="writing-word-setting">
      <SettingsPicker variant="field" floating triggerRef={paperTrigger} label={t.wordPaper} disabled={!ready} value={pageSize} onChange={value => value === 'custom' ? setCustomLayout('paper') : paper(value)}
        options={[
          ...page && !paperSizes.has(pageSize) ? [{ value: pageSize, label: cm(page.pageWidthTwips, true) + ' × ' + cm(page.pageHeightTwips, true) }] : [],
          ...[...paperSizes].map(([value, label]) => ({ value, label })), { value: 'custom', label: t.wordCustom },
        ]}/>
    </div>
    <div className="writing-word-setting">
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
