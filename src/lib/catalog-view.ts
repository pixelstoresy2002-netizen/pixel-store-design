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
