/**
 * CSV import pipeline for SmartMarket.
 * Handles store pricing feed CSV uploads.
 */

import { prisma } from "./db";
import { normalizeQuery } from "./pricing";

export interface CsvRow {
  store_name: string;
  store_sku?: string;
  title: string;
  upc?: string;
  brand?: string;
  category?: string;
  size_value?: string;
  size_unit?: string;
  price: string;
  sale_price?: string;
  is_on_sale?: string;
  availability?: string;
}

export interface ImportResult {
  totalRows: number;
  imported: number;
  errors: string[];
  storeName: string;
  storeId: string;
}

/** Safely convert dollars string to cents integer. */
export function dollarsToCents(val: string | undefined | null): number | null {
  if (!val || val.trim() === "") return null;
  const cleaned = val.replace(/[$,]/g, "").trim();
  const num = parseFloat(cleaned);
  if (isNaN(num)) return null;
  return Math.round(num * 100);
}

/** Build a canonical name from title/brand. */
function buildCanonicalName(title: string, brand?: string): string {
  let name = normalizeQuery(title);
  // Remove brand from canonical name if it starts with it (avoid duplication)
  if (brand) {
    const normalBrand = normalizeQuery(brand);
    if (name.startsWith(normalBrand)) {
      name = name.slice(normalBrand.length).trim();
    }
  }
  return name || normalizeQuery(title);
}

/** Generate a product fingerprint for deduplication when UPC is absent. */
function productFingerprint(brand: string | null, canonicalName: string, sizeValue: number | null, sizeUnit: string | null): string {
  return [brand || "", canonicalName, sizeValue ?? "", sizeUnit || ""].join("|").toLowerCase();
}

export async function importCsvRows(rows: CsvRow[]): Promise<ImportResult> {
  const result: ImportResult = {
    totalRows: rows.length,
    imported: 0,
    errors: [],
    storeName: "",
    storeId: "",
  };

  if (rows.length === 0) {
    result.errors.push("No rows to import");
    return result;
  }

  // Group by store_name (usually one per CSV, but support multiple)
  const storeName = rows[0].store_name;
  result.storeName = storeName;

  // Upsert store
  const store = await prisma.store.upsert({
    where: { name: storeName },
    update: {},
    create: { name: storeName },
  });
  result.storeId = store.id;

  // Cache for product fingerprints -> product ID to avoid repeated lookups
  const fpCache = new Map<string, string>();

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    try {
      const priceCents = dollarsToCents(row.price);
      if (priceCents == null || priceCents <= 0) {
        result.errors.push(`Row ${i + 1}: Invalid price "${row.price}"`);
        continue;
      }

      const salePriceCents = dollarsToCents(row.sale_price);
      const isOnSale = row.is_on_sale?.toLowerCase() === "true" || row.is_on_sale === "1";
      const sizeValue = row.size_value ? parseFloat(row.size_value) : null;
      const sizeUnit = row.size_unit?.trim() || null;
      const brand = row.brand?.trim() || null;
      const category = row.category?.trim() || null;
      const upc = row.upc?.trim() || null;
      const storeSku = row.store_sku?.trim() || null;
      const title = row.title?.trim();
      const availability = row.availability?.trim() || "in_stock";

      if (!title) {
        result.errors.push(`Row ${i + 1}: Missing title`);
        continue;
      }

      const canonicalName = buildCanonicalName(title, brand || undefined);

      // Find or create Product
      let productId: string;

      if (upc) {
        // Upsert by UPC
        const product = await prisma.product.upsert({
          where: { upc },
          update: {
            canonicalName,
            brand,
            category,
            sizeValue: isNaN(sizeValue as number) ? null : sizeValue,
            sizeUnit,
          },
          create: {
            upc,
            canonicalName,
            brand,
            category,
            sizeValue: isNaN(sizeValue as number) ? null : sizeValue,
            sizeUnit,
          },
        });
        productId = product.id;
      } else {
        // Deduplicate by fingerprint
        const fp = productFingerprint(brand, canonicalName, sizeValue, sizeUnit);
        if (fpCache.has(fp)) {
          productId = fpCache.get(fp)!;
        } else {
          // Try to find existing product
          const existing = await prisma.product.findFirst({
            where: {
              canonicalName,
              brand: brand || undefined,
              sizeValue: isNaN(sizeValue as number) ? undefined : sizeValue ?? undefined,
              sizeUnit: sizeUnit || undefined,
            },
          });
          if (existing) {
            productId = existing.id;
          } else {
            const product = await prisma.product.create({
              data: {
                canonicalName,
                brand,
                category,
                sizeValue: isNaN(sizeValue as number) ? null : sizeValue,
                sizeUnit,
              },
            });
            productId = product.id;
          }
          fpCache.set(fp, productId);
        }
      }

      // Upsert StoreProduct
      if (storeSku) {
        await prisma.storeProduct.upsert({
          where: {
            storeId_storeSku: { storeId: store.id, storeSku: storeSku },
          },
          update: {
            productId,
            title,
            priceCents,
            salePriceCents,
            isOnSale,
            availability,
            lastSeenAt: new Date(),
          },
          create: {
            storeId: store.id,
            productId,
            storeSku,
            title,
            priceCents,
            salePriceCents,
            isOnSale,
            availability,
          },
        });
      } else {
        await prisma.storeProduct.upsert({
          where: {
            storeId_productId: { storeId: store.id, productId },
          },
          update: {
            title,
            priceCents,
            salePriceCents,
            isOnSale,
            availability,
            lastSeenAt: new Date(),
          },
          create: {
            storeId: store.id,
            productId,
            title,
            priceCents,
            salePriceCents,
            isOnSale,
            availability,
          },
        });
      }

      // Create alias for search
      const existingAlias = await prisma.alias.findFirst({
        where: { queryText: normalizeQuery(title), productId },
      });
      if (!existingAlias) {
        await prisma.alias.create({
          data: { queryText: normalizeQuery(title), productId },
        });
      }

      result.imported++;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      result.errors.push(`Row ${i + 1}: ${msg}`);
    }
  }

  return result;
}
