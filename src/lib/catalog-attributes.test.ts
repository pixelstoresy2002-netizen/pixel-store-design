import assert from 'node:assert/strict';
import test from 'node:test';
import type { AttributeSelection } from '../types/store.ts';
import {
  attributeGroupsForDisplay, attributeKey, attributeSelectionsFromParams, attributeText,
  mergeAttributeLabels, normalizeAttributeSelections, readAttributeFilters,
  removeAttributeSelection, toggleAttributeSelection,
} from './catalog-attributes.ts';

const id = (n: number) => `550e8400-e29b-41d4-a716-${n.toString(16).padStart(12, '0')}`;
const one = { definitionId: id(1), valueId: id(2) };
const two = { definitionId: id(1), valueId: id(3) };
const another = { definitionId: id(4), valueId: id(5) };

test('single, same-definition and cross-definition pairs retain backend OR/AND grouping', () => {
  assert.deepEqual(normalizeAttributeSelections([one]), [one]);
  assert.deepEqual(normalizeAttributeSelections([two, one, another]), [one, two, another]);
  assert.deepEqual(normalizeAttributeSelections([one, one, two]), [one, two]);
});

test('malformed URL values are ignored and UUID casing is normalized', () => {
  const params = new URLSearchParams();
  params.append('attribute', 'bad');
  params.append('attribute', `${id(1)}:${id(2)}:extra`);
  params.append('attribute', `${id(1).toUpperCase()}:${id(2).toUpperCase()}`);
  params.append('attribute', `${id(1)}:${id(2)}`);
  assert.deepEqual(attributeSelectionsFromParams(params), [one]);
});

test('backend limits consume the first twenty valid raw pairs and stop at ten definitions', () => {
  const many = Array.from({ length: 23 }, (_, index) => ({ definitionId: id(1), valueId: id(index + 10) }));
  assert.equal(normalizeAttributeSelections(many).length, 20);
  assert.equal(normalizeAttributeSelections(many).some((pair) => pair.valueId === id(32)), false);
  const definitions = Array.from({ length: 11 }, (_, index) => ({ definitionId: id(index + 20), valueId: id(100) }));
  assert.equal(normalizeAttributeSelections(definitions).length, 10);
  assert.equal(normalizeAttributeSelections([...definitions, one]).some((pair) => pair.definitionId === one.definitionId), false);
});

test('individual removal and clearing preserve other selected definitions', () => {
  const selected = [one, two, another];
  assert.deepEqual(removeAttributeSelection(selected, two), [one, another]);
  assert.deepEqual(toggleAttributeSelection(selected, one), [two, another]);
  assert.deepEqual(toggleAttributeSelection([one], two), [one, two]);
  assert.deepEqual(normalizeAttributeSelections([]), []);
});

test('missing metadata is unsupported while explicit empty metadata is supported', () => {
  assert.equal(readAttributeFilters(undefined), undefined);
  assert.equal(readAttributeFilters(null), undefined);
  assert.deepEqual(readAttributeFilters([]), []);
});

test('narrowed metadata keeps selected IDs visible with cached Arabic and English labels', () => {
  const initial = readAttributeFilters([{ id: id(1), name: { ar: 'اللون', en: '' }, values: [
    { id: id(2), value: { ar: 'أحمر', en: '' } }, { id: id(3), value: { ar: 'أزرق', en: 'Blue' } },
  ] }])!;
  const cache = mergeAttributeLabels({}, initial);
  const narrowed = readAttributeFilters([{ id: id(1), name: { ar: 'اللون', en: '' }, values: [
    { id: id(3), value: { ar: 'أزرق', en: 'Blue' } },
  ] }])!;
  const groups = attributeGroupsForDisplay(narrowed, [one], cache);
  assert.deepEqual(groups[0].values.map((item) => item.id), [id(3), id(2)]);
  assert.equal(attributeText(cache[attributeKey(one)].value, 'en', ''), 'أحمر');
  assert.equal(attributeText(groups[0].name, 'en', ''), 'اللون');
  const unknown: AttributeSelection = { definitionId: id(9), valueId: id(10) };
  const fallback = attributeGroupsForDisplay([], [unknown], cache);
  assert.equal(fallback[0].values[0].value.en, 'Selected value');
});
