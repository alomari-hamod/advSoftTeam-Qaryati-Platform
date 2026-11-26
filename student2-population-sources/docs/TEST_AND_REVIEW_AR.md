# خطة الفحص والمراجعة — الطالب الثاني

## 1. أوامر التأكد

```bash
npm install
npx prisma validate
npx prisma generate
npx prisma migrate deploy
npm run db:seed
npm run typecheck
npm test
npm run build
```

هذه الأوامر مُعدة للتشغيل على جهازك. **لم تُنفَّذ npm/Prisma/DB tests على نسخة الحزمة أثناء إنشائها لأن وصول npm registry وقاعدة PostgreSQL لم يكونا متاحين**. نتجنب افتراض أن الأمر ناجح قبل التحقق في بيئة الطالب.

## 2. Test Matrix

| ID | الحالة | النتيجة المتوقعة |
|---|---|---|
| DB-01 | تطبيق Baseline على PostgreSQL نظيف | 14 جدولًا + 7 Enums + FK/Index/Check |
| DB-02 | Population سالب من SQL | PostgreSQL CHECK يرفض |
| DB-03 | قرية غير موجودة | 404 |
| DB-04 | مصدر غير موجود أو غير فعال | 400 |
| POP-01 | Add population with valid active source | 201 وPENDING وAuditLog |
| POP-02 | Add population = 0 | قبول السجل (قرية مهجّرة / بلا سكان) |
| POP-03 | Negative or decimal number | 400 |
| POP-04 | Future year | 400 |
| POP-05 | Duplicate same village + year + source | 409 |
| POP-06 | Two different sources report same figure | قبول سجلين مستقلين |
| POP-07 | Two different sources report different figures in same year | DISPUTED لكليهما + AuditLog |
| POP-08 | Verify while conflicting active figure exists | 409 |
| POP-09 | Archive one disputed entry and verify the other | archive 200 ثم verify 200 |
| POP-10 | Update verified record | التحقق يزول ويصير PENDING أو DISPUTED |
| POP-11 | Get listing with pagination and year filtering | meta صحيحة والنتائج مرتبة |
| POP-12 | Summary via raw SQL | Count/Min/Max صحيحة |
| SRC-01 | Add source with valid URL | 201 + AuditLog |
| SRC-02 | Add source with invalid URL | 400 |
| SRC-03 | Duplicate non-null reference code | 409 |
| SRC-04 | Deactivate source; use in new population | 400 للربط الجديد |
| SEC-01 | POST with no JWT | 401 |
| SEC-02 | POST with invalid/expired JWT | 401 |
| SEC-03 | POST with Viewer JWT | 403 |
| SEC-04 | POST with Editor JWT | 201 |
| SEC-05 | Verify with Editor JWT | 403 |
| SEC-06 | Verify with Reviewer JWT | 200 |
| AUD-01 | Create/update/verify/archive record | AuditLog actor, action, timestamp, before/after |
| CONC-01 | Concurrent writes same village/year with different figures | لا يتم السماح بتأكيد قيم متعارضة دون مراجعة |

## 3. Unit Tests موجودة

- `test/populations.service.spec.ts`: قبول 0، اكتشاف تعارض رقمين، سنة مستقبلية، رفض Verify أثناء التعارض.
- `test/sources.service.spec.ts`: تسجيل المصدر والتدقيق بنفس Transaction، رفض سنة مصدر مستقبلية، مصدر غير موجود.

**ما زال مطلوبًا في مستودع الفريق:** اختبارات تكامل حقيقية لقاعدة PostgreSQL (ليس Mock)، Testcontainers أو Postgres CI service، واختبار End-to-End للـAuthentication ورحلة معالجة التعارض. الطالب الخامس مسؤول أساسًا عن Performance Load Tests لكن على الطالب الثاني تجهيز بيانات قابلة للاختبار وفهارس مناسبة.

## 4. سيناريو إثبات أمام الدكتور

1. استعرض ERD والجداول والعلاقات مع توضيح `PopulationRecord (Village 1:N) (Source 1:N)`.
2. أنشئ مصدرًا جديدًا ثم سجلًا سكانيًا لسنة محددة.
3. أضف سجلًا ثانيًا لنفس القرية والسنة برقم مختلف ومصدر ثانٍ.
4. أظهر أن النظام احتفظ بالاثنين ولم يبدّل الرقم بصمت؛ الحالة DISPUTED.
5. حاول Verify قبل حل المشكلة وأظهر خطأ 409.
6. أرشف السجل الذي حُسم خطؤه ثم تحقق من الآخر بحساب Reviewer.
7. اعرض AuditLog لتوضيح من غيّر البيانات ومتى.
8. اعرض Population History ثم Summary باستخدام ORM وParameterized Raw SQL.
9. استعرض توثيق `/api/docs` وسبب استخدام Indexes وSerializability.

## 5. أسئلة محتملة وإجابات مختصرة

**لماذا بيانات السكان جدول مستقل؟** لأن الأعداد تتغير حسب السنة وتختلف باختلاف المصدر، ويجب حفظ التاريخ.

**لماذا sourceId ليس نص URL فقط؟** لأن المرجع كيان مستقل فيه عنوان وناشر ونوع وسنة ويُعاد استخدامه مع أكثر من سجل.

**لماذا UNIQUE(village,year,source) وليس UNIQUE(village,year)؟** حتى نحفظ أدلة متعددة ونكشف التعارض، بدلاً من فرض رقم واحد صامت.

**كيف نتعامل مع Concurrent Conflicts؟** Serializable transactions وإعادة محاولة محدودة عند `P2034`، ثم نرفع التعارض إلى حالة تحتاج مراجعة.

**كيف منعنا SQL Injection في Raw SQL؟** `prisma.$queryRaw` tagged template يمرر المعطيات كـParameters وليس Concatenation.

**هل Backend كامل جاهز للإنتاج؟** لا. موديول الطالب الثاني موثق ومجهز، لكن يحتاج تشغيل التحقق، دمج مصادقة الطالب الثالث، Audit/Deployment/Performance باقي الفريق.
