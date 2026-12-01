# شجرة عائلة بن عمير آل علي (BinOmair)

## مسارات المشروع

| الوصف | المسار / الرابط |
|--------|------------------|
| **مجلد المشروع المحلي** | `C:\Users\Ammar\Desktop\شجرة العايله` |
| **مستودع GitHub** | https://github.com/Uaq907/BinOmair.git |
| **الشجرة للزوار** | `/` |
| **دخول Super Admin** | `/admin/login` |
| **لوحة التحكم** | `/admin` |

## التشغيل المحلي

1. انسخ البيئة:
   ```powershell
   copy .env.example .env
   ```
2. شغّل PostgreSQL (Docker):
   ```powershell
   docker compose up -d
   ```
3. أنشئ الجداول والبيانات الأولية:
   ```powershell
   npm run db:setup
   ```
4. شغّل الموقع:
   ```powershell
   npm run dev
   ```
5. افتح: http://localhost:3000  
   لوحة التحكم: http://localhost:3000/admin/login

كلمة مرور المشرف الأول تُقرأ من `.env` (`INITIAL_SUPER_ADMIN_PASSWORD`) وليس من الكود.

## النشر على Railway

1. أنشئ مشروعاً جديداً وربط المستودع `Uaq907/BinOmair`.
2. أضف خدمة **PostgreSQL**.
3. عيّن متغيرات البيئة:
   - `DATABASE_URL` (من Railway Postgres)
   - `JWT_SECRET` (سلسلة عشوائية طويلة)
   - `INITIAL_SUPER_ADMIN_EMAIL`
   - `INITIAL_SUPER_ADMIN_PASSWORD` (للـ seed الأول فقط)
4. أمر البناء/التشغيل يستخدم `railway.toml` (migrate + start).
5. بعد أول نشر نفّذ seed مرة واحدة عبر Railway shell: `npm run db:seed`

## مراجعة بيانات الشجرة

البيانات الأولية في `prisma/seed-data.ts` مأخوذة من الصورة المرفقة وتتطلب مراجعة عائلية قبل الاعتماد النهائي.