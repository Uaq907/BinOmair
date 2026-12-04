import { displayNameFor, type PersonLookupRow } from "@/lib/person-display";
import type { DbPersonRow } from "@/lib/person-paths";
import type { TreePerson } from "@/lib/tree";

export type TreePersonDbRow = PersonLookupRow & {
  gender: "MALE" | "FEMALE";
  photoUrl: string | null;
  showPhotoPublic: boolean;
  motherId: string | null;
  siblingOrder: number | null;
};

/** أسماء الشجرة العامة — نسب كامل أو بن/بنت حسب إعدادات الخصوصية */
export function enrichPeopleForTree(
  people: TreePersonDbRow[],
  publicOnly = true,
): TreePerson[] {
  const byId = new Map<string, DbPersonRow>(
    people.map((p) => [p.id, p]),
  );
  return people.map((p) => ({
    id: p.id,
    firstName: p.firstName,
    displayName: displayNameFor(p, byId, publicOnly),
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