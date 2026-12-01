import { NextResponse } from "next/server";
import { getSession, canEditFamily } from "@/lib/auth";
import { saveUpload } from "@/lib/uploads";

export async function POST(req: Request) {
  const session = await getSession();
  if (!session || !canEditFamily(session.role)) {
    return NextResponse.json({ error: "غير مصرح" }, { status: 401 });
  }

  const form = await req.formData();
  const file = form.get("file");
  if (!file || !(file instanceof File)) {
    return NextResponse.json({ error: "لم يُرفع ملف" }, { status: 400 });
  }

  try {
    const url = await saveUpload(file);
    return NextResponse.json({ url });
  } catch (e) {
    const message = e instanceof Error ? e.message : "فشل الرفع";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}