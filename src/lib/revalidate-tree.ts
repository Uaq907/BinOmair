import { revalidatePath, revalidateTag } from "next/cache";
import { TREE_DATA_CACHE_TAG } from "@/lib/tree-data-cache";

/** تحديث عرض الشجرة العامة ولوحة الإدارة دون إعادة نشر */
export function revalidateTreePages() {
  revalidateTag(TREE_DATA_CACHE_TAG, { expire: 0 });
  revalidatePath("/", "layout");
  revalidatePath("/admin/tree");
  revalidatePath("/admin/relations");
}