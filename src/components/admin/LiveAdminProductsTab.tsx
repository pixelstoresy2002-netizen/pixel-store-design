'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';

import {
  changedProductPayload,
  createPayload,
  type LiveProductCreateDraft,
  type LiveProductDraft,
} from './live-admin-products-contract';

type Language = 'ar' | 'en';
type Condition = 'NEW' | 'USED';
type StockStatus = 'IN_STOCK' | 'OUT_OF_STOCK' | 'ON_REQUEST';

type Product = {
  id: string;
  sku: string;
  slug: string;
  name: { ar: string; en: string };
  description: { ar: string; en: string };
  priceUsdCents: number;
  condition: Condition;
  stockStatus: StockStatus;
  isActive: boolean;
  updatedAt: string;
  category: { id: string; name: { ar: string; en: string } };
  brand: { id: string; name: string };
};

type CategoryReference = { id: string; parentId: string | null; nameAr: string; nameEn: string };
type BrandReference = { id: string; name: string };
type References = { categories: CategoryReference[]; brands: BrandReference[] };
type Listing = { items: Product[]; pagination: { page: number; limit: number; total: number; totalPages: number } };
type ApiResponse<T> = { data?: T; error?: { code?: string; message?: string } };

type Filters = {
  q: string;
  categoryId: string;
  brandId: string;
  condition: '' | Condition;
  active: '' | 'true' | 'false';
  sort: 'updatedAt' | 'createdAt' | 'priceUsd' | 'name' | 'sku';
  order: 'asc' | 'desc';
};

const emptyFilters: Filters = {
  q: '', categoryId: '', brandId: '', condition: '', active: '', sort: 'updatedAt', order: 'desc',
};

function emptyCreateDraft(): LiveProductCreateDraft {
  return { sku: '', slug: '', nameAr: '', nameEn: '', priceUsd: '', categoryId: '', brandId: '' };
}

function toEditDraft(product: Product): LiveProductDraft {
  return {
    sku: product.sku, slug: product.slug, nameAr: product.name.ar, nameEn: product.name.en,
    descriptionAr: product.description.ar, descriptionEn: product.description.en,
    condition: product.condition, stockStatus: product.stockStatus, isActive: product.isActive,
    categoryId: product.category.id, brandId: product.brand.id,
  };
}

function apiMessage(body: ApiResponse<unknown>, fallback: string) {
  return body.error?.message || fallback;
}

function categoryLabel(category: CategoryReference, categories: CategoryReference[], lang: Language) {
  const parent = category.parentId ? categories.find((candidate) => candidate.id === category.parentId) : undefined;
  const name = lang === 'ar' ? category.nameAr : category.nameEn;
  if (!parent) return name;
  return `${lang === 'ar' ? parent.nameAr : parent.nameEn} / ${name}`;
}

const inputClassName = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-[#e86930] focus:ring-2 focus:ring-[#e86930]/20 disabled:cursor-not-allowed disabled:bg-slate-100';

export function LiveAdminProductsTab({ lang }: { lang: Language }) {
  const [listing, setListing] = useState<Listing>();
  const [references, setReferences] = useState<References>();
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [createDraft, setCreateDraft] = useState<LiveProductCreateDraft>(emptyCreateDraft);
  const [createError, setCreateError] = useState('');
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Product>();
  const [editDraft, setEditDraft] = useState<LiveProductDraft>();
  const [editError, setEditError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [saving, setSaving] = useState(false);

  const text = lang === 'ar'
    ? { title: 'إدارة المنتجات', search: 'ابحث بالاسم أو SKU', loading: 'جارٍ تحميل المنتجات…', retry: 'إعادة المحاولة', create: 'إضافة منتج', cancel: 'إلغاء', save: 'حفظ التغييرات', creating: 'جارٍ الإنشاء…', saving: 'جارٍ الحفظ…', edit: 'تعديل', noProducts: 'لا توجد منتجات مطابقة.', product: 'المنتج', price: 'السعر', visibility: 'الظهور', condition: 'الحالة', stock: 'التوفر', category: 'الفئة', brand: 'العلامة', sku: 'SKU', slug: 'Slug', nameAr: 'الاسم بالعربية', nameEn: 'الاسم بالإنجليزية', descriptionAr: 'الوصف بالعربية', descriptionEn: 'الوصف بالإنجليزية', priceUsd: 'السعر بالدولار الأمريكي', previous: 'السابق', next: 'التالي', visible: 'ظاهر', hidden: 'مخفي', required: 'أكمل جميع الحقول المطلوبة.', priceInvalid: 'أدخل سعراً صحيحاً بالدولار بحد أقصى منزلتين عشريتين.', noChanges: 'لا توجد تغييرات للحفظ.', stale: 'تم تحديث المنتج على الخادم. راجع البيانات الحالية ثم أعد المحاولة.', new: 'جديد', used: 'مستعمل', inStock: 'متوفر', outOfStock: 'غير متوفر', onRequest: 'حسب الطلب', selectCategory: 'اختر الفئة', selectBrand: 'اختر العلامة', records: 'منتج', readOnly: 'للقراءة فقط حالياً' }
    : { title: 'Product management', search: 'Search name or SKU', loading: 'Loading products…', retry: 'Retry', create: 'Add product', cancel: 'Cancel', save: 'Save changes', creating: 'Creating…', saving: 'Saving…', edit: 'Edit', noProducts: 'No matching products.', product: 'Product', price: 'Price', visibility: 'Visibility', condition: 'Condition', stock: 'Availability', category: 'Category', brand: 'Brand', sku: 'SKU', slug: 'Slug', nameAr: 'Arabic name', nameEn: 'English name', descriptionAr: 'Arabic description', descriptionEn: 'English description', priceUsd: 'USD price', previous: 'Previous', next: 'Next', visible: 'Visible', hidden: 'Hidden', required: 'Complete all required fields.', priceInvalid: 'Enter a valid USD price with at most two decimal places.', noChanges: 'There are no changes to save.', stale: 'The product changed on the server. Review the latest data before saving again.', new: 'New', used: 'Used', inStock: 'In stock', outOfStock: 'Out of stock', onRequest: 'On request', selectCategory: 'Select category', selectBrand: 'Select brand', records: 'products', readOnly: 'Read-only for now' };

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError('');
    const params = new URLSearchParams({ includeReferences: 'true', page: String(page), limit: '20', sort: filters.sort, order: filters.order });
    if (filters.q.trim()) params.set('q', filters.q.trim());
    if (filters.categoryId) params.set('categoryId', filters.categoryId);
    if (filters.brandId) params.set('brandId', filters.brandId);
    if (filters.condition) params.set('condition', filters.condition);
    if (filters.active) params.set('active', filters.active);
    try {
      const response = await fetch(`/api/admin/products?${params.toString()}`, { credentials: 'same-origin', headers: { accept: 'application/json' }, signal });
      const body = await response.json() as ApiResponse<Listing & { references?: References }>;
      if (!response.ok || !body.data) throw new Error(apiMessage(body, 'Unable to load products.'));
      setListing({ items: body.data.items, pagination: body.data.pagination });
      if (body.data.references) setReferences(body.data.references);
    } catch (reason) {
      if ((reason as Error).name !== 'AbortError') setError(reason instanceof Error ? reason.message : 'Unable to load products.');
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [filters, page]);

  useEffect(() => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => { void load(controller.signal); }, 200);
    return () => { window.clearTimeout(timeout); controller.abort(); };
  }, [load]);

  const categories = useMemo(() => references?.categories ?? [], [references]);
  const brands = useMemo(() => references?.brands ?? [], [references]);
  const categoryOptions = useMemo(() => categories.map((category) => ({ id: category.id, label: categoryLabel(category, categories, lang) })), [categories, lang]);
  const money = useMemo(() => new Intl.NumberFormat(lang === 'ar' ? 'ar' : 'en-US', { style: 'currency', currency: 'USD' }), [lang]);
  const setFilter = <K extends keyof Filters>(key: K, value: Filters[K]) => { setFilters((current) => ({ ...current, [key]: value })); setPage(1); };

  async function submitCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const payload = createPayload(createDraft);
    if (!payload || Object.values(payload).some((value) => value === '')) { setCreateError(payload ? text.required : text.priceInvalid); return; }
    setCreating(true); setCreateError('');
    try {
      const response = await fetch('/api/admin/products', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify(payload) });
      const body = await response.json() as ApiResponse<{ item: Product }>;
      if (!response.ok || !body.data) throw new Error(apiMessage(body, 'Unable to create product.'));
      setCreateDraft(emptyCreateDraft()); setCreateOpen(false); setPage(1); await load();
    } catch (reason) { setCreateError(reason instanceof Error ? reason.message : 'Unable to create product.'); } finally { setCreating(false); }
  }

  function startEditing(product: Product) { setEditing(product); setEditDraft(toEditDraft(product)); setEditError(''); }

  async function submitEdit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing || !editDraft) return;
    const payload = changedProductPayload(editing.id, editing.updatedAt, toEditDraft(editing), editDraft);
    if (!payload) { setEditError(text.noChanges); return; }
    setSaving(true); setEditError('');
    try {
      const response = await fetch('/api/admin/products', { method: 'PATCH', credentials: 'same-origin', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify(payload) });
      const body = await response.json() as ApiResponse<{ item: Product }>;
      if (!response.ok || !body.data) {
        if (response.status === 409) { setEditing(undefined); setEditDraft(undefined); await load(); setFeedback(text.stale); return; }
        throw new Error(apiMessage(body, 'Unable to update product.'));
      }
      setEditing(body.data.item); setEditDraft(toEditDraft(body.data.item)); await load();
    } catch (reason) { setEditError(reason instanceof Error ? reason.message : 'Unable to update product.'); } finally { setSaving(false); }
  }

  const field = (label: string, value: string, onChange: (value: string) => void, textarea = false) => <label className="block text-sm font-medium text-slate-700"><span>{label}</span>{textarea ? <textarea value={value} onChange={(event) => onChange(event.target.value)} rows={3} className={`${inputClassName} mt-1 resize-y`} /> : <input value={value} onChange={(event) => onChange(event.target.value)} className={`${inputClassName} mt-1`} />}</label>;
  const referencesReady = categories.length > 0 && brands.length > 0;
  const productCondition = (value: Condition) => value === 'NEW' ? text.new : text.used;
  const productStock = (value: StockStatus) => value === 'IN_STOCK' ? text.inStock : value === 'OUT_OF_STOCK' ? text.outOfStock : text.onRequest;

  return <section className="space-y-5" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-bold text-[#111318]">{text.title}</h2><p className="mt-1 text-sm text-slate-500">{listing?.pagination.total ?? 0} {text.records}</p></div><button type="button" onClick={() => { setCreateOpen((open) => !open); setCreateError(''); }} disabled={!referencesReady} className="rounded-lg bg-[#e86930] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#d75b24] focus:outline-none focus:ring-2 focus:ring-[#e86930] focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50">{text.create}</button></div>
    {createOpen && <form onSubmit={submitCreate} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"><div className="mb-4 flex items-center justify-between gap-3"><h3 className="font-bold text-[#111318]">{text.create}</h3><button type="button" onClick={() => setCreateOpen(false)} className="text-sm text-slate-600 underline">{text.cancel}</button></div><div className="grid gap-4 md:grid-cols-2">{field(text.sku, createDraft.sku, (value) => setCreateDraft((current) => ({ ...current, sku: value })))}{field(text.slug, createDraft.slug, (value) => setCreateDraft((current) => ({ ...current, slug: value })))}{field(text.nameAr, createDraft.nameAr, (value) => setCreateDraft((current) => ({ ...current, nameAr: value })))}{field(text.nameEn, createDraft.nameEn, (value) => setCreateDraft((current) => ({ ...current, nameEn: value })))}{field(text.priceUsd, createDraft.priceUsd, (value) => setCreateDraft((current) => ({ ...current, priceUsd: value })))}<label className="block text-sm font-medium text-slate-700"><span>{text.category}</span><select required value={createDraft.categoryId} onChange={(event) => setCreateDraft((current) => ({ ...current, categoryId: event.target.value }))} className={`${inputClassName} mt-1`}><option value="">{text.selectCategory}</option>{categoryOptions.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}</select></label><label className="block text-sm font-medium text-slate-700"><span>{text.brand}</span><select required value={createDraft.brandId} onChange={(event) => setCreateDraft((current) => ({ ...current, brandId: event.target.value }))} className={`${inputClassName} mt-1`}><option value="">{text.selectBrand}</option>{brands.map((brand) => <option key={brand.id} value={brand.id}>{brand.name}</option>)}</select></label></div>{createError && <p role="alert" className="mt-4 text-sm text-rose-700">{createError}</p>}<button disabled={creating} type="submit" className="mt-5 rounded-lg bg-[#111318] px-4 py-2 text-sm font-semibold text-white focus:outline-none focus:ring-2 focus:ring-[#e86930] focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60">{creating ? text.creating : text.create}</button></form>}
    {editing && editDraft && <form onSubmit={submitEdit} className="rounded-xl border border-[#e86930]/40 bg-white p-5 shadow-sm"><div className="mb-4 flex items-center justify-between gap-3"><h3 className="font-bold text-[#111318]">{text.edit}: {editing.name[lang]}</h3><button type="button" onClick={() => { setEditing(undefined); setEditDraft(undefined); }} className="text-sm text-slate-600 underline">{text.cancel}</button></div><div className="grid gap-4 md:grid-cols-2">{field(text.sku, editDraft.sku, (value) => setEditDraft((current) => current && ({ ...current, sku: value })))}{field(text.slug, editDraft.slug, (value) => setEditDraft((current) => current && ({ ...current, slug: value })))}{field(text.nameAr, editDraft.nameAr, (value) => setEditDraft((current) => current && ({ ...current, nameAr: value })))}{field(text.nameEn, editDraft.nameEn, (value) => setEditDraft((current) => current && ({ ...current, nameEn: value })))}{field(text.descriptionAr, editDraft.descriptionAr, (value) => setEditDraft((current) => current && ({ ...current, descriptionAr: value })), true)}{field(text.descriptionEn, editDraft.descriptionEn, (value) => setEditDraft((current) => current && ({ ...current, descriptionEn: value })), true)}<label className="block text-sm font-medium text-slate-700"><span>{text.category}</span><select value={editDraft.categoryId} onChange={(event) => setEditDraft((current) => current && ({ ...current, categoryId: event.target.value }))} className={`${inputClassName} mt-1`}>{categoryOptions.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}</select></label><label className="block text-sm font-medium text-slate-700"><span>{text.brand}</span><select value={editDraft.brandId} onChange={(event) => setEditDraft((current) => current && ({ ...current, brandId: event.target.value }))} className={`${inputClassName} mt-1`}>{brands.map((brand) => <option key={brand.id} value={brand.id}>{brand.name}</option>)}</select></label><label className="block text-sm font-medium text-slate-700"><span>{text.condition}</span><select value={editDraft.condition} onChange={(event) => setEditDraft((current) => current && ({ ...current, condition: event.target.value as Condition }))} className={`${inputClassName} mt-1`}><option value="NEW">{text.new}</option><option value="USED">{text.used}</option></select></label><label className="block text-sm font-medium text-slate-700"><span>{text.stock}</span><select value={editDraft.stockStatus} onChange={(event) => setEditDraft((current) => current && ({ ...current, stockStatus: event.target.value as StockStatus }))} className={`${inputClassName} mt-1`}><option value="IN_STOCK">{text.inStock}</option><option value="OUT_OF_STOCK">{text.outOfStock}</option><option value="ON_REQUEST">{text.onRequest}</option></select></label><label className="flex items-center gap-2 text-sm font-medium text-slate-700"><input type="checkbox" checked={editDraft.isActive} onChange={(event) => setEditDraft((current) => current && ({ ...current, isActive: event.target.checked }))} className="size-4 accent-[#e86930]" />{text.visible}</label><div className="text-sm font-medium text-slate-700"><span>{text.price}</span><p className="mt-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-slate-600">{money.format(editing.priceUsdCents / 100)} · {text.readOnly}</p></div></div>{editError && <p role="alert" className="mt-4 text-sm text-rose-700">{editError}</p>}<button disabled={saving} type="submit" className="mt-5 rounded-lg bg-[#111318] px-4 py-2 text-sm font-semibold text-white focus:outline-none focus:ring-2 focus:ring-[#e86930] focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60">{saving ? text.saving : text.save}</button></form>}
    <div className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 md:grid-cols-3 xl:grid-cols-6"><input value={filters.q} onChange={(event) => setFilter('q', event.target.value)} placeholder={text.search} className={`${inputClassName} md:col-span-2`} /><select value={filters.categoryId} onChange={(event) => setFilter('categoryId', event.target.value)} className={inputClassName}><option value="">{text.category}</option>{categoryOptions.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}</select><select value={filters.brandId} onChange={(event) => setFilter('brandId', event.target.value)} className={inputClassName}><option value="">{text.brand}</option>{brands.map((brand) => <option key={brand.id} value={brand.id}>{brand.name}</option>)}</select><select value={filters.condition} onChange={(event) => setFilter('condition', event.target.value as Filters['condition'])} className={inputClassName}><option value="">{text.condition}</option><option value="NEW">{text.new}</option><option value="USED">{text.used}</option></select><select value={filters.active} onChange={(event) => setFilter('active', event.target.value as Filters['active'])} className={inputClassName}><option value="">{text.visibility}</option><option value="true">{text.visible}</option><option value="false">{text.hidden}</option></select><select value={`${filters.sort}:${filters.order}`} onChange={(event) => { const [sort, order] = event.target.value.split(':') as [Filters['sort'], Filters['order']]; setFilters((current) => ({ ...current, sort, order })); setPage(1); }} className={inputClassName}><option value="updatedAt:desc">Updated</option><option value="createdAt:desc">Created</option><option value="priceUsd:asc">Price ↑</option><option value="priceUsd:desc">Price ↓</option><option value="name:asc">Name</option><option value="sku:asc">SKU</option></select></div>
    {loading && !listing && <p className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">{text.loading}</p>}{error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{error} <button type="button" onClick={() => void load()} className="font-semibold underline">{text.retry}</button></div>}{feedback && <div role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">{feedback}</div>}
    {!error && listing && <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm"><table className="w-full text-sm"><thead className="border-b border-slate-200 bg-slate-50 text-start text-slate-600"><tr><th className="p-3 text-start">{text.sku}</th><th className="p-3 text-start">{text.product}</th><th className="p-3 text-start">{text.price}</th><th className="p-3 text-start">{text.condition}</th><th className="p-3 text-start">{text.stock}</th><th className="p-3 text-start">{text.visibility}</th><th className="p-3 text-start"><span className="sr-only">{text.edit}</span></th></tr></thead><tbody>{listing.items.map((product) => <tr key={product.id} className="border-b border-slate-100 last:border-0"><td className="p-3 font-mono text-xs">{product.sku}</td><td className="p-3"><p className="font-semibold text-slate-900">{product.name[lang]}</p><p className="mt-1 text-xs text-slate-500">{product.category.name[lang]} · {product.brand.name}</p></td><td className="p-3 whitespace-nowrap">{money.format(product.priceUsdCents / 100)}</td><td className="p-3">{productCondition(product.condition)}</td><td className="p-3">{productStock(product.stockStatus)}</td><td className="p-3"><span className={product.isActive ? 'text-emerald-700' : 'text-slate-500'}>{product.isActive ? text.visible : text.hidden}</span></td><td className="p-3"><button type="button" onClick={() => startEditing(product)} className="rounded-md px-2 py-1 font-semibold text-[#c84d18] underline focus:outline-none focus:ring-2 focus:ring-[#e86930]">{text.edit}</button></td></tr>)}</tbody></table>{!listing.items.length && <p className="p-8 text-center text-sm text-slate-500">{text.noProducts}</p>}</div>}
    {loading && listing && <p className="text-center text-xs text-slate-500">{text.loading}</p>}{listing && listing.pagination.totalPages > 1 && <div className="flex items-center justify-center gap-3"><button type="button" disabled={listing.pagination.page <= 1 || loading} onClick={() => setPage((current) => current - 1)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-50">{text.previous}</button><span className="text-sm text-slate-600">{listing.pagination.page}/{listing.pagination.totalPages}</span><button type="button" disabled={listing.pagination.page >= listing.pagination.totalPages || loading} onClick={() => setPage((current) => current + 1)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-50">{text.next}</button></div>}
  </section>;
}
