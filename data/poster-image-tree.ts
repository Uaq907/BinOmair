/**
 * شجرة مرجعية من الملصق الأصلي (مراجعة يدوية من الصورة).
 * لا تستورد من prisma/seed-data — للمقارنة والتدقيق فقط.
 */
export type PosterNode = {
  firstName: string;
  gender: "MALE" | "FEMALE";
  treeDisplayName?: string;
  isTreeRoot?: boolean;
  children?: PosterNode[];
};

const m = (firstName: string, children?: PosterNode[]): PosterNode => ({
  firstName,
  gender: "MALE",
  children,
});

const f = (firstName: string, children?: PosterNode[]): PosterNode => ({
  firstName,
  gender: "FEMALE",
  children,
});

export const posterImageTree: PosterNode = {
  firstName: "بن عمير",
  treeDisplayName: "بن عمير آل علي",
  gender: "MALE",
  isTreeRoot: true,
  children: [
    m("محمد", [
      m("علي", [
        m("محمد", [
          m("سلطان", [
            m("مصعب", [
              m("سلطان"),
              m("عمر"),
              m("محمد"),
              f("حصة"),
              f("آمنة"),
              m("عبدالله"),
            ]),
            m("خلفان"),
            m("سيف", [f("شيخة"), m("سلطان"), f("شماء"), f("سلامة")]),
            m("عيسى", [m("محمد"), f("ريم"), m("سلطان"), f("عائشة"), f("مريم")]),
            m("محمد", [
              f("فاطمة"),
              f("شماء"),
              f("ميرة"),
              m("سلطان"),
              f("غاية"),
            ]),
            m("راشد", [
              f("فاطمة"),
              f("مهرة"),
              f("شيخة"),
              m("سلطان"),
              m("حمدان"),
            ]),
            m("مايد"),
            f("آمنة"),
            f("غاية"),
            f("موزة"),
            f("مريم"),
            f("رقية"),
            f("أسماء"),
            f("عهود"),
            f("خولة"),
          ]),
          m("علي", [m("معاذ"), m("مايد"), m("منصور"), f("مها"), f("ميرة")]),
          f("غاية"),
          m("عبدالله", [
            m("منصور", [f("شيخة"), f("سلامة")]),
            m("جاسم", [f("شيخة"), m("عبدالله"), m("سلطان"), m("محمد")]),
            m("أحمد", [f("شيخة"), f("مريم"), f("ميثاء"), m("يوسف"), m("عبدالله")]),
            m("عمر", [f("شيخة"), f("فاطمة"), f("آمنة"), m("عبدالله")]),
            m("سيف", [m("عبدالله"), f("شيخة")]),
            f("أماني"),
            f("عائشة"),
            f("عليا"),
          ]),
          m("يوسف", [
            f("هناء"),
            f("ابتسام"),
            m("يعقوب", [f("فاطمة"), f("آمنة"), m("محمد"), m("يوسف")]),
            m("عمير", [f("مريم"), f("ميثاء"), m("عبدالله"), m("حميد"), m("يوسف")]),
            m("خالد", [m("يوسف"), f("جواهر"), f("نوف")]),
            m("بدر", [m("محمد"), f("ميثاء"), m("خليفة"), m("يوسف")]),
            m("إبراهيم", [f("شيخة"), m("عمير"), m("يوسف"), m("أحمد"), m("عبدالرحمن")]),
            m("خليفة", [m("محمد"), m("سامي"), m("خميس"), m("يوسف")]),
          ]),
        ]),
      ]),
      m("خليفة", [
        f("موزة"),
        f("شيخة"),
        m("محمد", [
          m("عادل", [m("محمد"), m("حميد"), f("فاطمة"), f("مها")]),
          m("فرج"),
          m("خليفة", [
            m("محمد"),
            m("عبدالله"),
            f("موزة"),
            f("شيخة"),
            m("عبدالعزيز"),
            m("سلطان"),
            m("يوسف"),
            f("غاية"),
          ]),
          f("منى"),
          f("شيخة"),
          m("عارف", [m("راشد"), m("خليفة")]),
          m("سيف", [f("مريم"), f("غاية"), f("فاطمة"), f("روضة")]),
        ]),
        m("عبدالله", [
          m("محمد", [
            m("عبدالله", [f("آمنة"), m("محمد")]),
            m("حميد"),
            f("عائشة"),
            f("مريم"),
            f("ميثاء"),
            f("ميرة"),
          ]),
          f("مريم"),
          f("عزة"),
          f("موضي"),
          f("شيماء"),
          f("شيخة"),
          f("خولة"),
          f("فاطمة"),
          m("خليفة"),
          m("شعيب", [m("عبدالله"), f("شيخة"), m("عمير")]),
          m("عبدالرحمن", [f("فاطمة"), m("محمد")]),
          m("يوسف", [
            f("عائشة"),
            f("فاطمة", [f("سارة")]),
            f("عليا"),
            f("نورة"),
            f("ميرة"),
          ]),
        ]),
      ]),
    ]),
  ],
};

export type PosterPathPerson = {
  path: string[];
  pathKey: string;
  firstName: string;
  gender: "MALE" | "FEMALE";
  isTreeRoot: boolean;
  treeDisplayName: string | null;
  siblingOrder: number;
};

export function walkPoster(
  node: PosterNode,
  path: string[] = [],
  out: PosterPathPerson[] = [],
  siblingOrder = 0,
): PosterPathPerson[] {
  const pathSegment = node.isTreeRoot ? (node.treeDisplayName ?? node.firstName) : node.firstName;
  const nextPath = [...path, pathSegment];
  out.push({
    path: nextPath,
    pathKey: nextPath.join(" > "),
    firstName: node.firstName,
    gender: node.gender,
    isTreeRoot: Boolean(node.isTreeRoot),
    treeDisplayName: node.treeDisplayName ?? null,
    siblingOrder,
  });
  const kids = node.children ?? [];
  for (let i = 0; i < kids.length; i++) walkPoster(kids[i], nextPath, out, i);
  return out;
}

export function listPosterPersons(): PosterPathPerson[] {
  return walkPoster(posterImageTree);
}