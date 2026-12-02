-- حقول «السماح بالعرض العام» لبيانات الملف الشخصي الاختيارية
ALTER TABLE "Person" ADD COLUMN IF NOT EXISTS "showMotherPublic" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Person" ADD COLUMN IF NOT EXISTS "showSpousePublic" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Person" ADD COLUMN IF NOT EXISTS "showChildrenPublic" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Person" ADD COLUMN IF NOT EXISTS "showMaritalStatusPublic" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Person" ADD COLUMN IF NOT EXISTS "showDeceasedStatusPublic" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "Person" ADD COLUMN IF NOT EXISTS "showDeathDatePublic" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Person" ADD COLUMN IF NOT EXISTS "showGraveNumberPublic" BOOLEAN NOT NULL DEFAULT false;