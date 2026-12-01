import { prisma } from "@/lib/prisma";
import { buildForest, toD3Hierarchy } from "@/lib/tree";
import TreePageClient from "@/components/TreePageClient";
import { getSession } from "@/lib/auth";
import type { D3TreeNode } from "@/lib/tree";

export const dynamic = "force-dynamic";

async function loadTree(): Promise<D3TreeNode | null> {
  const people = await prisma.person.findMany({
    select: {
      id: true,
      firstName: true,
      gender: true,
      isDeceased: true,
      isTreeRoot: true,
      treeDisplayName: true,
      photoUrl: true,
      showPhotoPublic: true,
      fatherId: true,
      motherId: true,
    },
  });

  if (!people.length) return null;

  const enriched = people.map((p) => ({
    ...p,
    displayName: p.treeDisplayName ?? p.firstName,
  }));

  return toD3Hierarchy(buildForest(enriched));
}

export default async function HomePage() {
  const [treeRoot, settings, session] = await Promise.all([
    loadTree(),
    prisma.systemSettings.findUnique({ where: { id: "default" } }),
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

  return (
    <TreePageClient
      treeRoot={treeRoot}
      showMalePhotosDefault={showMalePhotos}
      siteTitle={siteTitle}
      canEdit={!!session}
    />
  );
}