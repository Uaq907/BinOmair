import TreePageClient from "@/components/TreePageClient";
import { getSession, canEditFamily } from "@/lib/auth";
import { loadPublicTree, loadSiteSettings } from "@/lib/load-tree";
import { resolveInitialTreeLayout } from "@/lib/user-tree-layout";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function AdminTreePage() {
  const [treeRoot, settings, session] = await Promise.all([
    loadPublicTree({ lazy: false }),
    loadSiteSettings(),
    getSession(),
  ]);

  if (!session) {
    return (
      <div className="p-6">
        <p className="text-red-700">يجب تسجيل الدخول أولاً.</p>
        <Link href="/admin/login" className="text-blue-600 underline">
          دخول
        </Link>
      </div>
    );
  }

  if (!treeRoot) {
    return (
      <div className="p-6">
        <h1 className="mb-2 text-xl font-bold">شجرة العائلة</h1>
        <p className="text-gray-600">لا توجد بيانات شجرة بعد.</p>
      </div>
    );
  }

  const siteTitle = settings?.siteTitle ?? "شجرة عائلة بن عمير آل علي";
  const showMalePhotos = settings?.showMalePhotosPublic ?? true;
  const initialLayout = await resolveInitialTreeLayout({
    userId: session.id,
    context: "admin",
  });

  return (
    <TreePageClient
      treeRoot={treeRoot}
      showMalePhotosDefault={showMalePhotos}
      siteTitle={siteTitle}
      canEdit
      embedded
      showAdminLink
      showSidePanels={false}
      treeLayoutStyle={initialLayout}
      persistLayoutPreference
      showGedcomExport={canEditFamily(session.role)}
    />
  );
}