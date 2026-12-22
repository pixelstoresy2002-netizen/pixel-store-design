import type { AttributeLabelCache, AttributeSelection, CatalogAttributeFilter, Language } from '../types/store.ts';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu;

export function attributeKey(selection: AttributeSelection) {
  return `${selection.definitionId}:${selection.valueId}`;
}

/** Mirrors the backend's first-20, ten-definition grouping and UUID normalization. */
export function normalizeAttributeSelections(values: AttributeSelection[]): AttributeSelection[] {
  const grouped = new Map<string, Set<string>>();
  for (const pair of values.slice(0, 20)) {
    if (!UUID.test(pair.definitionId) || !UUID.test(pair.valueId)) continue;
    const definitionId = pair.definitionId.toLocaleLowerCase('en-US');
    const valueId = pair.valueId.toLocaleLowerCase('en-US');
    const selected = grouped.get(definitionId) ?? new Set<string>();
    if (selected.size < 20) selected.add(valueId);
    grouped.set(definitionId, selected);
    if (grouped.size >= 10) break;
  }
  return [...grouped].flatMap(([definitionId, values]) =>
    [...values].sort().map((valueId) => ({ definitionId, valueId })));
}

export function attributeSelectionsFromParams(params: URLSearchParams) {
  return normalizeAttributeSelections(params.getAll('attribute').flatMap((value) => {
    const [definitionId, valueId, ...extra] = value.split(':');
    return definitionId && valueId && extra.length === 0 ? [{ definitionId, valueId }] : [];
  }));
}

export function toggleAttributeSelection(current: AttributeSelection[], pair: AttributeSelection) {
  const normalized = normalizeAttributeSelections(current);
  const key = attributeKey({ definitionId: pair.definitionId.toLocaleLowerCase('en-US'), valueId: pair.valueId.toLocaleLowerCase('en-US') });
  return normalized.some((selected) => attributeKey(selected) === key)
    ? normalized.filter((selected) => attributeKey(selected) !== key)
    : normalizeAttributeSelections([...normalized, pair]);
}

export function removeAttributeSelection(current: AttributeSelection[], pair: AttributeSelection) {
  const key = attributeKey({ definitionId: pair.definitionId.toLocaleLowerCase('en-US'), valueId: pair.valueId.toLocaleLowerCase('en-US') });
  return normalizeAttributeSelections(current).filter((selected) => attributeKey(selected) !== key);
}

/** Absent metadata means unsupported; an explicit empty array means supported. */
export function readAttributeFilters(value: unknown): CatalogAttributeFilter[] | undefined {
  if (!Array.isArray(value)) return undefined;
  return value.flatMap((definition) => {
    if (!definition || typeof definition.id !== 'string' || !UUID.test(definition.id) || !Array.isArray(definition.values)) return [];
    const name = { ar: definition.name?.ar ?? '', en: definition.name?.en?.trim() || definition.name?.ar || '' };
    return [{ id: definition.id.toLocaleLowerCase('en-US'), name, values: definition.values.flatMap((item: { id?: string; value?: { ar?: string; en?: string } }) => {
      if (!item || typeof item.id !== 'string' || !UUID.test(item.id)) return [];
      return [{ id: item.id.toLocaleLowerCase('en-US'), value: { ar: item.value?.ar ?? '', en: item.value?.en?.trim() || item.value?.ar || '' } }];
    }) }];
  });
}

export function mergeAttributeLabels(cache: AttributeLabelCache, filters: CatalogAttributeFilter[]) {
  const next = { ...cache };
  for (const definition of filters) {
    for (const item of definition.values) {
      next[attributeKey({ definitionId: definition.id, valueId: item.id })] = { name: definition.name, value: item.value };
    }
  }
  return next;
}

export function attributeText(value: { ar: string; en: string } | undefined, lang: Language, fallback: string) {
  return (lang === 'en' ? value?.en?.trim() || value?.ar?.trim() : value?.ar?.trim() || value?.en?.trim()) || fallback;
}

/** Current facets may narrow; keep selected values visible with cached labels. */
export function attributeGroupsForDisplay(filters: CatalogAttributeFilter[], selected: AttributeSelection[], cache: AttributeLabelCache) {
  const groups = filters.map((definition) => ({ ...definition, values: [...definition.values] }));
  for (const pair of selected) {
    let group = groups.find((definition) => definition.id === pair.definitionId);
    if (group?.values.some((item) => item.id === pair.valueId)) continue;
    const cached = cache[attributeKey(pair)];
    if (!group) {
      group = { id: pair.definitionId, name: cached?.name ?? { ar: 'مواصفة', en: 'Specification' }, values: [] };
      groups.push(group);
    }
    group.values.push({ id: pair.valueId, value: cached?.value ?? { ar: 'قيمة محددة', en: 'Selected value' } });
  }
  return groups;
}
