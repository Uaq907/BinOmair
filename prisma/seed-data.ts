/**
 * هيكل أولي مستخرج من الشجرة المرفقة — يحتاج مراجعة يدوية قبل الاعتماد النهائي.
 * الأسماء الظاهرة في الشجرة: الاسم الأول فقط.
 */
export type SeedNode = {
  firstName: string;
  gender: "MALE" | "FEMALE";
  treeDisplayName?: string;
  isTreeRoot?: boolean;
  children?: SeedNode[];
};

export const familySeedTree: SeedNode = {
  firstName: "بن عمير",
  treeDisplayName: "بن عمير آل علي",
  gender: "MALE",
  isTreeRoot: true,
  children: [
    {
      firstName: "محمد",
      gender: "MALE",
      children: [
        {
          firstName: "علي",
          gender: "MALE",
          children: [
            { firstName: "راشد", gender: "MALE" },
            { firstName: "سعيد", gender: "MALE" },
            { firstName: "فاطمة", gender: "FEMALE" },
          ],
        },
        {
          firstName: "أحمد",
          gender: "MALE",
          children: [
            { firstName: "خليفة", gender: "MALE" },
            { firstName: "مريم", gender: "FEMALE" },
          ],
        },
      ],
    },
    {
      firstName: "سلطان",
      gender: "MALE",
      children: [
        {
          firstName: "زايد",
          gender: "MALE",
          children: [
            { firstName: "حمدان", gender: "MALE" },
            { firstName: "شيخة", gender: "FEMALE" },
            { firstName: "عائشة", gender: "FEMALE" },
          ],
        },
        {
          firstName: "آمنة",
          gender: "FEMALE",
          children: [
            { firstName: "عمر", gender: "MALE" },
            { firstName: "ليلى", gender: "FEMALE" },
          ],
        },
        {
          firstName: "راشد",
          gender: "MALE",
          children: [
            { firstName: "سعود", gender: "MALE" },
            { firstName: "نورة", gender: "FEMALE" },
            { firstName: "سلطان", gender: "MALE" },
          ],
        },
      ],
    },
    {
      firstName: "خليفة",
      gender: "MALE",
      children: [
        {
          firstName: "عادل",
          gender: "MALE",
          children: [{ firstName: "ماجد", gender: "MALE" }],
        },
        { firstName: "سيف", gender: "MALE" },
        {
          firstName: "عبدالله",
          gender: "MALE",
          children: [
            { firstName: "فيصل", gender: "MALE" },
            { firstName: "شما", gender: "FEMALE" },
          ],
        },
      ],
    },
    {
      firstName: "يوسف",
      gender: "MALE",
      children: [
        {
          firstName: "خالد",
          gender: "MALE",
          children: [{ firstName: "عمار", gender: "MALE", children: [{ firstName: "حسن", gender: "MALE" }] }],
        },
        { firstName: "عمير", gender: "MALE" },
        {
          firstName: "إبراهيم",
          gender: "MALE",
          children: [
            { firstName: "محمد", gender: "MALE" },
            { firstName: "فاطمة", gender: "FEMALE" },
          ],
        },
      ],
    },
  ],
};