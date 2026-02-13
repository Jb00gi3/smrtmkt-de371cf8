# SmartMarket

Compare grocery prices across multiple stores. Build a shopping list, select your stores, and SmartMarket finds the cheapest cart — whether you shop at one store or mix and match.

## Tech Stack

- **Frontend**: Next.js 16 (App Router) + TypeScript + Tailwind CSS v4 + shadcn/ui
- **Backend**: Next.js API Routes
- **Database**: SQLite via Prisma (swap to Postgres by changing `datasource` in schema)
- **Testing**: Vitest

## Quick Start

### 1. Install dependencies

```bash
npm install
```

### 2. Set up environment

```bash
cp .env.example .env
```

Edit `.env` if you want a different admin password.

### 3. Generate Prisma client & push schema

```bash
npx prisma generate
npx prisma db push
```

### 4. Seed the database (3 stores, 15 products)

```bash
npm run db:seed
```

### 5. Run the dev server

```bash
npm run dev
```

Visit [http://localhost:3000](http://localhost:3000).

## Pages

| Path       | Description                                                    |
| ---------- | -------------------------------------------------------------- |
| `/`        | Landing page with pitch and CTA                                |
| `/compare` | Main app — store selector, list builder, price comparison      |
| `/admin`   | Admin panel — CSV upload, data health (password-protected)     |

## CSV Import

### Via Admin UI

1. Go to `/admin` and enter the admin password (default: `smartmarket-admin`)
2. Upload a CSV file with columns:

```
store_name, store_sku, title, upc, brand, category, size_value, size_unit, price, sale_price, is_on_sale, availability
```

### Via CLI

```bash
npm run db:import -- sample_data/kroger_products.csv
npm run db:import -- sample_data/walmart_products.csv
```

### Sample CSVs

Two sample CSV files are provided under `sample_data/`:
- `kroger_products.csv` — 15 products with Kroger pricing
- `walmart_products.csv` — 15 products with Walmart pricing

## Environment Variables

| Variable         | Description                  | Default              |
| ---------------- | ---------------------------- | -------------------- |
| `DATABASE_URL`   | SQLite connection string     | `file:./dev.db`      |
| `ADMIN_PASSWORD` | Password for admin page      | `smartmarket-admin`  |

## Scripts

| Command             | Description                                 |
| ------------------- | ------------------------------------------- |
| `npm run dev`       | Start Next.js dev server                    |
| `npm run build`     | Production build                            |
| `npm run test`      | Run unit tests (pricing logic)              |
| `npm run test:watch`| Run tests in watch mode                     |
| `npm run db:push`   | Push Prisma schema to database              |
| `npm run db:generate` | Regenerate Prisma client                  |
| `npm run db:seed`   | Seed database with sample data              |
| `npm run db:import` | Import a CSV file (`-- path/to/file.csv`)   |

## Architecture

```
src/
├── app/
│   ├── page.tsx                  # Landing page
│   ├── compare/page.tsx          # Main comparison app
│   ├── admin/page.tsx            # Admin panel
│   └── api/
│       ├── stores/               # GET stores
│       ├── products/search/      # GET product search
│       ├── lists/                # GET/POST/PUT shopping lists
│       ├── cart/compute/         # POST compute cheapest cart
│       └── admin/
│           ├── upload/           # POST CSV upload
│           └── health/           # GET data health
├── lib/
│   ├── db.ts                     # Prisma client singleton
│   ├── pricing.ts                # Core pricing/matching logic
│   ├── importer.ts               # CSV import pipeline
│   └── utils.ts                  # shadcn utilities
├── components/ui/                # shadcn/ui components
└── __tests__/
    └── pricing.test.ts           # Unit tests for pricing logic
prisma/
    └── schema.prisma             # Database schema
scripts/
    ├── seed.ts                   # Database seed script
    └── import-csv.ts             # CLI CSV import
sample_data/
    ├── kroger_products.csv
    └── walmart_products.csv
```

## Core Logic

### normalizeQuery
Lowercases, strips punctuation, standardizes units (oz, lb, ct, gal, l), collapses whitespace.

### Token overlap matching
Products are matched by computing token overlap between query and product names, ranking by Jaccard-like score.

### computeCheapestCart
For each list item:
1. If locked to a store, only consider that store
2. If a product is explicitly chosen, use it
3. Otherwise, find best matches across stores by token overlap
4. Among top-scoring matches, pick cheapest effective price (sale if applicable)
5. Multiply by quantity

Returns hybrid cart total, single-store totals, per-item decisions, and savings breakdown.

### Substitution rules (MVP)
- Size tolerance: within ±20% if same unit
- Brand preference: prefer same brand but allow others
- Category: prefer same category when available
