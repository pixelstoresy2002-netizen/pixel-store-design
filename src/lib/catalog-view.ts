import type { FilterState, Offer, Product } from '../types/store.ts';
import { filterAndSortProducts } from '../utils/storeLogic.ts';

/** A catalog response is already filtered, sorted and paginated by the API. */
export function catalogVisibleProducts(
  products: Product[], remote: boolean, offers: Offer[], rate: number,
  filters: FilterState, nowMs: number,
) {
  return remote ? products : filterAndSortProducts(products, offers, rate, filters, nowMs);
}

export function catalogResultCount(remote: boolean, serverTotal: number | undefined, visibleCount: number) {
  return remote ? (serverTotal ?? 0) : visibleCount;
}

export function catalogTotalPages(remote: boolean, serverTotalPages: number | undefined, visibleCount: number, pageSize: number) {
  return remote ? (serverTotalPages ?? 0) : Math.max(1, Math.ceil(visibleCount / pageSize));
}

/** The provider already resets remote pagination when a filter changes. */
export function resetLocalPageAfterFilterChange(remote: boolean, setLocalPage: (page: number) => void) {
  if (!remote) setLocalPage(1);
}

/** Keep pagination bounded even when the backend reports many pages. */
export function catalogPageWindow(current: number, total: number): number[] {
  if (!Number.isSafeInteger(total) || total < 1) return [];
  if (total <= 5) return Array.from({ length: total }, (_, index) => index + 1);
  const page = Math.min(Math.max(Math.trunc(current) || 1, 1), total);
  const start = Math.min(Math.max(page - 1, 1), total - 2);
  return [...new Set([1, start, start + 1, start + 2, total])].sort((a, b) => a - b);
}
