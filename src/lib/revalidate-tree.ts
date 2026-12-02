import { revalidatePath } from "next/cache";

/** تحديث عرض الشجرة العامة ولوحة الإدارة دون إعادة نشر */
export function revalidateTreePages() {
  revalidatePath("/", "layout");
  revalidatePath("/admin/tree");
  revalidatePath("/admin/relations");
}