import { NextResponse } from "next/server";
import { readUpload, contentTypeFor } from "@/lib/uploads";

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ filename: string }> },
) {
  const { filename } = await ctx.params;
  try {
    const data = await readUpload(filename);
    return new NextResponse(data, {
      headers: {
        "Content-Type": contentTypeFor(filename),
        "Cache-Control": "public, max-age=86400",
      },
    });
  } catch {
    return new NextResponse("Not found", { status: 404 });
  }
}