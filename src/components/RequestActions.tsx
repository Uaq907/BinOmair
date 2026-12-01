"use client";

export default function RequestActions({ id }: { id: string }) {
  const act = async (status: "APPROVED" | "REJECTED") => {
    await fetch(`/api/requests/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    window.location.reload();
  };

  return (
    <div className="mt-3 flex gap-2">
      <button type="button" className="rounded bg-green-600 px-3 py-1 text-white" onClick={() => act("APPROVED")}>
        اعتماد
      </button>
      <button type="button" className="rounded bg-red-600 px-3 py-1 text-white" onClick={() => act("REJECTED")}>
        رفض
      </button>
    </div>
  );
}