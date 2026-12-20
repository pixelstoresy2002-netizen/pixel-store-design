import assert from 'node:assert/strict';
import test from 'node:test';
import type { ProductAttribute } from '../types/store.ts';
import { specificationRows } from './product-specifications.ts';

const attributes: ProductAttribute[] = [
  { id: 'association-b', definitionId: 'memory', valueId: '16', name: { ar: 'الذاكرة', en: 'Memory' }, value: { ar: '١٦ جيجابايت', en: '16 GB' }, sortOrder: 2 },
  { id: 'association-a', definitionId: 'processor', valueId: 'i7', name: { ar: 'المعالج', en: '' }, value: { ar: 'إنتل i7', en: '' }, sortOrder: 1 },
];

test('structured associations use backend sort order and Arabic fallback', () => {
  assert.deepEqual(specificationRows(attributes, [], 'en'), [
    { key: 'association-a', label: 'المعالج', value: 'إنتل i7' },
    { key: 'association-b', label: 'Memory', value: '16 GB' },
  ]);
});

test('legacy specs remain, with only identical structured information hidden', () => {
  const specs = [
    { label: { ar: 'الذاكرة', en: 'Memory' }, value: { ar: '١٦ جيجابايت', en: '16 GB' } },
    { label: { ar: 'الشاشة', en: 'Display' }, value: { ar: '١٥ بوصة', en: '15 inch' } },
  ];
  assert.deepEqual(specificationRows(attributes, specs, 'en').map((row) => row.label), ['المعالج', 'Memory', 'Display']);
  assert.deepEqual(specificationRows(undefined, specs, 'ar').map((row) => row.label), ['الذاكرة', 'الشاشة']);
});

test('missing structured fields and empty arrays do not create empty rows', () => {
  assert.deepEqual(specificationRows(undefined, undefined, 'ar'), []);
  assert.deepEqual(specificationRows([{ ...attributes[0], name: { ar: '', en: '' } }], [], 'en'), []);
});
