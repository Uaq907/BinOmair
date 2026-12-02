"use client";

import { useState } from "react";

type Log = {
  id: string;
  action: string;
  entity: string;
  entityId: string | null;
  createdAt: string;
  user?: { email: string | null } | null;
};

export default function AuditLogClient({ logs, canRestore }: { logs: Log[]; canRestore: boolean }) {
  const [msg, setMsg] = useState("");

  const restore = async (id: string) => {
    const res = await fetch(`/api/audit/${id}/restore`, { method: "POST" });
    const data = await res.json();
    setMsg(res.ok ? "تم الاسترجاع" : (data.error ?? "فشل"));
  };

  return (
    <div>
      {msg && <p className="mb-3 rounded bg-blue-50 p-2 text-sm">{msg}</p>}
      <div className="space-y-2 text-sm">
        {logs.map((log) => (
          <div key={log.id} className="rounded border bg-white p-3">
            <strong>{log.action}</strong> — {log.entity} {log.entityId ?? ""}
            <br />
            <span className="text-gray-500">
              {log.user?.email ?? "—"} — {new Date(log.createdAt).toLocaleString("ar-AE")}
            </span>
            {canRestore && log.entity === "Person" && (
              <div className="mt-2">
                <button
                  type="button"
                  onClick={() => void restore(log.id)}
                  className="text-xs text-blue-700 underline"
                >
                  استرجاع من لقطة السجل (إن وُجدت)
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}