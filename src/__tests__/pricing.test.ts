import { describe, it, expect } from "vitest";
import {
  normalizeQuery,
  tokenize,
  tokenOverlapScore,
  effectivePrice,
  isSizeCompatible,
  computeCheapestCart,
  type StoreProductRecord,
  type ListItemInput,
} from "../lib/pricing";

describe("normalizeQuery", () => {
  it("lowercases and trims", () => {
    expect(normalizeQuery("  Whole Milk  ")).toBe("whole milk");
  });

  it("strips punctuation", () => {
    expect(normalizeQuery("Trader Joe's")).toBe("trader joes");
  });

  it("standardizes oz/ounce", () => {
    expect(normalizeQuery("16 ounces")).toBe("16 oz");
    expect(normalizeQuery("8 ozs")).toBe("8 oz");
  });

  it("standardizes lb/pound", () => {
    expect(normalizeQuery("2 pounds")).toBe("2 lb");
    expect(normalizeQuery("5 lbs")).toBe("5 lb");
  });

  it("standardizes ct/count", () => {
    expect(normalizeQuery("12 count")).toBe("12 ct");
    expect(normalizeQuery("24 cts")).toBe("24 ct");
  });

  it("collapses whitespace", () => {
    expect(normalizeQuery("organic   whole   milk")).toBe("organic whole milk");
  });
});

describe("tokenize", () => {
  it("splits into tokens", () => {
    expect(tokenize("organic whole milk 64 oz")).toEqual([
      "organic",
      "whole",
      "milk",
      "64",
      "oz",
    ]);
  });
});

describe("tokenOverlapScore", () => {
  it("returns 1 for identical strings", () => {
    expect(tokenOverlapScore("whole milk", "whole milk")).toBe(1);
  });

  it("returns 0 for no overlap", () => {
    expect(tokenOverlapScore("whole milk", "chicken breast")).toBe(0);
  });

  it("returns partial score for partial overlap", () => {
    const score = tokenOverlapScore("whole milk", "whole milk 64 oz");
    expect(score).toBeGreaterThan(0);
    expect(score).toBeLessThan(1);
  });
});

describe("effectivePrice", () => {
  it("uses sale price when on sale", () => {
    expect(
      effectivePrice({ isOnSale: true, salePriceCents: 299, priceCents: 399 })
    ).toBe(299);
  });

  it("uses regular price when not on sale", () => {
    expect(
      effectivePrice({ isOnSale: false, salePriceCents: 299, priceCents: 399 })
    ).toBe(399);
  });

  it("uses regular price when sale price is null", () => {
    expect(
      effectivePrice({ isOnSale: true, salePriceCents: null, priceCents: 399 })
    ).toBe(399);
  });
});

describe("isSizeCompatible", () => {
  it("returns true when both sizes are null", () => {
    expect(isSizeCompatible(null, null, null, null)).toBe(true);
  });

  it("returns true within 20% tolerance", () => {
    expect(isSizeCompatible(16, "oz", 15, "oz")).toBe(true);
    expect(isSizeCompatible(16, "oz", 19, "oz")).toBe(true);
  });

  it("returns false outside 20% tolerance", () => {
    expect(isSizeCompatible(16, "oz", 10, "oz")).toBe(false);
    expect(isSizeCompatible(16, "oz", 25, "oz")).toBe(false);
  });

  it("returns false when units differ", () => {
    expect(isSizeCompatible(16, "oz", 16, "lb")).toBe(false);
  });
});

describe("computeCheapestCart", () => {
  const makeStoreProduct = (
    id: string,
    storeId: string,
    productId: string,
    title: string,
    priceCents: number,
    canonicalName: string,
    opts?: Partial<StoreProductRecord>
  ): StoreProductRecord => ({
    id,
    storeId,
    productId,
    title,
    priceCents,
    isOnSale: false,
    salePriceCents: null,
    availability: "in_stock",
    product: {
      id: productId,
      canonicalName,
      brand: null,
      category: null,
      sizeValue: null,
      sizeUnit: null,
    },
    ...opts,
  });

  const storeMap = {
    store1: "Kroger",
    store2: "Walmart",
    store3: "Target",
  };

  it("picks the cheapest store per item", () => {
    const storeProducts: StoreProductRecord[] = [
      makeStoreProduct("sp1", "store1", "prod1", "Whole Milk 1 Gallon", 399, "whole milk 1 gallon"),
      makeStoreProduct("sp2", "store2", "prod1", "Whole Milk 1 Gallon", 349, "whole milk 1 gallon"),
      makeStoreProduct("sp3", "store1", "prod2", "White Bread", 249, "white bread"),
      makeStoreProduct("sp4", "store2", "prod2", "White Bread", 299, "white bread"),
    ];

    const items: ListItemInput[] = [
      {
        id: "item1",
        queryText: "whole milk",
        quantity: 1,
        lockedStoreId: null,
        chosenProductId: null,
        allowSubstitution: true,
      },
      {
        id: "item2",
        queryText: "white bread",
        quantity: 1,
        lockedStoreId: null,
        chosenProductId: null,
        allowSubstitution: true,
      },
    ];

    const result = computeCheapestCart(
      items,
      storeProducts,
      storeMap,
      ["store1", "store2"]
    );

    expect(result.cheapestHybridTotal).toBe(349 + 249); // milk from Walmart, bread from Kroger
    expect(result.perItemDecisions).toHaveLength(2);

    const milkDecision = result.perItemDecisions.find((d) => d.queryText === "whole milk");
    expect(milkDecision?.chosenStoreId).toBe("store2"); // Walmart cheaper

    const breadDecision = result.perItemDecisions.find((d) => d.queryText === "white bread");
    expect(breadDecision?.chosenStoreId).toBe("store1"); // Kroger cheaper
  });

  it("respects lockedStoreId", () => {
    const storeProducts: StoreProductRecord[] = [
      makeStoreProduct("sp1", "store1", "prod1", "Whole Milk 1 Gallon", 399, "whole milk 1 gallon"),
      makeStoreProduct("sp2", "store2", "prod1", "Whole Milk 1 Gallon", 349, "whole milk 1 gallon"),
    ];

    const items: ListItemInput[] = [
      {
        id: "item1",
        queryText: "whole milk",
        quantity: 1,
        lockedStoreId: "store1", // Locked to Kroger even though Walmart is cheaper
        chosenProductId: null,
        allowSubstitution: true,
      },
    ];

    const result = computeCheapestCart(
      items,
      storeProducts,
      storeMap,
      ["store1", "store2"]
    );

    expect(result.perItemDecisions[0].chosenStoreId).toBe("store1");
    expect(result.perItemDecisions[0].effectivePrice).toBe(399);
    expect(result.perItemDecisions[0].reason).toBe("Locked to store");
  });

  it("uses sale price when on sale", () => {
    const storeProducts: StoreProductRecord[] = [
      makeStoreProduct("sp1", "store1", "prod1", "Whole Milk 1 Gallon", 399, "whole milk 1 gallon", {
        isOnSale: true,
        salePriceCents: 299,
      }),
      makeStoreProduct("sp2", "store2", "prod1", "Whole Milk 1 Gallon", 349, "whole milk 1 gallon"),
    ];

    const items: ListItemInput[] = [
      {
        id: "item1",
        queryText: "whole milk gallon",
        quantity: 1,
        lockedStoreId: null,
        chosenProductId: null,
        allowSubstitution: true,
      },
    ];

    const result = computeCheapestCart(
      items,
      storeProducts,
      storeMap,
      ["store1", "store2"]
    );

    // Kroger sale price (299) < Walmart regular (349)
    expect(result.perItemDecisions[0].chosenStoreId).toBe("store1");
    expect(result.perItemDecisions[0].effectivePrice).toBe(299);
  });

  it("multiplies by quantity", () => {
    const storeProducts: StoreProductRecord[] = [
      makeStoreProduct("sp1", "store1", "prod1", "Eggs 12ct", 299, "eggs 12 ct"),
    ];

    const items: ListItemInput[] = [
      {
        id: "item1",
        queryText: "eggs 12 ct",
        quantity: 3,
        lockedStoreId: null,
        chosenProductId: null,
        allowSubstitution: true,
      },
    ];

    const result = computeCheapestCart(
      items,
      storeProducts,
      storeMap,
      ["store1"]
    );

    expect(result.perItemDecisions[0].totalPrice).toBe(299 * 3);
    expect(result.cheapestHybridTotal).toBe(299 * 3);
  });

  it("computes single-store totals", () => {
    const storeProducts: StoreProductRecord[] = [
      makeStoreProduct("sp1", "store1", "prod1", "Whole Milk", 399, "whole milk"),
      makeStoreProduct("sp2", "store2", "prod1", "Whole Milk", 349, "whole milk"),
      makeStoreProduct("sp3", "store1", "prod2", "Eggs", 299, "eggs"),
      makeStoreProduct("sp4", "store2", "prod2", "Eggs", 399, "eggs"),
    ];

    const items: ListItemInput[] = [
      { id: "i1", queryText: "whole milk", quantity: 1, lockedStoreId: null, chosenProductId: null, allowSubstitution: true },
      { id: "i2", queryText: "eggs", quantity: 1, lockedStoreId: null, chosenProductId: null, allowSubstitution: true },
    ];

    const result = computeCheapestCart(items, storeProducts, storeMap, ["store1", "store2"]);

    // Kroger total: 399 + 299 = 698
    // Walmart total: 349 + 399 = 748
    expect(result.cheapestSingleStoreId).toBe("store1");
    expect(result.cheapestSingleStoreTotal).toBe(698);
    expect(result.savingsVsNextBest).toBe(748 - 698);
  });
});
