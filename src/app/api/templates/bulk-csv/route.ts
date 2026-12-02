import { NextResponse } from "next/server";
import { BULK_CSV_TEMPLATE } from "@/lib/bulk-person-import";

/**
 * نموذج رفع جماعي — UTF-8 مع BOM (افتراضي) أو UTF-16 لإكسل ويندوز.
 */
export async function GET(req: Request) {
  const format = new URL(req.url).searchParams.get("format");
  const asciiName = "binomair-bulk-template.csv";
  const disposition = `attachment; filename="${asciiName}"`;

  if (format === "excel") {
    const body = BULK_CSV_TEMPLATE.replace(/^\uFEFF/, "");
    const buf = Buffer.from(`\uFEFF${body}`, "utf16le");
    return new NextResponse(buf, {
      headers: {
        "Content-Type": "application/vnd.ms-excel; charset=utf-16le",
        "Content-Disposition": disposition,
        "Cache-Control": "public, max-age=3600",
      },
    });
  }

  return new NextResponse(BULK_CSV_TEMPLATE, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": disposition,
      "Cache-Control": "public, max-age=3600",
    },
  });
}