import * as XLSX from "xlsx";
import type { Gender, MaritalStatus, UserRole } from "@prisma/client";

type BackupPerson = {
  id: string;
  firstName: string;
  gender: Gender;
  fatherId: string | null;
  motherId: string | null;
  isTreeRoot: boolean;
  treeDisplayName: string | null;
  fatherNameText: string | null;
  notes: string | null;
  phone: string | null;
  photoUrl: string | null;
  isDeceased: boolean;
  deathDate: Date | null;
  graveNumber: string | null;
  maritalStatus: MaritalStatus;
  showPhonePublic: boolean;
  showPhotoPublic: boolean;
  siblingOrder: number;
  createdAt: Date;
  updatedAt: Date;
};

type BackupMarriage = {
  id: string;
  husbandId: string;
  wifeId: string;
  sortOrder: number;
  createdAt: Date;
};

type BackupUser = {
  id: string;
  email: string;
  role: UserRole;
  personId: string | null;
  isActive: boolean;
  createdAt: Date;
};

type BackupSettings = {
  siteTitle: string;
  showMalePhotosPublic: boolean;
  showPhonesPublic: boolean;
  treeLayoutStyle: string | null;
  publicTreeLayout: string | null;
  lastBackupAt: Date | null;
};

export type FullBackupPayload = {
  exportedAt: string;
  people: BackupPerson[];
  marriages: BackupMarriage[];
  users: BackupUser[];
  settings: BackupSettings | null;
};

const PERSON_HEADERS = [
  "id",
  "firstName",
  "gender",
  "fatherId",
  "motherId",
  "isTreeRoot",
  "treeDisplayName",
  "fatherNameText",
  "phone",
  "photoUrl",
  "notes",
  "isDeceased",
  "deathDate",
  "graveNumber",
  "maritalStatus",
  "showPhonePublic",
  "showPhotoPublic",
  "siblingOrder",
  "createdAt",
  "updatedAt",
] as const;

function dt(d: Date | null | undefined): string {
  return d ? d.toISOString() : "";
}

export function buildFullBackupXlsx(payload: FullBackupPayload): Buffer {
  const wb = XLSX.utils.book_new();

  const meta = [
    ["المفتاح", "القيمة"],
    ["exportedAt", payload.exportedAt],
    ["personCount", String(payload.people.length)],
    ["marriageCount", String(payload.marriages.length)],
    ["userCount", String(payload.users.length)],
    ["siteTitle", payload.settings?.siteTitle ?? ""],
    ["lastBackupAt", dt(payload.settings?.lastBackupAt)],
    ["ملاحظة", "الاسترجاع الجزئي من سجل التعديلات — هذا الملف للأرشفة والمراجعة"],
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(meta), "معلومات");

  const personData = [
    [...PERSON_HEADERS],
    ...payload.people.map((p) => [
      p.id,
      p.firstName,
      p.gender,
      p.fatherId ?? "",
      p.motherId ?? "",
      p.isTreeRoot ? "نعم" : "لا",
      p.treeDisplayName ?? "",
      p.fatherNameText ?? "",
      p.phone ?? "",
      p.photoUrl ?? "",
      p.notes ?? "",
      p.isDeceased ? "نعم" : "لا",
      dt(p.deathDate).slice(0, 10),
      p.graveNumber ?? "",
      p.maritalStatus,
      p.showPhonePublic ? "نعم" : "لا",
      p.showPhotoPublic ? "نعم" : "لا",
      p.siblingOrder,
      dt(p.createdAt),
      dt(p.updatedAt),
    ]),
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(personData), "الأفراد");

  const marriageData = [
    ["id", "husbandId", "wifeId", "sortOrder", "createdAt"],
    ...payload.marriages.map((m) => [
      m.id,
      m.husbandId,
      m.wifeId,
      m.sortOrder,
      dt(m.createdAt),
    ]),
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(marriageData), "الزواج");

  const userData = [
    ["id", "email", "role", "personId", "isActive", "createdAt"],
    ...payload.users.map((u) => [
      u.id,
      u.email,
      u.role,
      u.personId ?? "",
      u.isActive ? "نعم" : "لا",
      dt(u.createdAt),
    ]),
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(userData), "المستخدمون");

  if (payload.settings) {
    const s = payload.settings;
    const settingsRows = [
      ["siteTitle", s.siteTitle],
      ["showMalePhotosPublic", s.showMalePhotosPublic ? "نعم" : "لا"],
      ["showPhonesPublic", s.showPhonesPublic ? "نعم" : "لا"],
      ["treeLayoutStyle", s.treeLayoutStyle ?? ""],
      ["publicTreeLayout", s.publicTreeLayout ?? ""],
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(settingsRows), "إعدادات");
  }

  return XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
}