import type { PersonLookupRow } from "@/lib/person-display";
import type { TreePerson } from "@/lib/tree";

export type TreePersonDbRow = PersonLookupRow & {
  gender: "MALE" | "FEMALE";
  photoUrl: string | null;
  showPhotoPublic: boolean;
  motherId: string | null;
  siblingOrder: number | null;
};

/** عرض الشجرة: الاسم الأول فقط (النسب الكامل في بطاقة الفرد) */
export function enrichPeopleForTree(people: TreePersonDbRow[]): TreePerson[] {
  return people.map((p) => ({
    id: p.id,
    firstName: p.firstName,
    displayName: p.firstName,
    treeDisplayName: p.treeDisplayName,
    gender: p.gender,
    isDeceased: p.isDeceased,
    isTreeRoot: p.isTreeRoot,
    photoUrl: p.photoUrl,
    showPhotoPublic: p.showPhotoPublic,
    fatherId: p.fatherId,
    motherId: p.motherId,
    siblingOrder: p.siblingOrder ?? undefined,
  }));
}