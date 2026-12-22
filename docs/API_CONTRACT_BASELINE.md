# Public API Contract Baseline

Captured on 2026-12-22 from the official Pixel Store public API documents and bounded read-only GET requests. This is a compact compatibility reference, not a generated OpenAPI copy and not evidence of deployment or migration state.

## Sources

- OpenAPI 3.1.0: `https://api.pixelstoreonline.com/openapi.json`
- Swagger UI: `https://api.pixelstoreonline.com/docs`
- Postman collection: `https://api.pixelstoreonline.com/postman-collection.json`

## Documented public contract

All public JSON responses use `{ requestId, data }`; errors use `{ requestId, error: { code, message } }`.

| Route | Method | Consumer-relevant contract |
| --- | --- | --- |
| `/api/catalog` | GET | `items`, `pagination`, and `attributeFilters`; supports bounded `page`/`limit`, search, category/subcategory, repeated brands, availability, USD-decimal prices, sort, and repeated `attribute={definitionId}:{valueId}` filters. |
| `/api/products/{slug}` | GET | `data.item`; detail adds cent-denominated authoritative prices and `variantSelection` to the catalog product shape. |
| `/api/content` | GET | Active catalog, homepage, offers, services, and settings; accepts repeated `section` values. |
| `/api/customer-interest` | POST | Requires `productId`, `customerName`, `customerPhone`, and `note`; `variantId` is required only for a variant family. A successful response is `201` with server-authoritative `priceUsdCents`. |

Catalog `priceUsd` is a decimal display value. Product-detail and inquiry confirmation prices use integer USD cents. The customer must never submit a price as authoritative.

## Read-only runtime observations

- `GET /api/catalog?limit=2&page=1` returned the documented envelope with two items and valid pagination. Its runtime attribute-filter list was empty; that is an availability snapshot, not removal of the documented feature.
- `GET /api/catalog?limit=1&page=1&sort=price-asc` and `GET /api/catalog?limit=1&page=1&q=rog` both returned documented paginated responses.
- `GET /api/products/rog-strix-g16` returned the documented detail shape, integer-cent prices, and a disabled `variantSelection` with no items. This does not verify variant-family submission.
- `GET /api/content?section=catalog&section=settings` returned the documented catalog and settings sections, including an integer USD/SYP rate.

No mutation request was sent. Runtime observations do not establish database migration, inquiry acceptance, or variant publication status.
