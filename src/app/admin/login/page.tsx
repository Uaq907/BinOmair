"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ email, password }),
    });
    setLoading(false);
    if (!res.ok) {
      const data = await res.json();
      setError(data.error ?? "فشل الدخول");
      return;
    }
    router.push("/admin");
    router.refresh();
  };

  return (
    <main className="flex min-h-screen items-center justify-center p-4" dir="rtl">
      <form onSubmit={onSubmit} className="w-full max-w-md rounded-2xl border bg-white p-8 shadow-lg">
        <h1 className="mb-6 text-center text-xl font-bold text-blue-900">دخول لوحة التحكم</h1>
        {error && <p className="mb-4 rounded bg-red-50 p-2 text-sm text-red-700">{error}</p>}
        <p className="mb-4 text-center text-xs text-gray-500">
          إذا غيّرت كلمة المرور سابقاً استخدم الجديدة. تأكد من كتابة البريد بالإنجليزية الصحيحة.
        </p>
        <label className="mb-4 block text-sm">
          البريد الإلكتروني
          <input
            type="email"
            className="mt-1 w-full rounded-lg border px-3 py-2"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            dir="ltr"
          />
        </label>
        <label className="mb-6 block text-sm">
          كلمة المرور
          <input
            type="password"
            className="mt-1 w-full rounded-lg border px-3 py-2"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            dir="ltr"
          />
        </label>
        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-lg bg-blue-600 py-2 text-white hover:bg-blue-700 disabled:opacity-60"
        >
          {loading ? "جاري الدخول..." : "دخول"}
        </button>
        <a href="/" className="mt-4 block text-center text-sm text-gray-500 hover:text-gray-800">
          العودة إلى الشجرة
        </a>
      </form>
    </main>
  );
}