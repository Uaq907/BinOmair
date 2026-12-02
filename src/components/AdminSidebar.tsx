"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { UserRole } from "@prisma/client";
import LogoutButton from "@/components/LogoutButton";
import {
  ADMIN_NAV_GROUPS,
  ADMIN_NAV_HOME,
  canSeeAdminNavItem,
  groupContainsActive,
  isNavItemActive,
  type AdminNavGroup,
  type AdminNavItem,
} from "@/lib/admin-nav";

const STORAGE_COLLAPSED = "binomair-admin-sidebar-collapsed";
const STORAGE_GROUPS = "binomair-admin-nav-groups-open";

type Props = {
  email?: string;
  role?: UserRole;
  siteTitle?: string;
  mobileOpen: boolean;
  onMobileClose: () => void;
};

export default function AdminSidebar({ email, role, siteTitle, mobileOpen, onMobileClose }: Props) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});

  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem(STORAGE_COLLAPSED) === "1");
      const saved = localStorage.getItem(STORAGE_GROUPS);
      if (saved) setOpenGroups(JSON.parse(saved) as Record<string, boolean>);
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    if (!role) return;
    const next: Record<string, boolean> = { ...openGroups };
    for (const g of ADMIN_NAV_GROUPS) {
      if (groupContainsActive(pathname, g)) next[g.id] = true;
    }
    setOpenGroups(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, role]);

  const persistGroups = useCallback((next: Record<string, boolean>) => {
    try {
      localStorage.setItem(STORAGE_GROUPS, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  }, []);

  const toggleCollapsed = () => {
    setCollapsed((c) => {
      const n = !c;
      try {
        localStorage.setItem(STORAGE_COLLAPSED, n ? "1" : "0");
      } catch {
        /* ignore */
      }
      return n;
    });
  };

  const toggleGroup = (id: string) => {
    setOpenGroups((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      persistGroups(next);
      return next;
    });
  };

  const visibleGroups = useMemo(
    () =>
      ADMIN_NAV_GROUPS.map((g) => ({
        ...g,
        items: g.items.filter((item) => canSeeAdminNavItem(item.access, role)),
      })).filter((g) => g.items.length > 0),
    [role],
  );

  const showHome = role && canSeeAdminNavItem(ADMIN_NAV_HOME.access, role);

  const asideClass = [
    "shrink-0 border-l transition-[width] duration-200",
    "bg-gradient-to-b from-[#14243d] to-[#1a2f4d] text-[#f5f0e8]",
    mobileOpen ? "block w-full" : "hidden md:block",
    collapsed ? "md:w-[4.25rem]" : "md:w-64",
  ].join(" ");

  return (
    <aside className={asideClass} dir="rtl">
      <div className="flex h-full min-h-screen flex-col">
        <header
          className={`border-b border-[#c9a227]/25 px-3 py-3 ${collapsed ? "text-center" : ""}`}
        >
          <div className="flex items-center justify-between gap-2">
            {!collapsed && (
              <div className="min-w-0">
                <p className="truncate text-xs text-[#c9a227]">شجرة بن عمير آل علي</p>
                <p className="truncate text-sm font-bold">{siteTitle ?? "لوحة الإدارة"}</p>
              </div>
            )}
            <button
              type="button"
              title={collapsed ? "توسيع القائمة" : "تصغير القائمة"}
              onClick={toggleCollapsed}
              className="hidden shrink-0 rounded-lg border border-[#c9a227]/40 p-1.5 text-[#c9a227] hover:bg-[#c9a227]/10 md:inline-flex"
              aria-expanded={!collapsed}
            >
              <ChevronIcon flip={collapsed} />
            </button>
          </div>
          {!collapsed && email && (
            <p className="mt-2 truncate text-[10px] text-[#a8b8d0]">
              {email} · {role}
            </p>
          )}
        </header>

        <nav className="flex-1 overflow-y-auto px-2 py-3 text-sm" aria-label="قائمة الإدارة">
          {showHome && (
            <NavLink
              item={ADMIN_NAV_HOME}
              pathname={pathname}
              collapsed={collapsed}
              onNavigate={onMobileClose}
            />
          )}

          {visibleGroups.map((group) => (
            <NavGroup
              key={group.id}
              group={group}
              pathname={pathname}
              collapsed={collapsed}
              open={Boolean(openGroups[group.id])}
              onToggle={() => toggleGroup(group.id)}
              onNavigate={onMobileClose}
            />
          ))}
        </nav>

        <footer className="border-t border-[#c9a227]/25 px-2 py-3 text-sm">
          <Link
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            onClick={onMobileClose}
            className={`mb-1 flex items-center gap-2 rounded-lg px-2 py-2 text-[#d4dce8] hover:bg-[#c9a227]/15 ${
              collapsed ? "justify-center" : ""
            }`}
            title="معاينة الموقع"
          >
            <PreviewIcon />
            {!collapsed && <span>معاينة الموقع</span>}
          </Link>
          <a
            href="mailto:uaq907@gmail.com?subject=طلب%20تطوير%20شجرة%20بن%20عمير"
            className={`mb-2 flex items-center gap-2 rounded-lg px-2 py-2 text-[#d4dce8] hover:bg-[#c9a227]/15 ${
              collapsed ? "justify-center" : ""
            }`}
            title="الطلب للمطور"
          >
            <MailIcon />
            {!collapsed && <span>الطلب للمطور</span>}
          </a>
          <div className={collapsed ? "flex justify-center" : ""}>
            <LogoutButton className="w-full text-[#f5f0e8] hover:bg-[#c9a227]/15" compact={collapsed} />
          </div>
        </footer>
      </div>
    </aside>
  );
}

function NavGroup({
  group,
  pathname,
  collapsed,
  open,
  onToggle,
  onNavigate,
}: {
  group: AdminNavGroup & { items: AdminNavItem[] };
  pathname: string;
  collapsed: boolean;
  open: boolean;
  onToggle: () => void;
  onNavigate: () => void;
}) {
  const activeInGroup = groupContainsActive(pathname, group);

  if (collapsed) {
    return (
      <div className="mb-2" title={group.label}>
        <button
          type="button"
          onClick={onToggle}
          className={`flex w-full justify-center rounded-lg py-2 ${
            activeInGroup ? "bg-[#c9a227]/25 text-[#fff8e7]" : "text-[#c9a227] hover:bg-[#c9a227]/10"
          }`}
          aria-label={group.label}
        >
          <GroupIcon id={group.id} />
        </button>
        {open && (
          <ul className="mt-1 space-y-0.5 border-r-2 border-[#c9a227]/30 pr-0">
            {group.items.map((item) => (
              <NavLink
                key={item.href}
                item={item}
                pathname={pathname}
                collapsed
                compact
                onNavigate={onNavigate}
              />
            ))}
          </ul>
        )}
      </div>
    );
  }

  return (
    <div className="mb-2">
      <button
        type="button"
        onClick={onToggle}
        className={`flex w-full items-center justify-between gap-2 rounded-lg px-2 py-2 text-right font-semibold ${
          activeInGroup ? "text-[#c9a227]" : "text-[#e8dcc8]"
        } hover:bg-[#c9a227]/10`}
        aria-expanded={open}
      >
        <span className="flex items-center gap-2">
          <GroupIcon id={group.id} />
          {group.label}
        </span>
        <ChevronIcon flip={!open} small />
      </button>
      {open && (
        <div className="mb-1 px-1 text-[10px] leading-snug text-[#8fa0be]">{group.summary}</div>
      )}
      {open && (
        <ul className="mr-1 space-y-0.5 border-r border-[#c9a227]/20 pr-2">
          {group.items.map((item) => (
            <NavLink key={item.href} item={item} pathname={pathname} collapsed={false} onNavigate={onNavigate} />
          ))}
        </ul>
      )}
    </div>
  );
}

function NavLink({
  item,
  pathname,
  collapsed,
  compact,
  onNavigate,
}: {
  item: AdminNavItem;
  pathname: string;
  collapsed: boolean;
  compact?: boolean;
  onNavigate: () => void;
}) {
  const [hash, setHash] = useState("");
  useEffect(() => {
    const sync = () => setHash(window.location.hash);
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, [pathname]);

  const active = useMemo(() => {
    const [path, frag] = item.href.split("#");
    if (frag) {
      return pathname === path && hash === `#${frag}`;
    }
    if (path === "/admin/settings" && pathname === "/admin/settings") {
      return hash === "" || hash === "#general";
    }
    return isNavItemActive(pathname, item.href);
  }, [hash, item.href, pathname]);

  return (
    <li className="list-none">
      <Link
        href={item.href}
        onClick={onNavigate}
        title={collapsed || compact ? `${item.label} — ${item.detail}` : item.detail}
        className={`flex items-center gap-2 rounded-lg px-2 py-2 transition ${
          active
            ? "border-r-2 border-[#c9a227] bg-[#c9a227]/20 font-semibold text-[#fff8e7]"
            : "text-[#d4dce8] hover:bg-[#c9a227]/10"
        } ${collapsed || compact ? "justify-center px-1" : ""}`}
        aria-current={active ? "page" : undefined}
      >
        <ItemIcon href={item.href} />
        {!collapsed && !compact && (
          <span className="min-w-0 flex-1">
            <span className="block truncate">{item.label}</span>
            {active && (
              <span className="mt-0.5 block text-[10px] font-normal leading-tight text-[#a8b8d0]">
                {item.detail}
              </span>
            )}
          </span>
        )}
      </Link>
    </li>
  );
}

function ChevronIcon({ flip, small }: { flip?: boolean; small?: boolean }) {
  const size = small ? 14 : 18;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      className={flip ? "-rotate-90" : "rotate-90"}
      aria-hidden
    >
      <path d="M9 18l6-6-6-6" />
    </svg>
  );
}

function GroupIcon({ id }: { id: string }) {
  const common = { width: 18, height: 18, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2 };
  if (id === "family") {
    return (
      <svg {...common} aria-hidden>
        <path d="M12 3v4M8 7h8M6 11h12v10H6z" />
        <circle cx="12" cy="5" r="2" />
      </svg>
    );
  }
  if (id === "data") {
    return (
      <svg {...common} aria-hidden>
        <ellipse cx="12" cy="6" rx="8" ry="3" />
        <path d="M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6" />
      </svg>
    );
  }
  return (
    <svg {...common} aria-hidden>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2" />
    </svg>
  );
}

function ItemIcon({ href }: { href: string }) {
  const common = { width: 16, height: 16, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, "aria-hidden": true as const };
  const base = href.split("#")[0];
  if (base === "/admin") {
    return (
      <svg {...common}>
        <path d="M4 11h16v9H4zM8 11V7h8v4" />
      </svg>
    );
  }
  if (base?.includes("tree") || base?.includes("members")) {
    return (
      <svg {...common}>
        <path d="M12 22v-6M8 8h8M6 12h12" />
        <circle cx="12" cy="5" r="2" />
      </svg>
    );
  }
  if (base?.includes("relations")) {
    return (
      <svg {...common}>
        <circle cx="8" cy="8" r="3" />
        <circle cx="16" cy="16" r="3" />
        <path d="M10.5 10.5l3 3" />
      </svg>
    );
  }
  if (base?.includes("deceased")) {
    return (
      <svg {...common}>
        <path d="M4 20h16M7 20V8l5-4 5 4v12" />
      </svg>
    );
  }
  if (base?.includes("bulk")) {
    return (
      <svg {...common}>
        <path d="M12 3v12M8 11l4 4 4-4M5 21h14" />
      </svg>
    );
  }
  if (base?.includes("requests")) {
    return (
      <svg {...common}>
        <rect x="4" y="4" width="16" height="16" rx="2" />
        <path d="M8 10h8M8 14h5" />
      </svg>
    );
  }
  if (base?.includes("audit")) {
    return (
      <svg {...common}>
        <path d="M6 4h12v16l-3-2-3 2-3-2-3 2z" />
      </svg>
    );
  }
  if (base?.includes("users")) {
    return (
      <svg {...common}>
        <circle cx="9" cy="8" r="3" />
        <path d="M4 20c0-3 2.2-5 5-5s5 2 5 5M16 11h5M18.5 9v4" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function PreviewIcon() {
  return (
    <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
      <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function MailIcon() {
  return (
    <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M3 7l9 6 9-6" />
    </svg>
  );
}