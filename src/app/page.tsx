import TreePageClient from "@/components/TreePageClient";
import { getSession } from "@/lib/auth";
import { loadSiteSettings } from "@/lib/load-tree";
export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [settings, session] = await Promise.all([loadSiteSettings(), getSession()]);

  const siteTitle = settings?.siteTitle ?? "شجرة عائلة بن عمير آل علي";
  const showMalePhotos = settings?.showMalePhotosPublic ?? true;

  return (
    <TreePageClient
      loadTreeOnClient
      showMalePhotosDefault={showMalePhotos}
      siteTitle={siteTitle}
      canEdit={!!session}
      showAdminLink={!!session}
      showSidePanels={false}
    />
  );
}