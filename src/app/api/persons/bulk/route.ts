import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession, canEditFamily } from "@/lib/auth";
import {
  BULK_CSV_TEMPLATE,
  commitBulkImport,
  previewBulkImport,
  type BulkRowPreview,
} from "@/lib/bulk-person-import";
import { createPerson, type PersonInput } from "@/lib/person-service";

export async function GET() {
  const session = await getSession();
  if (!session || !canEditFamily(session.role)) {
    return NextResponse.json({ error: "غير مصرح" }, { status: 401 });
  }

  return new NextResponse(BULK_CSV_TEMPLATE, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition":
        'attachment; filename="binomair-bulk-template.csv"; filename*=UTF-8\'\'%D9%86%D9%85%D9%88%D8%B0%D8%AC-%D8%B1%D9%81%D8%B9-%D8%A7%D9%84%D8%A3%D9%81%D8%B1%D8%A7%D8%AF.csv',
      "Cache-Control": "no-store",
    },
  });
}

const commitSchema = z.object({
  action: z.literal("commit"),
  csvText: z.string().min(1),
  confirmLines: z.array(z.number()).default([]),
});

const previewSchema = z.object({
  action: z.literal("preview"),
  csvText: z.string().min(1),
});

export async function POST(req: Request) {
  const session = await getSession();
  if (!session || !canEditFamily(session.role)) {
    return NextResponse.json({ error: "غير مصرح" }, { status: 401 });
  }

  const contentType = req.headers.get("content-type") ?? "";
  let csvText = "";
  let action: "preview" | "commit" = "preview";
  let confirmLines: number[] = [];

  if (contentType.includes("multipart/form-data")) {
    const form = await req.formData();
    const file = form.get("file");
    action = form.get("action") === "commit" ? "commit" : "preview";
    const confirmRaw = form.get("confirmLines");
    if (typeof confirmRaw === "string" && confirmRaw) {
      try {
        confirmLines = JSON.parse(confirmRaw) as number[];
      } catch {
        return NextResponse.json({ error: "confirmLines غير صالح" }, { status: 400 });
      }
    }
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "لم يُرفع ملف" }, { status: 400 });
    }
    csvText = await file.text();
  } else {
    const body = await req.json();
    if (body.action === "commit") {
      const parsed = commitSchema.parse(body);
      csvText = parsed.csvText;
      confirmLines = parsed.confirmLines;
      action = "commit";
    } else {
      const parsed = previewSchema.parse(body);
      csvText = parsed.csvText;
    }
  }

  const preview = await previewBulkImport(csvText, session);
  if (preview.error) {
    return NextResponse.json({ error: preview.error }, { status: 400 });
  }

  if (action === "preview") {
    return NextResponse.json({
      previews: preview.previews,
      total: preview.total,
    });
  }

  const result = await commitBulkImport(preview.previews, session, {
    confirmLines: new Set(confirmLines),
    createPerson: (p: PersonInput) => createPerson(p),
  });

  return NextResponse.json({
    ...result,
    previews: preview.previews as BulkRowPreview[],
  });
}