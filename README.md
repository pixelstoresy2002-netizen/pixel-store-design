# Pixel Store Customer Frontend

The customer-facing Pixel Store storefront, built with Next.js App Router, React, TypeScript, and the approved bilingual Pixel Contrast design.

It consumes the standalone JSON API at `https://api.pixelstoreonline.com`; it does not contain Prisma, Neon credentials, Better Auth, migrations, or Admin functionality.

## Configuration

Copy `.env.example` to an ignored `.env.local` (or configure the deployment environment):

```dotenv
NEXT_PUBLIC_API_BASE_URL=https://api.pixelstoreonline.com
```

The production default is the public API URL, so builds do not require the API to be reachable.

## Commands

```powershell
npm ci
npm run dev
npm run typecheck
npm run lint
npm test
npm run build
```

## Customer routes

- `/` — homepage
- `/catalog` and `/category/[categoryId]` — searchable, filterable catalog
- `/products/[productId]` — product details
- `/offers` — current offers
- `/services` and `/services/[serviceId]` — services
- `/contact` — store contact details

Initial data is rendered by the server through the API. Catalog filtering and customer-interest submission use readable JSON requests directly to the API. The separate Admin Dashboard is hosted at `https://admin.pixelstoreonline.com`.
