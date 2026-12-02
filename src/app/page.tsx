import TreePageClient from "@/components/TreePageClient";
import { getSession, canEditFamily } from "@/lib/auth";
import { loadPublicTree, loadSiteSettings } from "@/lib/load-tree";
import { resolveInitialTreeLayout } from "@/lib/user-tree-layout";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [treeRoot, settings, session] = await Promise.all([
    loadPublicTree({ lazy: false }),
    loadSiteSettings(),
    getSession(),
  ]);

  const siteTitle = settings?.siteTitle ?? "شجرة عائلة بن عمير آل علي";
  const showMalePhotos = settings?.showMalePhotosPublic ?? true;

  if (!treeRoot) {
    return (
      <main className="flex min-h-screen items-center justify-center p-8 text-center" dir="rtl">
        <div>
          <h1 className="mb-2 text-2xl font-bold">{siteTitle}</h1>
          <p className="text-gray-600">
            لم تُحمَّل بيانات الشجرة بعد. شغّل قاعدة البيانات ثم نفّذ: npm run db:setup
          </p>
          <a href="/admin/login" className="mt-4 inline-block text-blue-600 underline">
            دخول المشرف
          </a>
        </div>
      </main>
    );
  }

  const initialLayout = await resolveInitialTreeLayout({
    userId: session?.id ?? null,
    context: "public",
  });

  return (
    <TreePageClient
      treeRoot={treeRoot}
      showMalePhotosDefault={showMalePhotos}
      siteTitle={siteTitle}
      canEdit={!!session}
      showAdminLink={!!session}
      showSidePanels={false}
      treeLayoutStyle={initialLayout}
      persistLayoutPreference={!!session}
      showGedcomExport
      gedcomPublicExport={!session || !canEditFamily(session.role)}
    />
  );
}