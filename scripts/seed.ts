/**
 * Seed script: populates the database with 3 stores and ~30 sample products.
 * Run with: npx tsx scripts/seed.ts
 */
import "dotenv/config";
import { PrismaClient } from "../src/generated/prisma";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import path from "path";

const dbUrl = process.env.DATABASE_URL || "file:./dev.db";
const dbFile = dbUrl.replace("file:", "").replace("./", "");
const resolvedPath = path.resolve(process.cwd(), dbFile);
const adapter = new PrismaBetterSqlite3({ url: `file:${resolvedPath}` });
const prisma = new PrismaClient({ adapter });

interface SeedProduct {
  canonicalName: string;
  brand: string | null;
  category: string;
  sizeValue: number | null;
  sizeUnit: string | null;
  upc: string;
  stores: {
    storeName: string;
    title: string;
    sku: string;
    priceCents: number;
    isOnSale: boolean;
    salePriceCents: number | null;
  }[];
}

const PRODUCTS: SeedProduct[] = [
  {
    canonicalName: "whole milk 1 gallon",
    brand: null, category: "Dairy", sizeValue: 128, sizeUnit: "oz", upc: "SEED-001",
    stores: [
      { storeName: "Kroger", title: "Kroger Whole Milk 1 Gallon", sku: "KS001", priceCents: 399, isOnSale: false, salePriceCents: null },
      { storeName: "Walmart", title: "Great Value Whole Milk 1 Gallon", sku: "WS001", priceCents: 348, isOnSale: false, salePriceCents: null },
      { storeName: "Target", title: "Good & Gather Whole Milk 1 Gallon", sku: "TS001", priceCents: 379, isOnSale: false, salePriceCents: null },
    ],
  },
  {
    canonicalName: "2% reduced fat milk 1 gallon",
    brand: null, category: "Dairy", sizeValue: 128, sizeUnit: "oz", upc: "SEED-002",
    stores: [
      { storeName: "Kroger", title: "Kroger 2% Milk 1 Gallon", sku: "KS002", priceCents: 389, isOnSale: false, salePriceCents: null },
      { storeName: "Walmart", title: "Great Value 2% Milk 1 Gallon", sku: "WS002", priceCents: 336, isOnSale: false, salePriceCents: null },
      { storeName: "Target", title: "Good & Gather 2% Milk 1 Gallon", sku: "TS002", priceCents: 369, isOnSale: true, salePriceCents: 329 },
    ],
  },
  {
    canonicalName: "large white eggs 12 ct",
    brand: null, category: "Eggs", sizeValue: 12, sizeUnit: "ct", upc: "SEED-003",
    stores: [
      { storeName: "Kroger", title: "Large White Eggs 12ct", sku: "KS003", priceCents: 299, isOnSale: true, salePriceCents: 249 },
      { storeName: "Walmart", title: "Great Value Large Eggs 12ct", sku: "WS003", priceCents: 278, isOnSale: false, salePriceCents: null },
      { storeName: "Target", title: "Good & Gather Cage-Free Eggs 12ct", sku: "TS003", priceCents: 349, isOnSale: false, salePriceCents: null },
    ],
  },
  {
    canonicalName: "white bread 20 oz",
    brand: null, category: "Bread", sizeValue: 20, sizeUnit: "oz", upc: "SEED-004",
    stores: [
      { storeName: "Kroger", title: "Kroger White Bread 20oz", sku: "KS004", priceCents: 249, isOnSale: false, salePriceCents: null },
      { storeName: "Walmart", title: "Great Value White Bread 20oz", sku: "WS004", priceCents: 168, isOnSale: false, salePriceCents: null },
      { storeName: "Target", title: "Market Pantry White Bread 20oz", sku: "TS004", priceCents: 229, isOnSale: false, salePriceCents: null },
    ],
  },
  {
    canonicalName: "wheat bread 20 oz",
    brand: null, category: "Bread", sizeValue: 20, sizeUnit: "oz", upc: "SEED-005",
    stores: [
      { storeName: "Kroger", title: "Kroger Wheat Bread 20oz", sku: "KS005", priceCents: 279, isOnSale: false, salePriceCents: null },
      { storeName: "Walmart", title: "Great Value Wheat Bread 20oz", sku: "WS005", priceCents: 188, isOnSale: false, salePriceCents: null },
      { storeName: "Target", title: "Market Pantry Wheat Bread 20oz", sku: "TS005", priceCents: 259, isOnSale: false, salePriceCents: null },
    ],
  },
  {
    canonicalName: "boneless skinless chicken breast",
    brand: null, category: "Meat", sizeValue: null, sizeUnit: "lb", upc: "SEED-006",
    stores: [
      { storeName: "Kroger", title: "Boneless Skinless Chicken Breast per lb", sku: "KS006", priceCents: 499, isOnSale: true, salePriceCents: 399 },
      { storeName: "Walmart", title: "Boneless Skinless Chicken Breast per lb", sku: "WS006", priceCents: 448, isOnSale: false, salePriceCents: null },
      { storeName: "Target", title: "Good & Gather Chicken Breast per lb", sku: "TS006", priceCents: 529, isOnSale: false, salePriceCents: null },
    ],
  },
  {
    canonicalName: "ground beef 80/20 1 lb",
    brand: null, category: "Meat", sizeValue: 16, sizeUnit: "oz", upc: "SEED-007",
    stores: [
      { storeName: "Kroger", title: "80/20 Ground Beef 1lb", sku: "KS007", priceCents: 599, isOnSale: false, salePriceCents: null },
      { storeName: "Walmart", title: "80/20 Ground Beef 1lb", sku: "WS007", priceCents: 547, isOnSale: false, salePriceCents: null },
      { storeName: "Target", title: "Good & Gather 80/20 Ground Beef 1lb", sku: "TS007", priceCents: 579, isOnSale: true, salePriceCents: 499 },
    ],
  },
  {
    canonicalName: "bananas per lb",
    brand: null, category: "Produce", sizeValue: null, sizeUnit: "lb", upc: "SEED-008",
    stores: [
      { storeName: "Kroger", title: "Bananas per lb", sku: "KS008", priceCents: 59, isOnSale: false, salePriceCents: null },
      { storeName: "Walmart", title: "Bananas per lb", sku: "WS008", priceCents: 55, isOnSale: false, salePriceCents: null },
      { storeName: "Target", title: "Bananas per lb", sku: "TS008", priceCents: 65, isOnSale: false, salePriceCents: null },
    ],
  },
  {
    canonicalName: "organic fuji apples per lb",
    brand: null, category: "Produce", sizeValue: null, sizeUnit: "lb", upc: "SEED-009",
    stores: [
      { storeName: "Kroger", title: "Organic Fuji Apples per lb", sku: "KS009", priceCents: 249, isOnSale: false, salePriceCents: null },
      { storeName: "Walmart", title: "Organic Fuji Apples per lb", sku: "WS009", priceCents: 234, isOnSale: false, salePriceCents: null },
      { storeName: "Target", title: "Organic Fuji Apples per lb", sku: "TS009", priceCents: 259, isOnSale: false, salePriceCents: null },
    ],
  },
  {
    canonicalName: "russet potatoes 5 lb bag",
    brand: null, category: "Produce", sizeValue: 5, sizeUnit: "lb", upc: "SEED-010",
    stores: [
      { storeName: "Kroger", title: "Russet Potatoes 5lb Bag", sku: "KS010", priceCents: 399, isOnSale: false, salePriceCents: null },
      { storeName: "Walmart", title: "Russet Potatoes 5lb Bag", sku: "WS010", priceCents: 347, isOnSale: false, salePriceCents: null },
      { storeName: "Target", title: "Russet Potatoes 5lb Bag", sku: "TS010", priceCents: 399, isOnSale: true, salePriceCents: 349 },
    ],
  },
  {
    canonicalName: "american cheese singles 16 ct",
    brand: "Kraft", category: "Dairy", sizeValue: 16, sizeUnit: "ct", upc: "SEED-011",
    stores: [
      { storeName: "Kroger", title: "Kraft American Cheese Singles 16ct", sku: "KS011", priceCents: 429, isOnSale: false, salePriceCents: null },
      { storeName: "Walmart", title: "Kraft American Cheese Singles 16ct", sku: "WS011", priceCents: 398, isOnSale: false, salePriceCents: null },
      { storeName: "Target", title: "Kraft American Cheese Singles 16ct", sku: "TS011", priceCents: 419, isOnSale: false, salePriceCents: null },
    ],
  },
  {
    canonicalName: "shredded mozzarella cheese 8 oz",
    brand: null, category: "Dairy", sizeValue: 8, sizeUnit: "oz", upc: "SEED-012",
    stores: [
      { storeName: "Kroger", title: "Kroger Shredded Mozzarella 8oz", sku: "KS012", priceCents: 299, isOnSale: false, salePriceCents: null },
      { storeName: "Walmart", title: "Great Value Shredded Mozzarella 8oz", sku: "WS012", priceCents: 248, isOnSale: false, salePriceCents: null },
      { storeName: "Target", title: "Good & Gather Shredded Mozzarella 8oz", sku: "TS012", priceCents: 279, isOnSale: false, salePriceCents: null },
    ],
  },
  {
    canonicalName: "cheerios cereal 12 oz",
    brand: "General Mills", category: "Cereal", sizeValue: 12, sizeUnit: "oz", upc: "SEED-013",
    stores: [
      { storeName: "Kroger", title: "Cheerios Cereal 12oz", sku: "KS013", priceCents: 449, isOnSale: true, salePriceCents: 399 },
      { storeName: "Walmart", title: "Cheerios Cereal 12oz", sku: "WS013", priceCents: 428, isOnSale: false, salePriceCents: null },
      { storeName: "Target", title: "Cheerios Cereal 12oz", sku: "TS013", priceCents: 449, isOnSale: false, salePriceCents: null },
    ],
  },
  {
    canonicalName: "classic roast coffee 30 oz",
    brand: "Folgers", category: "Coffee", sizeValue: 30, sizeUnit: "oz", upc: "SEED-014",
    stores: [
      { storeName: "Kroger", title: "Folgers Classic Roast Coffee 30oz", sku: "KS014", priceCents: 999, isOnSale: false, salePriceCents: null },
      { storeName: "Walmart", title: "Folgers Classic Roast Coffee 30oz", sku: "WS014", priceCents: 898, isOnSale: false, salePriceCents: null },
      { storeName: "Target", title: "Folgers Classic Roast Coffee 30oz", sku: "TS014", priceCents: 949, isOnSale: true, salePriceCents: 849 },
    ],
  },
  {
    canonicalName: "unsalted butter 16 oz",
    brand: null, category: "Dairy", sizeValue: 16, sizeUnit: "oz", upc: "SEED-015",
    stores: [
      { storeName: "Kroger", title: "Kroger Unsalted Butter 16oz", sku: "KS015", priceCents: 449, isOnSale: false, salePriceCents: null },
      { storeName: "Walmart", title: "Great Value Unsalted Butter 16oz", sku: "WS015", priceCents: 398, isOnSale: false, salePriceCents: null },
      { storeName: "Target", title: "Good & Gather Unsalted Butter 16oz", sku: "TS015", priceCents: 429, isOnSale: false, salePriceCents: null },
    ],
  },
];

async function main() {
  console.log("Seeding database...");

  // Clear existing data
  await prisma.listItem.deleteMany();
  await prisma.list.deleteMany();
  await prisma.alias.deleteMany();
  await prisma.storeProduct.deleteMany();
  await prisma.product.deleteMany();
  await prisma.store.deleteMany();

  // Create stores
  const storeMap = new Map<string, string>();
  for (const name of ["Kroger", "Walmart", "Target"]) {
    const store = await prisma.store.create({
      data: { name, zip: "43215" },
    });
    storeMap.set(name, store.id);
    console.log(`  Created store: ${name} (${store.id})`);
  }

  // Create products and store products
  for (const p of PRODUCTS) {
    const product = await prisma.product.create({
      data: {
        canonicalName: p.canonicalName,
        brand: p.brand,
        category: p.category,
        sizeValue: p.sizeValue,
        sizeUnit: p.sizeUnit,
        upc: p.upc,
      },
    });

    // Create alias
    await prisma.alias.create({
      data: { queryText: p.canonicalName, productId: product.id },
    });

    for (const sp of p.stores) {
      const storeId = storeMap.get(sp.storeName)!;
      await prisma.storeProduct.create({
        data: {
          storeId,
          productId: product.id,
          storeSku: sp.sku,
          title: sp.title,
          priceCents: sp.priceCents,
          isOnSale: sp.isOnSale,
          salePriceCents: sp.salePriceCents,
          availability: "in_stock",
        },
      });
    }

    console.log(`  Created product: ${p.canonicalName} (${product.id})`);
  }

  // Create a sample list
  const list = await prisma.list.create({
    data: { name: "Sample Grocery List" },
  });
  console.log(`  Created list: ${list.name} (${list.id})`);

  console.log("\nSeed complete!");
  console.log(`  Stores: ${storeMap.size}`);
  console.log(`  Products: ${PRODUCTS.length}`);
  console.log(`  StoreProducts: ${PRODUCTS.length * 3}`);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
