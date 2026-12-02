import { prisma } from "@/lib/prisma";
import SettingsForm from "@/components/SettingsForm";
import SettingsScrollAnchor from "@/components/SettingsScrollAnchor";
import ChangePasswordForm from "@/components/ChangePasswordForm";
import { getSession, canManageAll } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const session = await getSession();
  if (!session) {
    return <p className="text-red-600">يجب تسجيل الدخول.</p>;
  }

  const isSuper = canManageAll(session.role);
  const settings = isSuper
    ? await prisma.systemSettings.findUniqueOrThrow({ where: { id: "default" } })
    : null;

  return (
    <div>
      <SettingsScrollAnchor />
      <h1 className="mb-6 text-2xl font-bold text-[#14243d]">الإعدادات والحساب</h1>
      <ChangePasswordForm />
      {isSuper && settings && (
        <SettingsForm
          initial={{
            siteTitle: settings.siteTitle,
            showMalePhotosPublic: settings.showMalePhotosPublic,
            showPhonesPublic: settings.showPhonesPublic,
            treeLayoutStyle: settings.treeLayoutStyle ?? "cartesian",
            publicTreeLayout: settings.publicTreeLayout ?? "classic",
          }}
        />
      )}
    </div>
  );
}