import { NextRequest, NextResponse } from "next/server";
import { parse } from "csv-parse/sync";
import { importCsvRows, type CsvRow } from "@/lib/importer";

export async function POST(request: NextRequest) {
  // Check admin password
  const password = request.headers.get("x-admin-password");
  if (password !== process.env.ADMIN_PASSWORD) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const formData = await request.formData();
  const file = formData.get("file") as File | null;

  if (!file) {
    return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
  }

  const csvText = await file.text();

  let rows: CsvRow[];
  try {
    rows = parse(csvText, {
      columns: true,
      skip_empty_lines: true,
      trim: true,
    });
  } catch {
    return NextResponse.json({ error: "Invalid CSV format" }, { status: 400 });
  }

  const result = await importCsvRows(rows);

  return NextResponse.json(result);
}
