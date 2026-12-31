import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { WordChart } from '../src/app/writing/WordChart';

const query = vi.hoisted(() => vi.fn());
vi.mock('@docx-editor.dev/react', () => ({ useDocxEditor: () => ({ query, getDocumentThemeColors: () => [] }) }));

function preview(type: string, labels: string[], rows: number[][], title = '') {
  const categories = labels.map(label => ({ label }));
  const series = rows.map((values, i) => ({ name: String(i), values }));
  const point = type === 'pie' || type === 'doughnut';
  const data = { kind: type.startsWith('scatter') ? 'xy' : 'category', categories, series };
  const colors = (point ? labels : series.map(s => s.name)).map(name => ({ name, color: null }));
  const format = { type, title, axes: true, legend: 'none', colors, colorsBy: point ? 'point' : 'series', dataLabels: true };
  query.mockImplementation(({ type }) => type === 'chartData' ? { ok: true, data } : { ok: true, format });
  return renderToStaticMarkup(createElement(WordChart, { drawingNodeId: 'chart' }));
}

it('keeps equal numeric X values aligned without collapsing text categories', () => {
  for (const type of ['scatter', 'scatterLines']) {
    const xs = (labels: string[]) => [...preview(type, labels, [[1, 2, 3]]).matchAll(/<circle cx="([^"]+)"/g)].map(m => Number(m[1]));
    expect(xs(['1', '1', '1'])).toEqual([220, 220, 220]);
    expect(xs(['1,5', '2', '3,5'])).toEqual([0, 110, 440]);
    expect(new Set(xs(['A', 'B', 'C'])).size).toBe(3);
  }
});

it('shows each doughnut series on its own ring and only the first series for pie', () => {
  const chart = (type: string) => preview(type, ['A', 'B'], [[1, 2], [3, 4]]);
  const radii = (type: string) => [...chart(type).matchAll(/<circle r="([^"]+)"/g)].map(m => Number(m[1]));
  expect(radii('doughnut')).toEqual([61, 61, 87, 87]);
  expect(chart('doughnut')).toContain('>4</text>');
  expect(radii('pie')).toEqual([50, 50]);
});

it('keeps finite values visible when a range or sum exceeds the numeric limit', () => {
  const labels = ['-1e308', '0', '1e308'];
  const rows = [[1e308, -1e308, 1e308], [1e308, 1e308, 1e308]];
  for (const type of ['scatter', 'barStacked', 'columnPercentStacked', 'radar']) {
    expect(preview(type, labels, rows)).not.toMatch(/NaN|Infinity/);
  }
  expect(preview('scatter', labels, rows)).toContain('cx="220"');
  expect(preview('barStacked', labels, rows)).toContain('>2e308</text>');
  expect(preview('pie', labels, rows)).toContain('stroke-dasharray="0.333');
});

it('truncates chart titles at a grapheme boundary', () => {
  const prefix = 'a'.repeat(44);
  expect(preview('line', ['A'], [[1]], prefix + '💡xx')).toContain('>' + prefix + '…</text>');
});
