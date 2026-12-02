import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession, canEditFamily } from "@/lib/auth";
import {
  commitBulkImport,
  previewBulkImport,
  type BulkRowPreview,
} from "@/lib/bulk-person-import";
import { createPerson, type PersonInput } from "@/lib/person-service";
import { prisma } from "@/lib/prisma";
import { buildBulkTemplateXlsx, buildPersonsExportXlsx, xlsxBufferToCsvText } from "@/lib/xlsx-bulk";

export async function GET(req: Request) {
  const session = await getSession();
  if (!session || !canEditFamily(session.role)) {
    return NextResponse.json({ error: "غير مصرح" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const mode = searchParams.get("mode");

  if (mode === "export") {
    const people = await prisma.person.findMany({
      orderBy: { firstName: "asc" },
      select: {
        id: true,
        firstName: true,
        gender: true,
        fatherId: true,
        motherId: true,
        fatherNameText: true,
        phone: true,
        notes: true,
        isDeceased: true,
        deathDate: true,
        graveNumber: true,
      },
    });
    const xlsx = buildPersonsExportXlsx(people);
    return new NextResponse(new Uint8Array(xlsx), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": 'attachment; filename="binomair-family-export.xlsx"',
        "Cache-Control": "no-store",
      },
    });
  }

  const xlsx = buildBulkTemplateXlsx();
  return new NextResponse(new Uint8Array(xlsx), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="binomair-import-template.xlsx"',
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
    const lower = file.name.toLowerCase();
    if (lower.endsWith(".xlsx") || lower.endsWith(".xls")) {
      const buf = await file.arrayBuffer();
      try {
        csvText = xlsxBufferToCsvText(buf);
      } catch {
        return NextResponse.json({ error: "تعذر قراءة ملف Excel — استخدم النموذج الرسمي .xlsx" }, { status: 400 });
      }
    } else {
      return NextResponse.json(
        { error: "يُقبل ملف Excel (.xlsx) فقط" },
        { status: 400 },
      );
    }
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