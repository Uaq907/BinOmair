import { prisma } from "@/lib/prisma";
import type { Gender, MaritalStatus, Prisma } from "@prisma/client";
import { buildPathForPerson, type DbPersonRow } from "@/lib/person-paths";
import { buildLineageForPerson } from "@/lib/person-lineage";

export async function getPersonDetail(id: string, opts?: { publicOnly?: boolean }) {
  const person = await prisma.person.findUnique({
    where: { id },
    include: {
      father: { select: { id: true, firstName: true } },
      mother: { select: { id: true, firstName: true } },
      childrenAsFather: {
        select: { id: true, firstName: true, gender: true, isDeceased: true },
        orderBy: { firstName: "asc" },
      },
      childrenAsMother: {
        select: { id: true, firstName: true, gender: true, isDeceased: true },
        orderBy: { firstName: "asc" },
      },
      marriagesAsHusband: {
        include: { wife: { select: { id: true, firstName: true } } },
        orderBy: { sortOrder: "asc" },
      },
      marriagesAsWife: {
        include: { husband: { select: { id: true, firstName: true } } },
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
    },
  });
  const byId = new Map(ancestryRows.map((p) => [p.id, p as DbPersonRow]));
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

  return {
    id: person.id,
    firstName: person.firstName,
    treeDisplayName: person.treeDisplayName,
    gender: person.gender,
    isDeceased: person.isDeceased,
    deathDate: person.deathDate,
    graveNumber: opts?.publicOnly ? null : person.graveNumber,
    phone:
      opts?.publicOnly && !person.showPhonePublic ? null : person.phone,
    photoUrl:
      opts?.publicOnly &&
      person.gender === "MALE" &&
      !person.showPhotoPublic
        ? null
        : person.photoUrl,
    father: person.father,
    mother: person.mother,
    fatherNameText: person.fatherNameText,
    notes: person.notes,
    maritalStatus: person.maritalStatus,
    children,
    spouses,
    isTreeRoot: person.isTreeRoot,
    showPhonePublic: person.showPhonePublic,
    showPhotoPublic: person.showPhotoPublic,
    lineagePath: lineage.path,
    lineagePathKey: lineage.pathKey,
    fullName: lineage.fullName,
    siblings,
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