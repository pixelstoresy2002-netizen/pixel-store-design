import type { GenericSpec, Language, ProductAttribute } from '../types/store.ts';

function localized(value: { ar?: string | null; en?: string | null } | null | undefined, lang: Language) {
  return (lang === 'en' ? value?.en?.trim() || value?.ar?.trim() : value?.ar?.trim() || value?.en?.trim()) || '';
}

function identity(label: string, value: string) {
  return `${label.trim().toLocaleLowerCase()}\u0000${value.trim().toLocaleLowerCase()}`;
}

/** Keeps distinct backend associations and removes only identical legacy rows. */
export function specificationRows(
  attributes: ProductAttribute[] | undefined, specs: GenericSpec[] | undefined, lang: Language,
) {
  const structured = (attributes ?? [])
    .map((attribute, index) => ({ attribute, index }))
    .filter(({ attribute }) => Boolean(attribute?.id && localized(attribute.name, lang) && localized(attribute.value, lang)))
    .sort((a, b) => (a.attribute.sortOrder ?? a.index) - (b.attribute.sortOrder ?? b.index) || a.index - b.index)
    .map(({ attribute }) => ({ key: attribute.id, label: localized(attribute.name, lang), value: localized(attribute.value, lang) }));
  const known = new Set(structured.map((row) => identity(row.label, row.value)));
  const legacy = (specs ?? []).flatMap((spec, index) => {
    const label = localized(spec?.label, lang);
    const value = localized(spec?.value, lang);
    return label && value && !known.has(identity(label, value))
      ? [{ key: `legacy-${index}`, label, value }]
      : [];
  });
  return [...structured, ...legacy];
}
