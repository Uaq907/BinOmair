"use client";

import { useEffect, useState } from "react";

type UserRow = {
  id: string;
  email: string;
  role: string;
  personId: string | null;
  isActive: boolean;
  person?: { firstName: string } | null;
};

type PersonOpt = { id: string; firstName: string };

export default function UsersManager({ people }: { people: PersonOpt[] }) {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [form, setForm] = useState({
    email: "",
    password: "",
    role: "FAMILY_MEMBER",
    personId: "",
  });
  const [msg, setMsg] = useState("");

  const load = () =>
    fetch("/api/users")
      .then((r) => r.json())
      .then((d) => setUsers(Array.isArray(d) ? d : []));

  useEffect(() => {
    load();
  }, []);

  const create = async () => {
    const res = await fetch("/api/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        personId: form.personId || null,
      }),
    });
    const data = await res.json();
    setMsg(res.ok ? "تم إنشاء المستخدم." : data.error ?? "فشل");
    if (res.ok) {
      setForm({ email: "", password: "", role: "FAMILY_MEMBER", personId: "" });
      load();
    }
  };

  const patch = async (id: string, patch: Record<string, unknown>) => {
    await fetch(`/api/users/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    load();
  };

  return (
    <div className="space-y-8">
      <div className="max-w-lg rounded-xl border bg-white p-6">
        <h2 className="mb-4 font-bold">مستخدم جديد</h2>
        <div className="grid gap-2 text-sm">
          <input
            className="rounded border px-2 py-2"
            dir="ltr"
            placeholder="البريد"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
          <input
            className="rounded border px-2 py-2"
            dir="ltr"
            type="password"
            placeholder="كلمة المرور"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
          />
          <select
            className="rounded border px-2 py-2"
            value={form.role}
            onChange={(e) => setForm({ ...form, role: e.target.value })}
          >
            <option value="FAMILY_MEMBER">فرد العائلة</option>
            <option value="MODERATOR">مشرف</option>
            <option value="SUPER_ADMIN">Super Admin</option>
          </select>
          <select
            className="rounded border px-2 py-2"
            value={form.personId}
            onChange={(e) => setForm({ ...form, personId: e.target.value })}
          >
            <option value="">ربط بفرد (اختياري)</option>
            {people.map((p) => (
              <option key={p.id} value={p.id}>
                {p.firstName}
              </option>
            ))}
          </select>
          <button type="button" onClick={create} className="rounded bg-blue-600 px-4 py-2 text-white">
            إنشاء
          </button>
          {msg && <p className="text-green-700">{msg}</p>}
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border bg-white">
        <table className="w-full text-sm">
          <thead className="bg-gray-50">
            <tr>
              <th className="p-3 text-right">البريد</th>
              <th className="p-3 text-right">الدور</th>
              <th className="p-3 text-right">الفرد</th>
              <th className="p-3 text-right">الحالة</th>
              <th className="p-3 text-right">إجراء</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className="border-t">
                <td className="p-3" dir="ltr">
                  {u.email}
                </td>
                <td className="p-3">
                  <select
                    value={u.role}
                    className="rounded border px-1 py-0.5"
                    onChange={(e) => patch(u.id, { role: e.target.value })}
                  >
                    <option value="FAMILY_MEMBER">FAMILY_MEMBER</option>
                    <option value="MODERATOR">MODERATOR</option>
                    <option value="SUPER_ADMIN">SUPER_ADMIN</option>
                  </select>
                </td>
                <td className="p-3">
                  <select
                    value={u.personId ?? ""}
                    className="rounded border px-1 py-0.5"
                    onChange={(e) => patch(u.id, { personId: e.target.value || null })}
                  >
                    <option value="">—</option>
                    {people.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.firstName}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="p-3">{u.isActive ? "نشط" : "معطل"}</td>
                <td className="p-3">
                  <button
                    type="button"
                    className="text-blue-600"
                    onClick={() => patch(u.id, { isActive: !u.isActive })}
                  >
                    {u.isActive ? "تعطيل" : "تفعيل"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}