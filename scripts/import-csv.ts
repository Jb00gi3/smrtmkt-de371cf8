/**
 * CLI script to import a CSV file into SmartMarket database.
 * Usage: npx tsx scripts/import-csv.ts <path-to-csv>
 */
import "dotenv/config";
import { readFileSync } from "fs";
import { parse } from "csv-parse/sync";
import { importCsvRows, type CsvRow } from "../src/lib/importer";

async function main() {
  const filePath = process.argv[2];
  if (!filePath) {
    console.error("Usage: npx tsx scripts/import-csv.ts <path-to-csv>");
    process.exit(1);
  }

  console.log(`Reading CSV from: ${filePath}`);
  const csvContent = readFileSync(filePath, "utf-8");

  const rows: CsvRow[] = parse(csvContent, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
  });

  console.log(`Parsed ${rows.length} rows`);

  const result = await importCsvRows(rows);

  console.log("\n--- Import Summary ---");
  console.log(`Store: ${result.storeName} (${result.storeId})`);
  console.log(`Total rows: ${result.totalRows}`);
  console.log(`Imported: ${result.imported}`);
  console.log(`Errors: ${result.errors.length}`);
  if (result.errors.length > 0) {
    console.log("\nErrors:");
    for (const err of result.errors) {
      console.log(`  ${err}`);
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
