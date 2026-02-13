/**
 * Core pricing and matching logic for SmartMarket.
 *
 * All price values are in cents (integers) to avoid floating-point issues.
 */

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface StoreProductRecord {
  id: string;
  storeId: string;
  productId: string;
  title: string;
  priceCents: number;
  isOnSale: boolean;
  salePriceCents: number | null;
  availability: string;
  product: {
    id: string;
    canonicalName: string;
    brand: string | null;
    category: string | null;
    sizeValue: number | null;
    sizeUnit: string | null;
  };
}

export interface ListItemInput {
  id: string;
  queryText: string;
  quantity: number;
  lockedStoreId: string | null;
  chosenProductId: string | null;
  allowSubstitution: boolean;
}

export interface ItemDecision {
  listItemId: string;
  queryText: string;
  quantity: number;
  chosenStoreId: string;
  chosenStoreName: string;
  chosenProductId: string;
  chosenProductTitle: string;
  effectivePrice: number; // per-unit in cents
  totalPrice: number; // effectivePrice * quantity
  reason: string;
}

export interface CartResult {
  perStoreTotals: Record<string, { storeId: string; storeName: string; total: number }>;
  perItemDecisions: ItemDecision[];
  cheapestHybridTotal: number;
  cheapestSingleStoreTotal: number;
  cheapestSingleStoreId: string;
  cheapestSingleStoreName: string;
  savingsVsNextBest: number;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Compute effective price for a store product. */
export function effectivePrice(sp: {
  isOnSale: boolean;
  salePriceCents: number | null;
  priceCents: number;
}): number {
  if (sp.isOnSale && sp.salePriceCents != null && sp.salePriceCents > 0) {
    return sp.salePriceCents;
  }
  return sp.priceCents;
}

/** Normalize a search query for matching. */
export function normalizeQuery(text: string): string {
  let q = text.toLowerCase().trim();
  // Strip punctuation except periods (for decimals) and hyphens
  q = q.replace(/[^a-z0-9.\-\s]/g, "");
  // Standardize units
  q = q.replace(/\bozs?\b/g, "oz");
  q = q.replace(/\blbs?\b/g, "lb");
  q = q.replace(/\bcts?\b/g, "ct");
  q = q.replace(/\bounces?\b/g, "oz");
  q = q.replace(/\bpounds?\b/g, "lb");
  q = q.replace(/\bcounts?\b/g, "ct");
  q = q.replace(/\bgallons?\b/g, "gal");
  q = q.replace(/\bliters?\b/g, "l");
  q = q.replace(/\blitres?\b/g, "l");
  // Collapse whitespace
  q = q.replace(/\s+/g, " ").trim();
  return q;
}

/** Tokenize a string into words. */
export function tokenize(text: string): string[] {
  return normalizeQuery(text)
    .split(" ")
    .filter((t) => t.length > 0);
}

/** Compute token overlap score (Jaccard-like). Higher = better match. */
export function tokenOverlapScore(query: string, candidate: string): number {
  const qTokens = new Set(tokenize(query));
  const cTokens = new Set(tokenize(candidate));
  if (qTokens.size === 0 || cTokens.size === 0) return 0;

  let overlap = 0;
  for (const t of qTokens) {
    if (cTokens.has(t)) overlap++;
  }
  // Score = overlap / max(|query|, |candidate|) gives a reasonable ranking
  return overlap / Math.max(qTokens.size, cTokens.size);
}

/**
 * Check size compatibility for substitution.
 * Returns true if sizes are within ±20% tolerance.
 */
export function isSizeCompatible(
  querySize: number | null,
  queryUnit: string | null,
  candidateSize: number | null,
  candidateUnit: string | null
): boolean {
  // If either has no size info, allow the match
  if (querySize == null || candidateSize == null) return true;
  // Units must match (when both present)
  if (queryUnit && candidateUnit && normalizeQuery(queryUnit) !== normalizeQuery(candidateUnit)) {
    return false;
  }
  // 20% tolerance
  const lower = querySize * 0.8;
  const upper = querySize * 1.2;
  return candidateSize >= lower && candidateSize <= upper;
}

// ---------------------------------------------------------------------------
// Core cart computation
// ---------------------------------------------------------------------------

/**
 * Given resolved item decisions per store, compute the cheapest cart.
 *
 * @param items - The list items to compute for.
 * @param storeProducts - All StoreProduct records for the selected stores, grouped by productId.
 * @param storeMap - Map of storeId -> storeName.
 * @param selectedStoreIds - The stores the user selected.
 */
export function computeCheapestCart(
  items: ListItemInput[],
  storeProducts: StoreProductRecord[],
  storeMap: Record<string, string>,
  selectedStoreIds: string[]
): CartResult {
  // Build lookup: productId -> StoreProductRecord[]
  const byProduct = new Map<string, StoreProductRecord[]>();
  for (const sp of storeProducts) {
    if (!selectedStoreIds.includes(sp.storeId)) continue;
    if (sp.availability === "out_of_stock") continue;
    const list = byProduct.get(sp.productId) || [];
    list.push(sp);
    byProduct.set(sp.productId, list);
  }

  // Build lookup: storeId -> StoreProductRecord[]
  const byStore = new Map<string, StoreProductRecord[]>();
  for (const sp of storeProducts) {
    if (!selectedStoreIds.includes(sp.storeId)) continue;
    if (sp.availability === "out_of_stock") continue;
    const list = byStore.get(sp.storeId) || [];
    list.push(sp);
    byStore.set(sp.storeId, list);
  }

  const perItemDecisions: ItemDecision[] = [];

  for (const item of items) {
    // Find best option for this item
    const candidates: { sp: StoreProductRecord; score: number }[] = [];

    if (item.chosenProductId) {
      // User explicitly chose a product
      const sps = byProduct.get(item.chosenProductId) || [];
      for (const sp of sps) {
        if (item.lockedStoreId && sp.storeId !== item.lockedStoreId) continue;
        candidates.push({ sp, score: 1 });
      }
    } else {
      // Search across all store products
      for (const sp of storeProducts) {
        if (!selectedStoreIds.includes(sp.storeId)) continue;
        if (sp.availability === "out_of_stock") continue;
        if (item.lockedStoreId && sp.storeId !== item.lockedStoreId) continue;

        const score = tokenOverlapScore(
          item.queryText,
          sp.title + " " + sp.product.canonicalName
        );
        if (score > 0) {
          // Apply substitution rules
          if (!item.allowSubstitution) {
            // Exact match only — require high score
            if (score >= 0.5) {
              candidates.push({ sp, score });
            }
          } else {
            // Check size compatibility
            // We don't have query size/unit from ListItem, so allow all with a score boost for same category
            candidates.push({ sp, score });
          }
        }
      }
    }

    // Sort by score desc, then by effective price asc
    candidates.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return effectivePrice(a.sp) - effectivePrice(b.sp);
    });

    if (candidates.length > 0) {
      // For hybrid cart: pick cheapest among the best-scoring candidates
      // Get the best score tier (within 0.1 of top)
      const bestScore = candidates[0].score;
      const topTier = candidates.filter((c) => c.score >= bestScore - 0.1);

      // Pick cheapest in top tier
      topTier.sort((a, b) => effectivePrice(a.sp) - effectivePrice(b.sp));
      const winner = topTier[0].sp;
      const price = effectivePrice(winner);

      perItemDecisions.push({
        listItemId: item.id,
        queryText: item.queryText,
        quantity: item.quantity,
        chosenStoreId: winner.storeId,
        chosenStoreName: storeMap[winner.storeId] || "Unknown",
        chosenProductId: winner.productId,
        chosenProductTitle: winner.title,
        effectivePrice: price,
        totalPrice: price * item.quantity,
        reason: item.lockedStoreId
          ? "Locked to store"
          : item.chosenProductId
            ? "User selected product"
            : "Best price match",
      });
    }
  }

  // Compute per-store totals for hybrid cart
  const hybridPerStore: Record<string, { storeId: string; storeName: string; total: number }> = {};
  let hybridTotal = 0;

  for (const dec of perItemDecisions) {
    if (!hybridPerStore[dec.chosenStoreId]) {
      hybridPerStore[dec.chosenStoreId] = {
        storeId: dec.chosenStoreId,
        storeName: dec.chosenStoreName,
        total: 0,
      };
    }
    hybridPerStore[dec.chosenStoreId].total += dec.totalPrice;
    hybridTotal += dec.totalPrice;
  }

  // Compute cheapest single-store totals
  const singleStoreTotals: { storeId: string; total: number }[] = [];

  for (const storeId of selectedStoreIds) {
    let total = 0;
    let foundAll = true;

    for (const item of items) {
      // Find best matching product at this store
      const storeCandidates: { sp: StoreProductRecord; score: number }[] = [];

      if (item.chosenProductId) {
        const sps = (byProduct.get(item.chosenProductId) || []).filter(
          (sp) => sp.storeId === storeId
        );
        for (const sp of sps) {
          storeCandidates.push({ sp, score: 1 });
        }
      } else {
        const sps = byStore.get(storeId) || [];
        for (const sp of sps) {
          const score = tokenOverlapScore(
            item.queryText,
            sp.title + " " + sp.product.canonicalName
          );
          if (score > 0) {
            if (!item.allowSubstitution && score < 0.5) continue;
            storeCandidates.push({ sp, score });
          }
        }
      }

      if (storeCandidates.length > 0) {
        storeCandidates.sort((a, b) => {
          if (b.score !== a.score) return b.score - a.score;
          return effectivePrice(a.sp) - effectivePrice(b.sp);
        });
        const best = storeCandidates[0].sp;
        total += effectivePrice(best) * item.quantity;
      } else {
        foundAll = false;
        total += 999999; // Penalty for missing item
      }
    }

    singleStoreTotals.push({ storeId, total });
  }

  singleStoreTotals.sort((a, b) => a.total - b.total);

  const cheapestSingle = singleStoreTotals[0] || { storeId: "", total: 0 };
  const nextBestSingle = singleStoreTotals[1] || { storeId: "", total: cheapestSingle.total };

  return {
    perStoreTotals: hybridPerStore,
    perItemDecisions,
    cheapestHybridTotal: hybridTotal,
    cheapestSingleStoreTotal: cheapestSingle.total,
    cheapestSingleStoreId: cheapestSingle.storeId,
    cheapestSingleStoreName: storeMap[cheapestSingle.storeId] || "Unknown",
    savingsVsNextBest: nextBestSingle.total - cheapestSingle.total,
  };
}
