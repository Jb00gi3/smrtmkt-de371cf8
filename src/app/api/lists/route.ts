import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET() {
  const lists = await prisma.list.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      items: {
        include: {
          chosenProduct: true,
          lockedStore: true,
        },
      },
    },
  });
  return NextResponse.json(lists);
}

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { name } = body;

  const list = await prisma.list.create({
    data: { name: name || "My List" },
    include: { items: true },
  });

  return NextResponse.json(list);
}

export async function PUT(request: NextRequest) {
  const body = await request.json();
  const { listId, items } = body;

  if (!listId) {
    return NextResponse.json({ error: "listId required" }, { status: 400 });
  }

  // Delete existing items and recreate (simpler than diffing for MVP)
  await prisma.listItem.deleteMany({ where: { listId } });

  if (items && items.length > 0) {
    await prisma.listItem.createMany({
      data: items.map((item: {
        queryText: string;
        quantity?: number;
        lockedStoreId?: string | null;
        chosenProductId?: string | null;
        allowSubstitution?: boolean;
      }) => ({
        listId,
        queryText: item.queryText,
        quantity: item.quantity || 1,
        lockedStoreId: item.lockedStoreId || null,
        chosenProductId: item.chosenProductId || null,
        allowSubstitution: item.allowSubstitution !== false,
      })),
    });
  }

  const updated = await prisma.list.findUnique({
    where: { id: listId },
    include: {
      items: {
        include: {
          chosenProduct: true,
          lockedStore: true,
        },
      },
    },
  });

  return NextResponse.json(updated);
}
