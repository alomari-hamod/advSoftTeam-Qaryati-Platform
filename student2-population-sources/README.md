# Qaryati — Student 2 Deliverable

**Database & Relationships · Population & Sources · Data Quality**  
**Stack:** NestJS 11 / TypeScript / Prisma ORM **6.19.0** / PostgreSQL 16  
**Status:** Ready-to-review implementation scaffold. Dependency installation, database migration, and live HTTP tests must be performed on a machine with npm + Docker/PostgreSQL; they were **not executed in this delivery environment**.

> ملاحظة مهمة: هذه حزمة مستقلة قابلة للتشغيل، وليست نسخة من مستودع الفريق الأصلي. لا تدمج `schema.prisma` أو `AppModule` فوق ملفات زملائك قبل مراجعة الاختلافات. تم حصر تنفيذ الـControllers والـServices في Population وSources، بينما باقي Models هي عقود تصميم مشتركة يجب اعتمادها مع الفريق.

## 1. ما تم تجهيزّه

| الملف / المجلد | الوصف |
| --- | --- |
| `prisma/schema.prisma` | 14 نموذجًا: المحافظات، القرى، الأسماء البديلة، الجيران، السكان، المصادر، التاريخ، المعالم، التراث، الزراعة، الاقتصاد، المرافق، المستخدمون، التدقيق |
| `prisma/migrations/202611220001_init_qaryati/migration.sql` | SQL Baseline للجداول والفهارس والعلاقات وCheck Constraints |
| `docs/erd-core.png`, `docs/erd-core.svg` | رسم للعلاقات الرئيسية |
| `docs/erd-full.mmd` | ERD كامل بصيغة Mermaid قابل للتعديل |
| `src/sources/` | Source CRUD APIs: listing/get/create/update; deactivation instead of hard deletion |
| `src/populations/` | History/list/get/create/update/verify/archive/summary APIs |
| `src/common/auth/` | حماية عمليات الكتابة باستخدام JWT صالح وأدوار مخزنة في PostgreSQL؛ يتكامل مع الطالب الثالث |
| `src/common/errors/` | صيغة أخطاء موحّدة دون تسريب معلومات داخلية |
| `test/` | اختبارات Unit تغطي إنشاء السجل، التعارض، الرفض، والمراجعة |
| `docs/adr/` | أربعة سجلات قرار معماري ADR |

## 2. المتطلبات قبل التشغيل

1. Node.js 20+ (المفضّل 22)، npm، Docker Desktop (أو PostgreSQL 16 محليًا).
2. افتح PowerShell داخل مجلد المشروع.
3. إعداد `.env` من المثال وتغيير `JWT_SECRET` إلى قيمة عشوائية قوية (أكثر من 32 محرفًا) وتغيير `POSTGRES_PASSWORD` أيضًا قبل النشر المشترك.
4. إذا كان زميلك الأول أنشأ NestJS مسبقًا، **لا تنفّذ مشروعًا ثانيًا فوقه**؛ اتبع `docs/TEAM_INTEGRATION_AR.md`.

**Windows PowerShell — لتجربة الحزمة مستقلة:**

```powershell
Copy-Item .env.example .env
# Edit .env: choose a strong JWT_SECRET and replace POSTGRES_PASSWORD with a strong password before shared deployment
docker compose up -d postgres
npm install
npx prisma validate
npx prisma generate
npx prisma migrate deploy
npm run db:seed
npm run typecheck
npm test
npm run dev
```

في `.env` تأكد أن كلمة مرور PostgreSQL في `DATABASE_URL` تطابق `POSTGRES_PASSWORD` (التكوين الافتراضي في المثال `qaryati_dev_only` مخصّص للتطوير المحلي فقط). إذا تغيّرت كلمة المرور بعد إنشاء Docker volume، فلن تتغيّر كلمة مرور مستخدم قاعدة البيانات تلقائيًا.

يفتح `http://localhost:3000/health` للصحة، و`http://localhost:3000/api/docs` لتوثيق Swagger/OpenAPI في بيئة التطوير. يُمكن استيراد وصف OpenAPI في أداة توثيق الفريق، بما فيها ApiDog إذا اعتمدها الفريق.

**تشغيل الحزمة كلها عبر Docker:**

```powershell
# Edit .env and set POSTGRES_PASSWORD and JWT_SECRET first
docker compose up --build -d
```

**تنبيه:** `Dockerfile` يستعمل `npm install` لأنه لا يوجد `package-lock.json` مؤكد في الحزمة (تعذّر الوصول إلى npm registry هنا). أول مرة يتوفر عندكم الإنترنت شغّلوا `npm install`، أضيفوا `package-lock.json` إلى Git، ثم غيّروا خطوة البناء إلى `npm ci` من أجل التكرارية. لا تلتزموا ملفات `.env` أو كلمات المرور في Git.

## 3. أمثلة سريعة — قراءة عامة

بعد `npm run db:seed` سيظهر في الطرفية `demoVillageId` و`demoSourceId`.

```bash
curl "http://localhost:3000/api/v1/sources?page=1&limit=10"
curl "http://localhost:3000/api/v1/villages/<demoVillageId>/populations?order=desc"
curl "http://localhost:3000/api/v1/villages/<demoVillageId>/populations/summary"
```

بيانات الـSeed **تجريبية ومختلقة تمامًا** ولا تمثل أي قرية أو تعداد رسمي.

## 4. الكتابة والمصادقة

`POST`/`PATCH`/`DELETE` محمية باستخدام `Authorization: Bearer <accessToken>`. يلزم وجود مستخدم فعلي `User` بنشاط `isActive=true`. يفحص الحارس صلاحية توقيع JWT بتقنية `HS256`، و`iss` و`aud` ووقت الانتهاء، ثم يأخذ الدور من قاعدة البيانات، لا من محتوى التوكن؛ الوصول مرفوض افتراضيًا.

الطالب الثالث مسؤول عن إنشاء المستخدمين، Hashing، تسجيل الدخول، إصدار JWT، سياسات إدارة الحسابات وRBAC الشامل. هذا المشروع يحتوي **فقط على آلية تحقق دنيا لتأمين Endpoints الخاصة بالطالب الثاني**. اتفقوا على أسماء `JWT_SECRET` و`JWT_ISSUER` و`JWT_AUDIENCE` وclaim `sub = User.id (UUID)` قبل الدمج. إذا اختار الطالب الثالث RS256/OAuth فاستبدل هذا الحارس مع الحفاظ على الدور وإدارة الهوية من قاعدة البيانات.

للتجربة قبل توفر Auth الرسمي، اكتبوا اختبارات بالـGuard override بدل إنشاء توكنات/حسابات صورية مكشوفة في الإنتاج.

## 5. طريقة عمل الـData Quality

- كل PopulationRecord يحمل `villageId`, `referenceYear`, `population >= 0`, `sourceId` إلزامي.
- المفتاح المركّب `(villageId, referenceYear, sourceId)` فريد؛ يسمح بمصدرين مختلفين في نفس السنة، لكنه يمنع نسختين لنفس المصدر والسنة.
- عند التعارض (`population` مختلف لنفس القرية/السنة) يُصبح السجل الجديد `DISPUTED` وتتغيّر حالات السجلات المعارضة إلى `DISPUTED` ويُزال تحققها السابق وتُسجَّل العملية في `AuditLog`.
- التحقق `VERIFY` ممنوع حتى يُحلّ التضارب (مثلاً بأرشفة السجل الخاطئ بعد مراجعة المصدر). التحقق لـReviewer/Admin فقط.
- `DELETE` يعني **Archive** لا حذفًا فعليًا؛ يحتفظ بالإسناد والسجل السابق.
- لا تُقبل تواريخ مستقبلية في الخدمة، ولا أعداد سالبة، ولا مصدر غير موجود أو غير فعّال.
- جميع عمليات الكتابة الخاصة بالسكان تستخدم PostgreSQL Serializable Transactions مع Retry محدود لأخطاء التعارض العابر، كي يُقلّل خطر السباقات عند التحديث المتزامن.
- تُنشأ أحداث التدقيق في نفس Transaction مع كتابة السجل؛ للطالب الخامس توسيع بنية Audit/Tracing لاحقًا.

## 6. الملفات المهمة للقراءة بالترتيب

1. `docs/DATABASE_DESIGN_AR.md` — تحليل الجداول، المفاتيح والعلاقات وتبرير القيود والفهارس.
2. `docs/API_AND_DATA_QUALITY_AR.md` — كل Endpoint مع الحالات، شروط البيانات وحل التعارض.
3. `docs/TEAM_INTEGRATION_AR.md` — حدود كل طالب وخطة دمج الشغل في GitHub.
4. `docs/TEST_AND_REVIEW_AR.md` — خطة فحص عملي وحالات نجاح/فشل وتجهيز النقاش.
5. `docs/adr/` — القرارات الهندسية المطلوبة بالمادة.

## 7. الحدود والتسليم

- الـFrontend خارج المطلوب الإلزامي.
- هذا المشروع لا ينفذ كل الـModules الخاصة بباقي الطلاب؛ النموذج المشترك فقط موجود لها.
- دليل الأداء التفصيلي k6 + النشر النهائي يخص الطالب الخامس مع مساهمة الطالب الثاني في Indexing وQuery design.
- القاعدة قد تتطور عند اتفاق الفريق حول حالات الترجمة، جغرافيا القرى، أدوار المستخدمين، والتحقق متعدد المراجع.
- راجع Migration SQL في بيئة منفصلة قبل تطبيقه على قاعدة الفريق؛ لا تشغّل `prisma migrate reset` على بيانات مشتركة أو إنتاجية.

## 8. Postman Collection

استورد `docs/Qaryati_Student2.postman_collection.json` وعدّل Collection Variables: `baseUrl`, `villageId`, `sourceId`, `recordId`, `accessToken`. أرقام السكان في أمثلة Postman افتراضية للتجربة فقط.
