"use client";

import { useState } from "react";

export default function ChangePasswordForm() {
  const [currentPassword, setCurrent] = useState("");
  const [newPassword, setNew] = useState("");
  const [confirm, setConfirm] = useState("");
  const [msg, setMsg] = useState("");

  const submit = async () => {
    setMsg("");
    if (newPassword !== confirm) {
      setMsg("تأكيد كلمة المرور غير متطابق.");
      return;
    }
    const res = await fetch("/api/auth/change-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    const data = await res.json();
    setMsg(res.ok ? "تم تغيير كلمة المرور." : data.error ?? "فشل التغيير");
    if (res.ok) {
      setCurrent("");
      setNew("");
      setConfirm("");
    }
  };

  return (
    <div className="mt-8 max-w-md rounded-xl border bg-white p-6">
      <h2 className="mb-4 font-bold">تغيير كلمة المرور</h2>
      <div className="grid gap-3 text-sm">
        <input
          type="password"
          placeholder="كلمة المرور الحالية"
          className="rounded border px-3 py-2"
          dir="ltr"
          value={currentPassword}
          onChange={(e) => setCurrent(e.target.value)}
        />
        <input
          type="password"
          placeholder="كلمة المرور الجديدة"
          className="rounded border px-3 py-2"
          dir="ltr"
          value={newPassword}
          onChange={(e) => setNew(e.target.value)}
        />
        <input
          type="password"
          placeholder="تأكيد كلمة المرور"
          className="rounded border px-3 py-2"
          dir="ltr"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
        />
        <button type="button" className="rounded bg-blue-600 px-4 py-2 text-white" onClick={submit}>
          حفظ كلمة المرور
        </button>
        {msg && <p className="text-green-700">{msg}</p>}
      </div>
    </div>
  );
}