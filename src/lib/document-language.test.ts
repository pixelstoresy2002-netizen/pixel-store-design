import assert from 'node:assert/strict';
import test from 'node:test';
import { syncDocumentLanguage } from './document-language.ts';

test('document language and direction follow both language switches', () => {
  const root = { lang: 'ar', dir: 'rtl' };
  syncDocumentLanguage(root, 'en');
  assert.deepEqual(root, { lang: 'en', dir: 'ltr' });
  syncDocumentLanguage(root, 'ar');
  assert.deepEqual(root, { lang: 'ar', dir: 'rtl' });
});
