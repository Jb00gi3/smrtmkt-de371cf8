import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { computeCheapestCart, type ListItemInput, type StoreProductRecord } from "@/lib/pricing";

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { listId, storeIds } = body as { listId: string; storeIds: string[] };

  if (!listId || !storeIds || storeIds.length === 0) {
    return NextResponse.json(
      { error: "listId and storeIds are required" },
      { status: 400 }
    );
  }

  // Fetch list items
  const list = await prisma.list.findUnique({
    where: { id: listId },
    include: { items: true },
  });

  if (!list || list.items.length === 0) {
    return NextResponse.json(
      { error: "List not found or empty" },
      { status: 404 }
    );
  }

  // Fetch all store products for selected stores
  const storeProducts = await prisma.storeProduct.findMany({
    where: { storeId: { in: storeIds } },
    include: {
      product: {
        select: {
          id: true,
          canonicalName: true,
          brand: true,
          category: true,
          sizeValue: true,
          sizeUnit: true,
        },
      },
    },
  });

  // Build store map
  const stores = await prisma.store.findMany({
    where: { id: { in: storeIds } },
  });
  const storeMap: Record<string, string> = {};
  for (const s of stores) {
    storeMap[s.id] = s.name;
  }

  // Convert to input types
  const items: ListItemInput[] = list.items.map((item) => ({
    id: item.id,
    queryText: item.queryText,
    quantity: item.quantity,
    lockedStoreId: item.lockedStoreId,
    chosenProductId: item.chosenProductId,
    allowSubstitution: item.allowSubstitution,
  }));

  const typedStoreProducts: StoreProductRecord[] = storeProducts.map((sp) => ({
    id: sp.id,
    storeId: sp.storeId,
    productId: sp.productId,
    title: sp.title,
    priceCents: sp.priceCents,
    isOnSale: sp.isOnSale,
    salePriceCents: sp.salePriceCents,
    availability: sp.availability,
    product: sp.product,
  }));

  const result = computeCheapestCart(items, typedStoreProducts, storeMap, storeIds);

  return NextResponse.json(result);
}
