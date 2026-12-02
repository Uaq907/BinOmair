/**
 * اختبارات منطقية لتكرار النسب (لا تلمس قاعدة البيانات).
 */
import assert from "node:assert/strict";
import { buildProposedPathKey, formatArabicPatronymic } from "../src/lib/person-lineage";
import { buildPathForPerson, type DbPersonRow } from "../src/lib/person-paths";

const byId = new Map<string, DbPersonRow>([
  [
    "root",
    {
      id: "root",
      firstName: "بن عمير",
      treeDisplayName: "بن عمير آل علي",
      isTreeRoot: true,
      fatherId: null,
      motherId: null,
      gender: "MALE",
      isDeceased: false,
      phone: null,
      photoUrl: null,
      notes: null,
      fatherNameText: null,
    },
  ],
  [
    "m1",
    {
      id: "m1",
      firstName: "محمد",
      fatherId: "root",
      motherId: null,
      gender: "MALE",
      isTreeRoot: false,
      treeDisplayName: null,
      isDeceased: false,
      phone: null,
      photoUrl: null,
      notes: null,
      fatherNameText: null,
    },
  ],
  [
    "s1",
    {
      id: "s1",
      firstName: "سلطان",
      fatherId: "m1",
      motherId: null,
      gender: "MALE",
      isTreeRoot: false,
      treeDisplayName: null,
      isDeceased: false,
      phone: null,
      photoUrl: null,
      notes: null,
      fatherNameText: null,
    },
  ],
  [
    "s2",
    {
      id: "s2",
      firstName: "خليفة",
      fatherId: "m1",
      motherId: null,
      gender: "MALE",
      isTreeRoot: false,
      treeDisplayName: null,
      isDeceased: false,
      phone: null,
      photoUrl: null,
      notes: null,
      fatherNameText: null,
    },
  ],
]);

const keyA = buildProposedPathKey("s1", "محمد", byId);
const keyB = buildProposedPathKey("s2", "محمد", byId);
assert.notEqual(keyA, keyB, "سلطان/خليفة أبناء محمد");

const mohammedUnderSultan = buildProposedPathKey("s1", "عبدالله", byId);
assert.ok(mohammedUnderSultan?.includes("سلطان"));

const full = formatArabicPatronymic(
  buildPathForPerson(byId.get("s1")!, byId).path,
);
assert.ok(full.includes("سلطان"));

console.log(JSON.stringify({ ok: true, keyA, keyB, mohammedUnderSultan, full }, null, 2));