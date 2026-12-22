import type { Language } from '../types/store.ts';

export function syncDocumentLanguage(root: { lang: string; dir: string }, lang: Language) {
  root.lang = lang;
  root.dir = lang === 'ar' ? 'rtl' : 'ltr';
}
