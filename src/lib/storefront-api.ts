import { freshUntil } from './public-freshness.ts';
import type {
  Brand, CatalogAttributeFilter, Category, HeroSlide, Offer, Product, PromoBanner, StoreService, StoreSettings, UseCaseTag,
} from '@/types/store';
import { customerInterestBody, isVariantFamily, type CustomerInterestPayload } from './variant-selection.ts';
import { readAttributeFilters } from './catalog-attributes.ts';

export const apiBaseUrl = (process.env.NEXT_PUBLIC_API_BASE_URL || 'https://api.pixelstoreonline.com').replace(/\/$/, '');
export const apiUrl = (path: string) => `${apiBaseUrl}${path}`;

export type CustomerInterestResult = 'success' | 'validation-error' | 'duplicate' | 'unavailable' | 'variant-required' | 'variant-invalid' | 'variant-unavailable' | 'rate-limited' | 'request-too-large' | 'error';
export type CustomerInterestResponse = { status: CustomerInterestResult; priceUsdCents?: number; variantId?: string };
export type StorefrontDataStatus = 'ready' | 'unavailable';
export type StorefrontInitialData = {
  initialNowMs: number;
  status: StorefrontDataStatus;
  products: Product[]; categories: Category[]; brands: Brand[]; useCaseTags: UseCaseTag[];
  catalogKey?: string;
  catalogProducts?: Product[];
  catalogPagination?: { page: number; limit: number; total: number; totalPages: number };
  catalogAttributeFilters?: CatalogAttributeFilter[];
  offers: Offer[]; heroSlides: HeroSlide[]; promoBanners: PromoBanner[]; services: StoreService[];
  settings: StoreSettings | null;
};

export class PublicApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'PublicApiError';
    this.status = status;
  }
}

type Bilingual = { ar: string; en: string };
type ApiProduct = Product;
type ApiContent = {
  catalog?: { categories?: Array<{ id: string; slug: string; name: Bilingual; description: Bilingual; imageUrl: string | null; productCount?: number; sortOrder: number; parent: { slug: string } | null; useCaseTags: Array<{ slug: string }> }>; brands?: Array<{ slug: string; name: string }>; useCaseTags?: Array<{ slug: string; name: Bilingual; description: Bilingual; categorySlugs: string[]; sortOrder: number }> };
  homepage?: { banners?: Array<{ id: string; kind: 'HERO' | 'PROMO'; title: Bilingual; subtitle: Bilingual; imageUrl: string; destinationUrl: string | null; destinationLabel: Bilingual }> };
  offers?: Array<{ id: string; title: Bilingual; priceUsdCents: number; startsAt: string; endsAt: string; product: { id: string } }>;
  services?: Array<{ id: string; slug: string; name: Bilingual; shortDescription: Bilingual; description: Bilingual; highlights: unknown; workflowSteps: unknown; isFeatured: boolean; images: Array<{ url: string }> }>;
  settings?: { storeName: Bilingual; storeDescription: Bilingual; usdToSypRate: number; contact: { phone: string | null; whatsapp: string | null; email: string | null; address: Bilingual; facebook: string | null; instagram: string | null } } | null;
};

function emptySettings(): StoreSettings {
  return { storeName: { ar: '', en: '' }, tagline: { ar: '', en: '' }, usdToSypRate: 0, phone: '', whatsappNumber: '', address: { ar: '', en: '' }, workingHours: { ar: '', en: '' }, instagramHandle: '', facebookPage: '', telegramChannel: '', topPromoBanner: { ar: '', en: '' }, topPromoActive: false };
}

function destination(url: string | null) {
  const path = url?.replace(/^https?:\/\/[^/]+/u, '') ?? '';
  if (path.startsWith('/catalog')) return { targetView: 'shop' as const };
  if (path.startsWith('/offers')) return { targetView: 'offers' as const };
  const service = /^\/services(?:\/([a-z0-9-]+))?\/?(?:[?#].*)?$/u.exec(path);
  if (service) return { targetView: 'services' as const, ...(service[1] ? { targetCategory: service[1] === 'service-cooling' ? 'cooling-solutions' : service[1] } : {}) };
  if (path.startsWith('/contact')) return { targetView: 'contact' as const };
  const category = /^\/category\/([^/]+)(?:\/([^/?#]+))?/u.exec(path);
  return category ? { targetView: 'category' as const, targetCategory: category[1], ...(category[2] ? { targetSubcategory: category[2] } : {}) } : { targetView: 'home' as const };
}

function asBilingual(value: unknown): Bilingual {
  const source = value as Partial<Bilingual> | null;
  const ar = source?.ar?.trim() ?? '';
  const en = source?.en?.trim() ?? '';
  return { ar: ar || en, en: en || ar };
}
function object(value: unknown): Record<string, unknown> | null { return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null; }
function workflow(value: unknown) { return Array.isArray(value) ? value.flatMap((entry) => { const item = object(entry); const title = item ? asBilingual({ ar: item.titleAr, en: item.titleEn }) : null; return title?.ar || title?.en ? [title] : []; }) : []; }
function highlights(value: unknown) { return Array.isArray(value) ? value.flatMap((entry) => { const item = object(entry); if (!item) return []; const title = asBilingual({ ar: item.titleAr, en: item.titleEn }); return title.ar || title.en ? [{ title, description: asBilingual({ ar: item.descriptionAr, en: item.descriptionEn }) }] : []; }) : []; }

export function mapApiProduct(product: ApiProduct): Product {
  return {
    ...product,
    name: asBilingual(product.name),
    description: asBilingual(product.description),
    ...(Array.isArray(product.attributes) ? { attributes: product.attributes.map((attribute) => ({
      ...attribute,
      name: asBilingual(attribute.name),
      value: asBilingual(attribute.value),
    })) } : {}),
  };
}

export function mapApiContent(content: ApiContent) {
  const catalog = content.catalog ?? {};
  const categories: Category[] = (catalog.categories ?? []).map((item) => ({ id: item.slug, slug: item.slug, name: asBilingual(item.name), description: asBilingual(item.description), iconKey: '', ...(typeof item.productCount === 'number' ? { productCount: item.productCount } : {}), visualKey: item.imageUrl ?? '', ...(item.parent ? { parentId: item.parent.slug } : {}), useCaseIds: item.useCaseTags.map((tag) => tag.slug), sortOrder: item.sortOrder, isActive: true }));
  const brands: Brand[] = (catalog.brands ?? []).map((item) => ({ id: item.slug, slug: item.slug, name: item.name, country: { ar: '', en: '' }, featured: false, isActive: true }));
  const useCaseTags: UseCaseTag[] = (catalog.useCaseTags ?? []).map((item) => ({ id: item.slug, slug: item.slug, name: asBilingual(item.name), subtitle: asBilingual(item.description), applicableCategories: item.categorySlugs, accentColor: 'purple', visualKey: '', sortOrder: item.sortOrder, isActive: true }));
  const banners = content.homepage?.banners ?? [];
  const heroSlides: HeroSlide[] = banners.filter((item) => item.kind === 'HERO').map((item, index) => ({ id: item.id, kicker: { ar: '', en: '' }, title: asBilingual(item.title), subtitle: asBilingual(item.subtitle), ctaLabel: asBilingual(item.destinationLabel), visualKey: item.imageUrl, ...destination(item.destinationUrl), accent: '', sortOrder: index, isActive: true }));
  const promoBanners: PromoBanner[] = banners.filter((item) => item.kind === 'PROMO').map((item, index) => ({ id: item.id, kicker: { ar: '', en: '' }, title: asBilingual(item.title), subtitle: asBilingual(item.subtitle), ctaLabel: asBilingual(item.destinationLabel), visualKey: item.imageUrl, ...destination(item.destinationUrl), themeVariant: 'dark', sortOrder: index, isActive: true }));
  const offers: Offer[] = (content.offers ?? []).map((item) => ({ id: item.id, productId: item.product.id, title: asBilingual(item.title), badgeText: asBilingual(item.title), offerPriceUsd: item.priceUsdCents / 100, startTime: item.startsAt, endTime: item.endsAt, isExclusive: false, isActive: true }));
  const services: StoreService[] = (content.services ?? []).map((item, index) => ({ id: item.id, slug: item.slug, title: asBilingual(item.name), badge: { ar: '', en: '' }, subtitle: asBilingual(item.shortDescription), summary: asBilingual(item.shortDescription), description: asBilingual(item.description), ...(item.images[0] ? { primaryImage: item.images[0].url } : {}), galleryImages: item.images.map((image) => image.url), highlights: highlights(item.highlights), checklist: workflow(item.workflowSteps), turnaroundNote: { ar: '', en: '' }, iconKey: item.slug.includes('cool') ? 'cooling' : item.slug.includes('camera') ? 'cameras' : 'maintenance', isActive: true, isFeatured: item.isFeatured, sortOrder: index }));
  const settings = content.settings ? { storeName: asBilingual(content.settings.storeName), tagline: asBilingual(content.settings.storeDescription), usdToSypRate: content.settings.usdToSypRate, phone: content.settings.contact.phone ?? '', whatsappNumber: content.settings.contact.whatsapp ?? '', address: asBilingual(content.settings.contact.address), workingHours: { ar: '', en: '' }, instagramHandle: content.settings.contact.instagram ?? '', facebookPage: content.settings.contact.facebook ?? '', telegramChannel: '', topPromoBanner: { ar: '', en: '' }, topPromoActive: false } : null;
  return { categories, brands, useCaseTags, heroSlides, promoBanners, offers, services, settings };
}

// Concurrent SSR loaders can share a public GET, never a settled commercial response.
type ObserveLifetime = (until: number) => void;
const pendingReads = new Map<string, Promise<{ value: unknown; until: number }>>();
async function envelope<T>(path: string, observe?: ObserveLifetime): Promise<T> {
  let pending = pendingReads.get(path);
  if (!pending) {
    const started = Date.now();
    pending = (async () => {
      const response = await fetch(apiUrl(path), { headers: { accept: 'application/json' }, cache: 'no-store' });
      const body = await response.json() as { data?: T; error?: { message?: string } };
      if (!response.ok || body.data === undefined) throw new PublicApiError(body.error?.message || 'Store data is temporarily unavailable.', response.status);
      return { value: body.data, until: freshUntil(response.headers, started) };
    })();
    if (pendingReads.size < 64) pendingReads.set(path, pending);
  }
  try {
    const { value, until } = await pending;
    observe?.(until);
    return value as T;
  } finally {
    if (pendingReads.get(path) === pending) pendingReads.delete(path);
  }
}

export async function getStorefrontInitialData(options: {
  sections: string[];
  observeLifetime?: ObserveLifetime;
  products?: boolean;
  catalogQuery?: string;
}): Promise<StorefrontInitialData> {
  const sections = new URLSearchParams(options.sections.map(section => ['section', section]));
  try {
    const [homeCatalog, catalog, content] = await Promise.all([
      options.products ? envelope<{ items: ApiProduct[] }>('/api/catalog?limit=100', options.observeLifetime) : null,
      options.catalogQuery ? envelope<{ items: ApiProduct[]; pagination: NonNullable<StorefrontInitialData['catalogPagination']>; attributeFilters?: unknown }>(
        '/api/catalog?' + options.catalogQuery, options.observeLifetime
      ) : null,
      envelope<ApiContent>('/api/content?' + sections, options.observeLifetime),
    ]);
    const attributes = readAttributeFilters(catalog?.attributeFilters);
    return {
      status: 'ready', initialNowMs: Date.now(), products: homeCatalog?.items.map(mapApiProduct) ?? [],
      ...(catalog ? { catalogKey: options.catalogQuery, catalogProducts: catalog.items.map(mapApiProduct), catalogPagination: catalog.pagination } : {}),
      ...(attributes ? { catalogAttributeFilters: attributes } : {}),
      ...mapApiContent(content),
    };
  } catch { return { status: 'unavailable', initialNowMs: Date.now(), products: [], categories: [], brands: [], useCaseTags: [], offers: [], heroSlides: [], promoBanners: [], services: [], settings: null }; }
}

export async function getPublicProduct(slug: string, observe?: ObserveLifetime) { const data = await envelope<{ item: ApiProduct }>(`/api/products/${encodeURIComponent(slug)}`, observe); return mapApiProduct(data.item); }
export async function submitCustomerInterest(payload: CustomerInterestPayload): Promise<CustomerInterestResponse> {
  const body = customerInterestBody(payload);
  if (!body) return { status: 'variant-required' };
  try {
    const response = await fetch(apiUrl('/api/customer-interest'), {
      method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify(body),
    });
    const result = await response.json() as { data?: { status?: string; priceUsdCents?: number; variantId?: string }; error?: { code?: string } };
    const confirmedFamily = !isVariantFamily(payload.product) || (
      result.data?.variantId === body.variantId &&
      Number.isSafeInteger(result.data?.priceUsdCents) &&
      (result.data?.priceUsdCents ?? -1) >= 0
    );
    if (response.status === 201 && result.data?.status === 'success' && confirmedFamily) {
      return {
        status: 'success',
        ...(Number.isSafeInteger(result.data.priceUsdCents) && (result.data.priceUsdCents ?? -1) >= 0 ? { priceUsdCents: result.data.priceUsdCents } : {}),
        ...(typeof result.data.variantId === 'string' ? { variantId: result.data.variantId } : {}),
      };
    }
    if (response.status === 400 && result.error?.code === 'VARIANT_SELECTION_REQUIRED') return { status: 'variant-required' };
    if (response.status === 400 && result.error?.code === 'INVALID_VARIANT_SELECTION') return { status: 'variant-invalid' };
    if (response.status === 409 && result.error?.code === 'VARIANT_UNAVAILABLE') return { status: 'variant-unavailable' };
    if (response.status === 400 && result.error?.code === 'VALIDATION_ERROR') return { status: 'validation-error' };
    if (response.status === 409 && result.error?.code === 'DUPLICATE_REQUEST') return { status: 'duplicate' };
    if (response.status === 404 && result.error?.code === 'PRODUCT_UNAVAILABLE') return { status: 'unavailable' };
    if (response.status === 429 && result.error?.code === 'RATE_LIMITED') return { status: 'rate-limited' };
    if (response.status === 413 && result.error?.code === 'REQUEST_TOO_LARGE') return { status: 'request-too-large' };
    return { status: 'error' };
  } catch { return { status: 'error' }; }
}
export async function getPublicService(slug: string, observe?: ObserveLifetime) { const data = await envelope<{ item: ApiContent['services'] extends Array<infer T> ? T : never }>(`/api/services/${encodeURIComponent(slug)}`, observe); return mapApiContent({ services: [data.item] }).services[0] ?? null; }
export { emptySettings };
