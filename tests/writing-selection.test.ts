import { expect, it } from 'vitest';
import { intersect, modifierOf, ranged, toggled, withModifier } from '../src/app/writing/selection';

const order = ['a', 'b', 'c', 'd', 'e'];

it('toggles a single row in and out of the selection', () => {
  expect(toggled([], 'b')).toEqual(['b']);
  expect(toggled(['a', 'b'], 'b')).toEqual(['a']);
  expect(toggled(['a', 'b'], 'c')).toEqual(['a', 'b', 'c']);
});

it('extends a range forwards and backwards from the anchor in visible order', () => {
  expect(ranged([], order, 'b', 'd')).toEqual(['b', 'c', 'd']);
  expect(ranged([], order, 'd', 'b')).toEqual(['b', 'c', 'd']);
  expect(ranged(['a'], order, 'c', 'e')).toEqual(['a', 'c', 'd', 'e']);
});

it('keeps only the clicked row when there is no usable anchor', () => {
  expect(ranged([], order, undefined, 'c')).toEqual(['c']);
  expect(ranged([], order, 'missing', 'c')).toEqual(['c']);
  expect(ranged(['a', 'b'], order, 'a', 'missing')).toEqual(['a', 'b']);
});

it('maps pointer modifiers to selection intent and replaces without them', () => {
  expect(modifierOf({ metaKey: true, ctrlKey: false, shiftKey: false })).toBe('toggle');
  expect(modifierOf({ metaKey: false, ctrlKey: true, shiftKey: false })).toBe('toggle');
  expect(modifierOf({ metaKey: false, ctrlKey: false, shiftKey: true })).toBe('range');
  expect(modifierOf({ metaKey: false, ctrlKey: false, shiftKey: false })).toBe('replace');
});

it('applies modifiers without ever leaving an invisible id selected', () => {
  const visible = ['a', 'b', 'c'];
  const selection = withModifier(['a', 'z'], visible, 'a', 'c', 'range');
  expect(selection).toEqual(['a', 'z', 'b', 'c']);
  expect(intersect(selection, visible)).toEqual(['a', 'b', 'c']);
});

it('drops filtered-out documents so a hidden row can never be acted on', () => {
  expect(intersect(['a', 'b', 'c'], ['b', 'c', 'd'])).toEqual(['b', 'c']);
  expect(intersect(['a'], [])).toEqual([]);
});

it('keeps a stable selection when the same ids are re-ordered', () => {
  expect(intersect(['c', 'a'], ['a', 'b', 'c'])).toEqual(['c', 'a']);
});
