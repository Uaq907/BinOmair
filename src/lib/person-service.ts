import { prisma } from "@/lib/prisma";
import type { Gender, MaritalStatus, Prisma } from "@prisma/client";
import { buildPathForPerson, type DbPersonRow } from "@/lib/person-paths";
import { buildLineageForPerson } from "@/lib/person-lineage";
import {
  displayNameFor,
  emirateFor,
  siblingsOf,
  type PersonLookupRow,
} from "@/lib/person-display";

export type RelatedCard = {
  id: string;
  displayName: string;
  gender: string;
  isDeceased?: boolean;
};

export type SpouseHouseholdCard = RelatedCard & {
  emirate: string | null;
  siblings: RelatedCard[];
};

export type MarriageHouseholdBlock = {
  spouse: SpouseHouseholdCard;
  children: RelatedCard[];
};

export type HusbandHouseholdBlock = {
  husband: SpouseHouseholdCard;
  children: RelatedCard[];
};

export async function getPersonDetail(id: string, opts?: { publicOnly?: boolean }) {
  const person = await prisma.person.findUnique({
    where: { id },
    include: {
      father: { select: { id: true, firstName: true, gender: true } },
      mother: { select: { id: true, firstName: true, gender: true, fatherId: true, fatherNameText: true } },
      childrenAsFather: {
        select: { id: true, firstName: true, gender: true, isDeceased: true, motherId: true },
        orderBy: { firstName: "asc" },
      },
      childrenAsMother: {
        select: { id: true, firstName: true, gender: true, isDeceased: true, motherId: true },
        orderBy: { firstName: "asc" },
      },
      marriagesAsHusband: {
        include: {
          wife: {
            select: {
              id: true,
              firstName: true,
              gender: true,
              fatherId: true,
              fatherNameText: true,
              emirate: true,
              isDeceased: true,
              showFullNamePublic: true,
              showFatherNamePublic: true,
              showEmiratePublic: true,
            },
          },
        },
        orderBy: { sortOrder: "asc" },
      },
      marriagesAsWife: {
        include: {
          husband: {
            select: {
              id: true,
              firstName: true,
              gender: true,
              fatherId: true,
              fatherNameText: true,
              emirate: true,
              isDeceased: true,
              showFullNamePublic: true,
              showFatherNamePublic: true,
              showEmiratePublic: true,
            },
          },
        },
        orderBy: { sortOrder: "asc" },
      },
    },
  });

  if (!person) return null;

  const childrenMap = new Map<string, (typeof person.childrenAsFather)[0]>();
  for (const c of [...person.childrenAsFather, ...person.childrenAsMother]) {
    childrenMap.set(c.id, c);
  }
  const children = [...childrenMap.values()].sort((a, b) =>
    a.firstName.localeCompare(b.firstName, "ar"),
  );

  const spouses = [
    ...person.marriagesAsHusband.map((m) => m.wife),
    ...person.marriagesAsWife.map((m) => m.husband),
  ];

  const ancestryRows = await prisma.person.findMany({
    select: {
      id: true,
      firstName: true,
      fatherId: true,
      motherId: true,
      gender: true,
      isTreeRoot: true,
      treeDisplayName: true,
      isDeceased: true,
      phone: true,
      photoUrl: true,
      notes: true,
      fatherNameText: true,
      emirate: true,
      showFullNamePublic: true,
      showFatherNamePublic: true,
      showEmiratePublic: true,
    },
  });
  const byId = new Map(ancestryRows.map((p) => [p.id, p as DbPersonRow]));
  const lookupById = new Map(ancestryRows.map((p) => [p.id, p as PersonLookupRow]));
  const lineage = buildLineageForPerson(person as DbPersonRow, byId);

  const siblings: { id: string; firstName: string; gender: string }[] = [];
  if (person.fatherId) {
    const sibs = ancestryRows.filter(
      (p) =>
        p.fatherId === person.fatherId &&
        p.id !== person.id,
    );
    siblings.push(
      ...sibs.map((s) => ({
        id: s.id,
        firstName: s.firstName,
        gender: s.gender,
      })),
    );
  }

  const publicOnly = Boolean(opts?.publicOnly);

  const showSpouse = !publicOnly || person.showSpousePublic;
  const showChildren = !publicOnly || person.showChildrenPublic;

  const toCard = (row: PersonLookupRow): RelatedCard => ({
    id: row.id,
    displayName: displayNameFor(row, byId, publicOnly),
    gender: row.gender,
    isDeceased: row.isDeceased,
  });

  const toSpouseCard = (row: PersonLookupRow): SpouseHouseholdCard => ({
    ...toCard(row),
    emirate: emirateFor(row, publicOnly),
    siblings: siblingsOf(
      row.id,
      row.fatherId,
      ancestryRows as PersonLookupRow[],
      row.fatherNameText,
    ).map((s) => toCard(s)),
  });

  let mother: { id: string; displayName: string } | null = null;
  if ((!publicOnly || person.showMotherPublic) && person.mother) {
    const mRow = lookupById.get(person.mother.id);
    if (mRow) {
      mother = { id: mRow.id, displayName: displayNameFor(mRow, byId, publicOnly) };
    }
  }

  const childrenDetailed = showChildren
    ? children.map((c) => {
        const row = lookupById.get(c.id);
        return row ? toCard(row) : { id: c.id, displayName: c.firstName, gender: c.gender, isDeceased: c.isDeceased };
      })
    : [];

  let marriageHouseholds: MarriageHouseholdBlock[] | undefined;
  let husbandHousehold: HusbandHouseholdBlock | undefined;

  if (showSpouse && person.gender === "MALE") {
    marriageHouseholds = person.marriagesAsHusband
      .map((m) => {
        const wifeRow = lookupById.get(m.wife.id) ?? (m.wife as PersonLookupRow);
        const blockChildren = childrenDetailed.filter((c) => {
          const row = ancestryRows.find((r) => r.id === c.id);
          return row?.motherId === m.wife.id;
        });
        return {
          spouse: toSpouseCard(wifeRow),
          children: blockChildren,
        };
      })
      .filter((b) => b.spouse || b.children.length > 0);
  }

  if (showSpouse && person.gender === "FEMALE" && person.marriagesAsWife[0]) {
    const h = person.marriagesAsWife[0]!.husband;
    const husbandRow = lookupById.get(h.id) ?? (h as PersonLookupRow);
    husbandHousehold = {
      husband: toSpouseCard(husbandRow),
      children: childrenDetailed,
    };
  }

  const spousesFiltered = showSpouse ? spouses : [];
  const childrenFiltered =
    showChildren && !marriageHouseholds && !husbandHousehold
      ? childrenDetailed
      : showChildren
        ? childrenDetailed
        : [];
  const showDeceased =
    !publicOnly || person.showDeceasedStatusPublic;
  const deathDate =
    publicOnly && (!person.showDeathDatePublic || !showDeceased)
      ? null
      : person.deathDate;
  const graveNumber =
    publicOnly && !person.showGraveNumberPublic ? null : person.graveNumber;
  const maritalStatus =
    publicOnly && !person.showMaritalStatusPublic
      ? ("UNKNOWN" as const)
      : person.maritalStatus;

  return {
    id: person.id,
    firstName: person.firstName,
    treeDisplayName: person.treeDisplayName,
    gender: person.gender,
    isDeceased: showDeceased ? person.isDeceased : false,
    deathDate,
    graveNumber,
    phone: publicOnly && !person.showPhonePublic ? null : person.phone,
    photoUrl:
      publicOnly &&
      person.gender === "MALE" &&
      !person.showPhotoPublic
        ? null
        : person.photoUrl,
    father: publicOnly ? null : person.father,
    mother,
    emirate: emirateFor(person as PersonLookupRow, publicOnly),
    fatherNameText: publicOnly ? null : person.fatherNameText,
    notes: publicOnly ? null : person.notes,
    maritalStatus,
    children: marriageHouseholds || husbandHousehold ? [] : childrenFiltered,
    spouses: marriageHouseholds || husbandHousehold ? [] : spousesFiltered.map((s) => {
      const row = lookupById.get(s.id);
      return row
        ? { id: row.id, firstName: displayNameFor(row, byId, publicOnly) }
        : { id: s.id, firstName: s.firstName };
    }),
    isTreeRoot: person.isTreeRoot,
    showPhonePublic: person.showPhonePublic,
    showPhotoPublic: person.showPhotoPublic,
    showMotherPublic: person.showMotherPublic,
    showSpousePublic: person.showSpousePublic,
    showChildrenPublic: person.showChildrenPublic,
    showMaritalStatusPublic: person.showMaritalStatusPublic,
    showDeceasedStatusPublic: person.showDeceasedStatusPublic,
    showDeathDatePublic: person.showDeathDatePublic,
    showGraveNumberPublic: person.showGraveNumberPublic,
    showEmiratePublic: person.showEmiratePublic,
    showFullNamePublic: person.showFullNamePublic,
    showFatherNamePublic: person.showFatherNamePublic,
    marriageHouseholds,
    husbandHousehold,
    lineagePath: publicOnly ? undefined : lineage.path,
    lineagePathKey: publicOnly ? undefined : lineage.pathKey,
    fullName: lineage.fullName,
    siblings: publicOnly ? [] : siblings,
  };
}

export type PersonInput = {
  firstName: string;
  gender: Gender;
  fatherId?: string | null;
  motherId?: string | null;
  fatherNameText?: string | null;
  notes?: string | null;
  phone?: string | null;
  photoUrl?: string | null;
  isDeceased?: boolean;
  deathDate?: string | null;
  graveNumber?: string | null;
  maritalStatus?: MaritalStatus;
  showPhonePublic?: boolean;
  showPhotoPublic?: boolean;
  showMotherPublic?: boolean;
  showSpousePublic?: boolean;
  showChildrenPublic?: boolean;
  showMaritalStatusPublic?: boolean;
  showDeceasedStatusPublic?: boolean;
  showDeathDatePublic?: boolean;
  showGraveNumberPublic?: boolean;
  showEmiratePublic?: boolean;
  showFullNamePublic?: boolean;
  showFatherNamePublic?: boolean;
  emirate?: string | null;
  wifeIds?: string[];
};

export type CreatePersonOptions = { confirmNewPerson?: boolean };

export async function createPerson(data: PersonInput, _opts?: CreatePersonOptions) {
  const person = await prisma.person.create({
    data: {
      firstName: data.firstName.trim(),
      gender: data.gender,
      fatherId: data.fatherId || null,
      motherId: data.motherId || null,
      fatherNameText: data.fatherNameText?.trim() || null,
      notes: data.notes?.trim() || null,
      phone: data.phone || null,
      photoUrl: data.photoUrl || null,
      isDeceased: data.isDeceased ?? false,
      deathDate: data.deathDate ? new Date(data.deathDate) : null,
      graveNumber: data.graveNumber || null,
      maritalStatus: data.maritalStatus ?? "UNKNOWN",
      showPhonePublic: data.showPhonePublic ?? false,
      showPhotoPublic: data.showPhotoPublic ?? true,
      showMotherPublic: data.showMotherPublic ?? false,
      showSpousePublic: data.showSpousePublic ?? false,
      showChildrenPublic: data.showChildrenPublic ?? false,
      showMaritalStatusPublic: data.showMaritalStatusPublic ?? false,
      showDeceasedStatusPublic: data.showDeceasedStatusPublic ?? true,
      showDeathDatePublic: data.showDeathDatePublic ?? false,
      showGraveNumberPublic: data.showGraveNumberPublic ?? false,
      showEmiratePublic: data.showEmiratePublic ?? false,
      showFullNamePublic: data.showFullNamePublic ?? true,
      showFatherNamePublic: data.showFatherNamePublic ?? true,
      emirate: data.emirate?.trim() || null,
    },
  });

  if (data.gender === "MALE" && data.wifeIds?.length) {
    await prisma.marriage.createMany({
      data: data.wifeIds.map((wifeId, i) => ({
        husbandId: person.id,
        wifeId,
        sortOrder: i,
      })),
      skipDuplicates: true,
    });
  }

  return person;
}

export async function updatePerson(id: string, data: Partial<PersonInput>) {
  const updateData: Prisma.PersonUpdateInput = {};
  if (data.firstName) updateData.firstName = data.firstName.trim();
  if (data.gender) updateData.gender = data.gender;
  if (data.fatherId !== undefined) {
    updateData.father = data.fatherId
      ? { connect: { id: data.fatherId } }
      : { disconnect: true };
  }
  if (data.motherId !== undefined) {
    updateData.mother = data.motherId
      ? { connect: { id: data.motherId } }
      : { disconnect: true };
  }
  if (data.phone !== undefined) updateData.phone = data.phone;
  if (data.photoUrl !== undefined) updateData.photoUrl = data.photoUrl;
  if (data.isDeceased !== undefined) updateData.isDeceased = data.isDeceased;
  if (data.deathDate !== undefined) {
    updateData.deathDate = data.deathDate ? new Date(data.deathDate) : null;
  }
  if (data.graveNumber !== undefined) updateData.graveNumber = data.graveNumber;
  if (data.showPhonePublic !== undefined)
    updateData.showPhonePublic = data.showPhonePublic;
  if (data.showPhotoPublic !== undefined)
    updateData.showPhotoPublic = data.showPhotoPublic;
  if (data.showMotherPublic !== undefined)
    updateData.showMotherPublic = data.showMotherPublic;
  if (data.showSpousePublic !== undefined)
    updateData.showSpousePublic = data.showSpousePublic;
  if (data.showChildrenPublic !== undefined)
    updateData.showChildrenPublic = data.showChildrenPublic;
  if (data.showMaritalStatusPublic !== undefined)
    updateData.showMaritalStatusPublic = data.showMaritalStatusPublic;
  if (data.showDeceasedStatusPublic !== undefined)
    updateData.showDeceasedStatusPublic = data.showDeceasedStatusPublic;
  if (data.showDeathDatePublic !== undefined)
    updateData.showDeathDatePublic = data.showDeathDatePublic;
  if (data.showGraveNumberPublic !== undefined)
    updateData.showGraveNumberPublic = data.showGraveNumberPublic;
  if (data.showEmiratePublic !== undefined)
    updateData.showEmiratePublic = data.showEmiratePublic;
  if (data.showFullNamePublic !== undefined)
    updateData.showFullNamePublic = data.showFullNamePublic;
  if (data.showFatherNamePublic !== undefined)
    updateData.showFatherNamePublic = data.showFatherNamePublic;
  if (data.emirate !== undefined) updateData.emirate = data.emirate?.trim() || null;
  if (data.fatherNameText !== undefined) updateData.fatherNameText = data.fatherNameText;
  if (data.notes !== undefined) updateData.notes = data.notes;
  if (data.maritalStatus !== undefined) updateData.maritalStatus = data.maritalStatus;

  const person = await prisma.person.update({ where: { id }, data: updateData });

  if (data.wifeIds && person.gender === "MALE") {
    await prisma.marriage.deleteMany({ where: { husbandId: id } });
    if (data.wifeIds.length) {
      await prisma.marriage.createMany({
        data: data.wifeIds.map((wifeId, i) => ({
          husbandId: id,
          wifeId,
          sortOrder: i,
        })),
      });
    }
  }

  return person;
}