import TreePageClient from "@/components/TreePageClient";
import { getSession } from "@/lib/auth";
import { loadSiteSettings } from "@/lib/load-tree";
import { resolveInitialTreeLayout } from "@/lib/user-tree-layout";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function AdminTreePage() {
  const [settings, session] = await Promise.all([loadSiteSettings(), getSession()]);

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

  const siteTitle = settings?.siteTitle ?? "شجرة عائلة بن عمير آل علي";
  const showMalePhotos = settings?.showMalePhotosPublic ?? true;
  const initialLayout = await resolveInitialTreeLayout({
    userId: session.id,
    context: "admin",
    settings,
  });

  return (
    <TreePageClient
      loadTreeOnClient
      showMalePhotosDefault={showMalePhotos}
      siteTitle={siteTitle}
      canEdit
      embedded
      showAdminLink
      showSidePanels={false}
      treeLayoutStyle={initialLayout}
      persistLayoutPreference
    />
  );
}