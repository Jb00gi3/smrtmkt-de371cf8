import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { normalizeQuery, tokenOverlapScore } from "@/lib/pricing";

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q") || "";
  const storeIds = request.nextUrl.searchParams.get("storeIds")?.split(",").filter(Boolean) || [];

  if (!q.trim()) {
    return NextResponse.json([]);
  }

  const normalized = normalizeQuery(q);

  // Search products by canonical name and store product titles
  const products = await prisma.product.findMany({
    where: {
      OR: [
        { canonicalName: { contains: normalized } },
        { storeProducts: { some: { title: { contains: q } } } },
        { aliases: { some: { queryText: { contains: normalized } } } },
      ],
    },
    include: {
      storeProducts: {
        where: storeIds.length > 0 ? { storeId: { in: storeIds } } : undefined,
        include: { store: true },
      },
    },
    take: 20,
  });

  // Score and rank results
  const scored = products.map((p) => {
    const titleScore = Math.max(
      tokenOverlapScore(q, p.canonicalName),
      ...p.storeProducts.map((sp) => tokenOverlapScore(q, sp.title))
    );
    return { ...p, score: titleScore };
  });

  scored.sort((a, b) => b.score - a.score);

  return NextResponse.json(scored.slice(0, 10));
}
