import { useState } from 'react';
import { graphemePrefix } from '../../shared/graphemes';
import { WritingIcon } from './WritingIcon';
import { chartColorPick, chartPickHex, documentThemeHexes, parseChartValue } from '@docx-editor.dev/core/editor';
import { DocxEditor, useDocxEditor, usePaneRequest, useSelectedChart, useTranslation, type ChartData, type ChartFormat } from '@docx-editor.dev/react';

export function ChartButton({ open, toggle }: { open: boolean; toggle: () => void }) {
  const { chart } = useSelectedChart();
  const { t } = useTranslation();
  usePaneRequest(() => { if (!open) toggle(); });
  return chart && <button type="button" className="button writing-icon-button" aria-expanded={open}
    title={t('chart.edit')} aria-label={t('chart.edit')} onClick={toggle}>
    <WritingIcon name="chart"/>
  </button>;
}

export function ChartPanel({ close }: { close: () => void }) {
  const { chart, format } = useSelectedChart();
  const { t } = useTranslation();
  const [data, setData] = useState(true);
  return chart && <DocxEditor.SidePanel className="writing-chart-panel" onClose={close}>
    {format ? <>
      <div className="writing-chart-switch">
        <button type="button" aria-pressed={data} onClick={() => setData(true)}>{t('chart.data.series')}</button>
        <button type="button" aria-pressed={!data} onClick={() => setData(false)}>{t('toolbar.format')}</button>
      </div>
      <DocxEditor.PaneSections pane="chart" sections={data ? ['data'] : ['type', 'elements', 'colors']}/>
    </> : <DocxEditor.ChartPane/>}
  </DocxEditor.SidePanel>;
}

function short(text: string, length: number) {
  return text.length > length ? graphemePrefix(text, length - 1) + '…' : text;
}

function peak(values: readonly (number | null)[]) {
  return values.reduce<number>((n, v) => Math.max(n, Math.abs(v ?? 0)), 0);
}

// Scale before adding so finite values cannot overflow a slice or a stacked column.
function shares(values: readonly (number | null)[]) {
  const unit = peak(values) || 1;
  const parts = values.map(value => (value ?? 0) / unit);
  const sum = parts.reduce((n, value) => n + Math.abs(value), 0) || 1;
  return parts.map(value => value / sum);
}

function axisLabel(value: number, exponent: number) {
  if (!exponent || !value) return Number(value.toPrecision(4));
  const [base, shift] = value.toExponential(3).split('e');
  return Number(base) + 'e' + (Number(shift) + exponent);
}

function circular(data: ChartData, format: ChartFormat, colors: string[]) {
  const hole = format.type === 'doughnut';
  const series = hole ? data.series : data.series.slice(0, 1);
  const thickness = (hole ? 52 : 100) / series.length;
  return series.map(({ values }, ring) => {
    const radius = 100 - (series.length - ring - .5) * thickness;
    const label = hole ? radius : 74;
    const parts = shares(values);
    let offset = 0;
    return values.map((value, i) => {
      if (!value) return null;
      const share = Math.abs(parts[i]);
      const angle = (offset + share / 2) * 2 * Math.PI;
      const start = offset;
      offset += share;
      return <g key={i}>
        <circle r={radius} fill="none" stroke={colors[i]} strokeWidth={thickness} pathLength={1}
          strokeDasharray={share + ' 1'} strokeDashoffset={-start} transform="rotate(-90)"/>
        {format.dataLabels && <text x={Math.sin(angle) * label} y={4 - Math.cos(angle) * label}>{value}</text>}
      </g>;
    });
  });
}

function plot(data: ChartData, format: ChartFormat, colors: string[]) {
  const { categories, series } = data;
  const type = format.type!;
  const horizontal = type.startsWith('bar');
  const bars = horizontal || type.startsWith('column');
  const stacked = type.endsWith('Stacked');
  const percent = type.includes('Percent');
  const radar = type === 'radar';
  const scatter = data.kind === 'xy';
  const count = categories.length;
  const fractions = percent ? categories.map((_, i) => shares(series.map(s => s.values[i]))) : null;
  const largest = percent ? 1 : series.reduce((n, s) => Math.max(n, peak(s.values)), 0);
  const exponent = largest > 1e300 ? 300 : largest && largest < 1e-300 ? -300 : 0;
  const unit = 10 ** exponent;
  const positive = categories.map(() => 0), negative = categories.map(() => 0);
  let min = 0, max = 0;
  const rows = series.map(({ values }, j) => categories.map((_, i) => {
    const value = values[i];
    const base = (value ?? 0) < 0 ? negative : positive;
    const from = stacked ? base[i] : 0;
    const to = from + (fractions ? fractions[i][j] : (value ?? 0) / unit);
    base[i] = to;
    min = Math.min(min, to);
    max = Math.max(max, to);
    return { from, to, value };
  }));
  const xs = scatter ? categories.map(c => parseChartValue(c.label) ?? NaN) : [];
  const low = scatter ? xs.reduce((a, b) => Math.min(a, b)) : 0;
  const high = scatter ? xs.reduce((a, b) => Math.max(a, b)) : 0;
  const width = 440, height = 202;
  const span = horizontal ? height : width;
  const step = span / count;
  const numeric = scatter && Number.isFinite(low);
  const ticks = new Set<number>();
  const factor = Number.isFinite(high - low) ? 1 : .5;
  function position(i: number) {
    if (!numeric) return (i + .5) * step;
    if (high === low) return width / 2;
    return (xs[i] * factor - low * factor) / (high * factor - low * factor) * width;
  }
  const scale = (v: number) => (v - min) / (max - min || 1);
  const y = (v: number) => height * (1 - scale(v));
  function point(i: number, v: number) {
    const angle = i * 2 * Math.PI / count;
    if (radar) return [width / 2 + 90 * scale(v) * Math.sin(angle), height / 2 - 90 * scale(v) * Math.cos(angle)];
    return horizontal ? [scale(v) * width, height - position(i)] : [position(i), y(v)];
  }
  return <g transform="translate(-204 -102)">
    {Array.from({ length: 5 }, (_, i) => {
      const value = min + (max - min || 1) * i / 4;
      const tick = percent ? Math.round(value * 100) + '%' : axisLabel(value, exponent);
      const x = horizontal ? width * i / 4 : 0, top = horizontal ? 0 : y(value);
      return <g key={i}>
        {format.gridlines && (radar
          ? <polygon points={categories.map((_, j) => point(j, value)).join(' ')} fill="none" stroke="#ddd"/>
          : <line x1={x} y1={top} x2={horizontal ? x : width} y2={horizontal ? height : top} stroke="#ddd"/>)}
        {format.axes && !radar && <text x={horizontal ? x : -7} y={horizontal ? height + 16 : top + 4} textAnchor={horizontal ? 'middle' : 'end'}>{tick}</text>}
      </g>;
    })}
    {format.axes && <>
      {!radar && <line x1={horizontal ? width * scale(0) : 0} y1={horizontal ? 0 : y(0)}
        x2={horizontal ? width * scale(0) : width} y2={horizontal ? height : y(0)} stroke="#999"/>}
      {categories.map(({ label }, i) => {
        if (i % Math.ceil(count / (horizontal ? 10 : 8))) return null;
        if (numeric) {
          if (ticks.has(xs[i])) return null;
          ticks.add(xs[i]);
        }
        const [x, top] = radar ? point(i, max + (max - min || 1) * .14) : horizontal ? [-7, height - position(i)] : [position(i), height + 12];
        return <text key={i} x={x} y={top + 4} textAnchor={horizontal ? 'end' : 'middle'}>{short(label, horizontal ? 8 : 12)}</text>;
      })}
      <text x={width / 2} y={height + 31}>{horizontal ? format.axisTitles?.value : format.axisTitles?.category}</text>
      <text transform="rotate(-90)" x={-height / 2} y={-65}>{horizontal ? format.axisTitles?.category : format.axisTitles?.value}</text>
    </>}
    {rows.map((row, j) => {
      const size = step * .75 / (stacked ? 1 : rows.length);
      const offset = stacked ? 0 : (j - (rows.length - 1) / 2) * size;
      const points = row.map(({ to }, i) => point(i, to));
      const area = type.startsWith('area');
      return <g key={j} fill={colors[j]}>
        {area && <polygon points={[...points, ...row.map(({ from }, i) => point(i, from)).reverse()].join(' ')} fillOpacity=".75"/>}
        {radar && <polygon points={points.join(' ')} stroke={colors[j]} strokeWidth="2" fill="none"/>}
        {row.map(({ from, value }, i) => {
          if (value == null) return null;
          const [x, top] = points[i];
          const [x0, y0] = point(i, from);
          return <g key={i}>
            {bars ? <rect x={horizontal ? Math.min(x, x0) : x + offset - size / 2} y={horizontal ? top + offset - size / 2 : Math.min(top, y0)}
              width={horizontal ? Math.abs(x - x0) : size} height={horizontal ? size : Math.abs(top - y0)}/> : <>
              {!area && !radar && type !== 'scatter' && i > 0 && row[i - 1].value != null &&
                <line x1={points[i - 1][0]} y1={points[i - 1][1]} x2={x} y2={top} stroke={colors[j]} strokeWidth="2.5"/>}
              {(scatter || type === 'lineMarkers' || count === 1) && <circle cx={x} cy={top} r="4"/>}
            </>}
            {format.dataLabels && <text x={x + (horizontal ? 0 : bars ? offset : 0)} y={top + (horizontal ? offset + 4 : -5)} fill="#333">{value}</text>}
          </g>;
        })}
      </g>;
    })}
  </g>;
}

// Only the editor writes the chart and workbook.
export function WordChart({ drawingNodeId }: { drawingNodeId: string }) {
  const editor = useDocxEditor();
  const source = editor?.query({ type: 'chartData', drawingNodeId });
  const style = editor?.query({ type: 'chartFormat', drawingNodeId });
  if (!editor || !source?.ok || !style?.ok || !style.format.type || !source.data.categories.length || !source.data.series.length) return null;
  const { data } = source, { format } = style;
  const theme = documentThemeHexes(editor.getDocumentThemeColors());
  const colors = format.colors.map(entry => chartPickHex(chartColorPick(entry), theme, entry.automatic));
  const side = format.legend === 'left' || format.legend === 'right';
  const items = format.colors.slice(0, side ? 10 : 6);
  const shift = format.legend === 'top' ? 15 : format.legend === 'bottom' ? -10 : 0;
  return <svg className="writing-chart" width="100%" height="100%" viewBox="-288 -168 576 336" fill="#333" textAnchor="middle" fontSize="12">
    {format.title && <text y="-144" fontSize="17">{short(format.title, 46)}</text>}
    <g transform={`translate(${side ? format.legend === 'left' ? 53 : -53 : 0} ${shift}) scale(${side ? .79 : 1} 1)`}>
      {format.colorsBy === 'point' ? circular(data, format, colors) : plot(data, format, colors)}
    </g>
    {format.legend !== 'none' && items.map(({ name }, i) => <g key={i} transform={`translate(${side ? format.legend === 'left' ? -272 : 183 : (i - items.length / 2) * Math.min(118, 542 / items.length)} ${side ? (i - items.length / 2) * 22 : format.legend === 'top' ? -119 : 152})`}>
      <rect y="-9" width="11" height="11" fill={colors[i]}/><text x="16" textAnchor="start">{short(name, 10)}</text>
    </g>)}
  </svg>;
}
