# خطة دمج عمل الطالب الثاني مع الفريق

## أولًا: لا تعمل على main مباشرة

الطالب الأول مسؤول عن تهيئة NestJS وموديول القرى، والطالب الثاني عن الـShared Database وPopulation/Sources. اجعل الحزمة الحالية مرجعًا وقابلًا للتجربة. عند وصول رابط GitHub، افحص النسخة الموجودة ثم انقل التغييرات **بشكل تدريجي** بدل نسخ المجلد كله فوق مستودع الفريق.

```bash
git clone <team-repository-url>
cd <repository>
git switch -c feature/student2-db-population-sources
```

## ثانيًا: عقد الاتصالات بين الطلاب

| مع الطالب | ما تحتاج الاتفاق عليه قبل الدمج |
|---|---|
| الأول | `AppModule` الأصلي، اسم مجلد Prisma، `Village`/`Governorate` IDs، Prefix `api/v1` ومن يتولى توحيد REST Errors |
| الثالث | `User` و`role`، نوع JWT (HS256 أو غيره)، Claims `sub`, `issuer`, `audience`؛ استبدل/ادمج `JwtAccessGuard` فقط بعد تأكيد العقد |
| الرابع | الحقول الإضافية للزراعة والمرافق، مراجع جغرافية، وسياسة الجوار والتخزين المؤقت للـExternal API |
| الخامس | `AuditLog`، Request ID، Docker Compose، k6/فحوص الأداء، عدم إضافة نظام سجل تدقيق ثانٍ |

## ثالثًا: خطوات الدمج العملية

1. فحص `schema.prisma` الموجود وتحديد الاختلافات بين أسماء الجداول والـIDs والـEnums.
2. مراجعة `docs/erd-full.mmd` مع الفريق، وثبّتوا نسخة مشتركة واحدة للـSchema.
3. انقل/وحّد الـModels والـRelations داخل Schema واحد. تجنب تكرار `PrismaService` أو `PrismaModule`.
4. لا تطبّق Baseline الحالي عميانيًا إن كانت قاعدة الفريق تحتوي migrations أو بيانات؛ أنشئ Migration **إضافية** بناءً على الوضع الحالي.
5. انقل `sources` و`populations` Module إلى `src` الحالي، واستوردهما مرة واحدة في `AppModule` الرئيسي.
6. عدّل Guards والـDTOs لاتباع Authentication/Error conventions المشتركة؛ التأكد من عدم فتح Endpoints الكتابة بلا حماية.
7. شغّل اختبارات وحدة + اختبارات تكامل على PostgreSQL + Swagger/OpenAPI + Performance smoke test.
8. Commit لملفات محدودة ثم PR موثق.

## مثال Commit Messages

```text
feat(db): model villages population provenance and relationships
feat(population): add audited population history and conflict workflow
feat(sources): add source catalog and deactivation policy
test(population): cover conflicting records and verification rules
docs(db): add ERD data quality and architecture decision records
```

## وصف Pull Request جاهز للاستخدام

**Title:** `feat(student2): PostgreSQL schema + Population & Sources APIs`

**Summary:** Shared relational schema + migrations; population history with source attribution; source management; conflict detection and review; audit hooks; API validation; documented architecture and ERD.

**Before merge:** database migration tested against clean PostgreSQL; existing team schema reviewed; auth adapter aligned with student 3; tests run; no `.env` or credentials committed.

**Tests:** `npx prisma validate`, `npx prisma migrate deploy`, `npm run typecheck`, `npm test`, manual Postman/API tests. Include actual command results in the PR; do **not** mark unchecked tests as passing.

## توزيع المسؤولية داخل Git

أنت Owner لـ`PopulationRecord`, `Source` والموديولات المقابلة، ومقترِح الـSchema الذي يخدم الجميع. باقي الجدوال لا تعتبر ملكك البرمجي بالكامل حتى يوافق عليها زملاؤك، وإلا ستحدث Pull Request conflicts.
