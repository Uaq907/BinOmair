"use client";

import { useMemo, useState } from "react";

type PreviewRow = {
  line: number;
  status: "ready" | "error" | "similar" | "pending_review";
  errors?: string[];
  message?: string;
  candidates?: { id: string; firstName: string; pathLabel: string }[];
  payload?: { firstName: string; gender: string };
};

const statusLabel: Record<PreviewRow["status"], string> = {
  ready: "جاهز للإضافة",
  error: "خطأ",
  similar: "اسم مشابه",
  pending_review: "طلب مراجعة",
};

export default function BulkPersonUpload() {
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [previews, setPreviews] = useState<PreviewRow[]>([]);
  const [result, setResult] = useState<string>("");
  const [confirmSimilar, setConfirmSimilar] = useState<Set<number>>(new Set());

  const stats = useMemo(() => {
    const c = { ready: 0, error: 0, similar: 0, pending_review: 0 };
    for (const p of previews) c[p.status] += 1;
    return c;
  }, [previews]);

  const runPreview = async () => {
    if (!file) return;
    setLoading(true);
    setResult("");
    setPreviews([]);
    setConfirmSimilar(new Set());
    const fd = new FormData();
    fd.append("file", file);
    fd.append("action", "preview");
    const res = await fetch("/api/persons/bulk", { method: "POST", body: fd });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) {
      setResult(data.error ?? "فشلت المعاينة");
      return;
    }
    setPreviews(data.previews ?? []);
  };

  const toggleSimilar = (line: number) => {
    setConfirmSimilar((prev) => {
      const next = new Set(prev);
      if (next.has(line)) next.delete(line);
      else next.add(line);
      return next;
    });
  };

  const saveBlobDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadTemplate = async () => {
    try {
      const res = await fetch("/api/persons/bulk", { method: "GET", credentials: "same-origin" });
      if (res.ok) {
        saveBlobDownload(await res.blob(), "binomair-bulk-template.csv");
        return;
      }
      const fallback = await fetch("/api/templates/bulk-csv");
      if (fallback.ok) {
        saveBlobDownload(await fallback.blob(), "binomair-bulk-template.csv");
        return;
      }
      const data = await res.json().catch(() => ({}));
      setResult((data as { error?: string }).error ?? "تعذر تنزيل النموذج");
    } catch {
      setResult("تعذر التنزيل — جرّب زر «للإكسل»");
    }
  };

  const downloadTemplateForExcel = async () => {
    const res = await fetch("/api/templates/bulk-csv?format=excel");
    if (!res.ok) {
      setResult("تعذر تنزيل نموذج الإكسل");
      return;
    }
    saveBlobDownload(await res.blob(), "binomair-bulk-template.csv");
  };

  const runCommit = async () => {
    if (!file) return;
    const unconfirmedSimilar = previews.filter(
      (p) => p.status === "similar" && !confirmSimilar.has(p.line),
    );
    if (unconfirmedSimilar.length) {
      setResult(
        `هناك ${unconfirmedSimilar.length} صفاً بأسماء مشابهة — فعّل «إضافة كشخص جديد» لكل صف أو احذفه من الملف.`,
      );
      return;
    }

    setLoading(true);
    setResult("");
    const fd = new FormData();
    fd.append("file", file);
    fd.append("action", "commit");
    fd.append("confirmLines", JSON.stringify([...confirmSimilar]));
    const res = await fetch("/api/persons/bulk", { method: "POST", body: fd });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) {
      setResult(data.error ?? "فشل الرفع");
      return;
    }
    const parts = [
      `تمت الإضافة مباشرة: ${data.created}`,
      `طلبات مراجعة: ${data.pending}`,
      `تخطّي: ${data.skipped}`,
    ];
    if (data.failures?.length) {
      parts.push(
        `أخطاء: ${data.failures.map((f: { line: number; error: string }) => `سطر ${f.line}: ${f.error}`).join("؛ ")}`,
      );
    }
    setResult(parts.join(" — "));
    if (data.created || data.pending) {
      setPreviews([]);
      setFile(null);
    }
  };

  return (
    <div className="space-y-6">
      <section className="rounded-xl border bg-white p-4">
        <h2 className="mb-2 text-lg font-bold">1) تحميل النموذج</h2>
        <p className="mb-3 text-sm text-gray-600">
          الأعمدة: الاسم، الجنس، معرف الأب/الأم أو اسم الأب/الأم، ملاحظات، وفاة، إلخ. إذا ظهرت
          العربية مربعات في Excel استخدم زر «للإكسل (Unicode)».
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void downloadTemplate()}
            className="rounded-lg bg-blue-700 px-4 py-2 text-sm text-white hover:bg-blue-800"
          >
            تنزيل نموذج CSV (UTF-8)
          </button>
          <button
            type="button"
            onClick={() => void downloadTemplateForExcel()}
            className="rounded-lg border border-blue-700 px-4 py-2 text-sm text-blue-800 hover:bg-blue-50"
          >
            تنزيل للإكسل (Unicode)
          </button>
        </div>
      </section>

      <section className="rounded-xl border bg-white p-4">
        <h2 className="mb-2 text-lg font-bold">2) رفع الملف ومعاينة</h2>
        <input
          type="file"
          accept=".csv,text/csv"
          className="mb-3 block w-full text-sm"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        />
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={!file || loading}
            onClick={runPreview}
            className="rounded-lg border border-blue-700 px-4 py-2 text-sm text-blue-900 disabled:opacity-50"
          >
            معاينة
          </button>
          <button
            type="button"
            disabled={!previews.length || loading}
            onClick={runCommit}
            className="rounded-lg bg-green-700 px-4 py-2 text-sm text-white disabled:opacity-50"
          >
            تنفيذ الرفع
          </button>
        </div>
      </section>

      {previews.length > 0 && (
        <section className="rounded-xl border bg-white p-4">
          <h2 className="mb-2 text-lg font-bold">نتيجة المعاينة</h2>
          <p className="mb-3 text-sm text-gray-600">
            جاهز: {stats.ready} — مشابه: {stats.similar} — مراجعة: {stats.pending_review} — خطأ:{" "}
            {stats.error}
          </p>
          <div className="max-h-96 overflow-auto">
            <table className="w-full text-right text-xs">
              <thead>
                <tr className="border-b bg-gray-50">
                  <th className="p-2">سطر</th>
                  <th className="p-2">الاسم</th>
                  <th className="p-2">الحالة</th>
                  <th className="p-2">تفاصيل</th>
                </tr>
              </thead>
              <tbody>
                {previews.map((p) => (
                  <tr key={p.line} className="border-b">
                    <td className="p-2">{p.line}</td>
                    <td className="p-2">{p.payload?.firstName ?? "—"}</td>
                    <td className="p-2">{statusLabel[p.status]}</td>
                    <td className="p-2">
                      {p.status === "error" && (
                        <span className="text-red-600">{p.errors?.join("؛ ")}</span>
                      )}
                      {p.status === "pending_review" && (
                        <span className="text-amber-700">{p.message}</span>
                      )}
                      {p.status === "similar" && (
                        <div className="space-y-1">
                          <p className="text-amber-800">
                            {p.candidates?.map((c) => c.pathLabel).join(" | ")}
                          </p>
                          <label className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={confirmSimilar.has(p.line)}
                              onChange={() => toggleSimilar(p.line)}
                            />
                            إضافة كشخص جديد
                          </label>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {result && (
        <p className="rounded-lg border bg-blue-50 p-3 text-sm text-blue-900" role="status">
          {result}
        </p>
      )}
    </div>
  );
}