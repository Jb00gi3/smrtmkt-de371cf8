import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET(request: NextRequest) {
  const password = request.nextUrl.searchParams.get("password");
  if (password !== process.env.ADMIN_PASSWORD) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [storeCount, productCount, storeProductCount, aliasCount, listCount] =
    await Promise.all([
      prisma.store.count(),
      prisma.product.count(),
      prisma.storeProduct.count(),
      prisma.alias.count(),
      prisma.list.count(),
    ]);

  const stores = await prisma.store.findMany({
    include: {
      _count: { select: { storeProducts: true } },
      storeProducts: {
        orderBy: { lastSeenAt: "desc" },
        take: 1,
        select: { lastSeenAt: true },
      },
    },
  });

  const storeHealth = stores.map((s) => ({
    id: s.id,
    name: s.name,
    productCount: s._count.storeProducts,
    lastImport: s.storeProducts[0]?.lastSeenAt || null,
  }));

  return NextResponse.json({
    totals: {
      stores: storeCount,
      products: productCount,
      storeProducts: storeProductCount,
      aliases: aliasCount,
      lists: listCount,
    },
    stores: storeHealth,
  });
}
