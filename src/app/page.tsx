import TreePageClient from "@/components/TreePageClient";
import { getSession } from "@/lib/auth";
import { loadSiteSettings } from "@/lib/load-tree";
import { getCachedFullTree } from "@/lib/tree-data-cache";

export default async function HomePage() {
  const [settings, session, treeRoot] = await Promise.all([
    loadSiteSettings(),
    getSession(),
    getCachedFullTree(),
  ]);

  const siteTitle = settings?.siteTitle ?? "شجرة عائلة بن عمير آل علي";
  const showMalePhotos = settings?.showMalePhotosPublic ?? true;

  return (
    <TreePageClient
      treeRoot={treeRoot}
      loadTreeOnClient={false}
      showMalePhotosDefault={showMalePhotos}
      siteTitle={siteTitle}
      canEdit={!!session}
      showAdminLink={!!session}
      showSidePanels={false}
    />
  );
}