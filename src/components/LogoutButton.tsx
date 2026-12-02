"use client";

import { useRouter } from "next/navigation";

type Props = {
  className?: string;
  compact?: boolean;
};

export default function LogoutButton({ className = "", compact }: Props) {
  const router = useRouter();
  return (
    <button
      type="button"
      title="تسجيل الخروج"
      className={`mt-2 w-full rounded-lg px-2 py-1.5 text-sm text-red-300 hover:bg-red-950/40 ${compact ? "text-center" : "text-right"} ${className}`}
      onClick={async () => {
        await fetch("/api/auth/logout", { method: "POST" });
        router.push("/admin/login");
        router.refresh();
      }}
    >
      {compact ? "⎋" : "تسجيل الخروج"}
    </button>
  );
}