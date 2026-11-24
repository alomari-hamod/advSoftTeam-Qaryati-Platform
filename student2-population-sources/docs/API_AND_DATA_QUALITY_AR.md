# Population & Sources — الـAPIs وجودة البيانات

## 1. مسؤوليتك الأساسية

`Source` مصدر مرجعي قابل لإعادة الاستخدام، و`PopulationRecord` سجل مرتبط بقرية وسنة وعدد سكان ومصدر. يجب ألا تستبدل الأرقام التاريخية عند وصول معلومات مختلفة. سياسة التصميم: **الاحتفاظ بالأدلة، توضيح حالتها، وترك القرار لمراجع مخوّل**.

## 2. Endpoints المتاحة

| Method | URI | الهدف | الصلاحية |
|---|---|---|---|
| `GET` | `/api/v1/sources` | قائمة المصادر + `page`, `limit`, `type`, `search` | عام |
| `GET` | `/api/v1/sources/:id` | تفاصيل مصدر | عام |
| `POST` | `/api/v1/sources` | إضافة مصدر موثق | `ADMIN`, `EDITOR` |
| `PATCH` | `/api/v1/sources/:id` | تعديل بيانات مصدر أو إلغاء تفعيله | `ADMIN`, `EDITOR` |
| `GET` | `/api/v1/villages/:villageId/populations` | التاريخ السكاني + `year`, `verifiedOnly`, `order`, `page`, `limit` | عام |
| `GET` | `/api/v1/villages/:villageId/populations/summary` | إحصاء سنة البداية والنهاية وعدد السجلات (`Raw SQL`) | عام |
| `GET` | `/api/v1/population-records/:id` | تفاصيل سجل مع المصدر | عام |
| `POST` | `/api/v1/villages/:villageId/populations` | إضافة إحصائية | `ADMIN`, `EDITOR` |
| `PATCH` | `/api/v1/population-records/:id` | تغيير سجل + إعادة التحقق لحالة معلقة/متنازع عليها | `ADMIN`, `EDITOR` |
| `PATCH` | `/api/v1/population-records/:id/verify` | مصادقة سجل بعد التأكد من عدم وجود تعارض رقمي | `ADMIN`, `REVIEWER` |
| `DELETE` | `/api/v1/population-records/:id` | أرشفة غير مدمرة لسجل | `ADMIN`, `EDITOR` |

## 3. أمثلة Requests

**إضافة مصدر (حساب محرر):**

```http
POST /api/v1/sources
Authorization: Bearer <accessToken>
Content-Type: application/json

{
  "title": "Official Census 2017",
  "publisher": "Example publisher",
  "type": "CENSUS",
  "publishedYear": 2017,
  "referenceCode": "EXAMPLE-2017",
  "url": "https://example.org/census"
}
```

**إضافة رقم سكان (أرقام تجريبية وليست حقائق):**

```http
POST /api/v1/villages/<villageUUID>/populations
Authorization: Bearer <accessToken>
Content-Type: application/json

{
  "referenceYear": 2017,
  "population": 2250,
  "sourceId": "<sourceUUID>",
  "notes": "Demonstration only: see source for real figures"
}
```

**القائمة المصفحة:**

```json
{
  "data": [
    { "id": "...", "referenceYear": 2017, "population": 2250, "status": "PENDING", "source": { "id": "...", "title": "Official Census 2017" } }
  ],
  "meta": { "page": 1, "limit": 20, "total": 1, "totalPages": 1 }
}
```

## 4. Data Quality Rules

| الحالة | التصرف |
|---|---|
| عدد سكان سالب، ليس integer، أو أكبر من حد PostgreSQL المقصود | `400 Bad Request` بواسطة DTO + CHECK |
| سنة قبل 1500 أو بعد السنة الجارية | `400` |
| قرية غير موجودة | `404` |
| مصدر غير موجود أو معطل | `400` |
| إعادة إدخال نفس (قرية، سنة، مصدر) | `409 Conflict` عبر Unique constraint |
| رقمان مختلفان لنفس القرية والسنة من مصدرين | حفظهما، وتعليم الاثنين `DISPUTED` وتسجيل Audit |
| تعديل سجل `VERIFIED` | إعادة `PENDING` أو `DISPUTED` حسب وجود تعارض، ومسح بيانات التحقق القديمة وتسجيل Audit |
| محاولة verify مع تعارض رقمي حي | `409` حتى يعالج المراجع المشكلة |
| حذف سجل تاريخي | Archive (`archivedAt`) فقط؛ لا فقدان لبيانات السجل |
| حذف/تعطيل مصدر مستخدم | لا حذف فعلي للمصدر؛ تعطيل منطقي `isActive=false` لا يزيل الروابط |
| أرقام متطابقة من مصدرين | سجلات مستقلة مع مصادرها، غير متعارضة رقميًا، وتظل `PENDING` لحين تحقق المختص |
| سجلات بلا مصدر | مرفوضة؛ المصدر إلزامي |

### ملاحظة حول الاختلاف الدلالي

التحقق العددي لا يساوي التحقق التاريخي. عدم تعارض قيمتين لا يعني تلقائيًا أن المصدر موثوق؛ يجب أن يراجع الإنسان المرجع. وإذا اختلفت سنة الإحصاء، فهي **ليست** تعارضًا لنفس السنة. تستطيع سياسات الفريق مستقبلًا إضافة `estimated`, `sourcePage`, `reviewNotes` حسب متطلبات الدكتور والوقت.

## 5. Status Lifecycle

```mermaid
stateDiagram-v2
  [*] --> PENDING: create with no contradiction
  [*] --> DISPUTED: create with contradictory figure
  PENDING --> VERIFIED: reviewer approval
  PENDING --> DISPUTED: competing evidence arrives
  VERIFIED --> DISPUTED: competing evidence arrives
  VERIFIED --> PENDING: approved figure edited
  DISPUTED --> PENDING: revision resolves disagreement
  DISPUTED --> VERIFIED: verification after conflict removed
```

`REJECTED` موجود في الـSchema لتوسّع مستقبلي، لكنه **لا يملك Endpoint أو Workflow منفذًا حتى الآن**؛ لا تعرضه كميزة مكتملة أمام الدكتور.

## 6. Security Boundaries

المصادقة تتم قبل قواعد السماح بالكتابة. الحارس يتحقق من JWT السليم `HS256`, `issuer`, `audience`, انتهاء الصلاحية، ثم يجلب `User.role` و`isActive` من قاعدة البيانات ويمنع الطلب إذا كان الحساب غير موجود أو غير فعال. لا يعتمد على دور داخل JWT. إصدار JWT والتحقق الشامل من الحسابات مسؤولية الطالب الثالث.

## 7. REST Conventions

- `200` للقراءة والتعديل والأرشفة؛ `201` لإنشاء السجل افتراضيًا في NestJS.
- `400` لمدخلات فاسدة؛ `401` للتوكن المفقود/غير الصالح؛ `403` لقلة الصلاحيات؛ `404` للمورد غير الموجود؛ `409` للتكرار/التعارض.
- خطأ موحّد: `{ "error": { "code": "...", "message": "...", "details": [...], "requestId": "...", "path": "...", "timestamp": "..." } }`.
- Pagination: `page >= 1`, `limit <= 100`. ترتيب التاريخ الافتراضي تنازلي.
- مصدر البيانات لا يتكرر في كل Population Record؛ `include: {source: ...}` يرجع وصفًا مناسبًا فقط.

## 8. التزام مهم بالمادة

المواصفات تطلب مصدرًا للسجلات السكانية وإمكانية استرجاع تاريخ السكان، إضافة إلى سياسة Validation/Consistency. كما تطلب Authentication/Authorization، ORM ومعه حالات Raw SQL، وتوثيق APIs. تنفيذ هذه المتطلبات موجود على مستوى الموديول، باستثناء الحاجة إلى ربط وتوافق Auth مع الطالب الثالث والاختبارات التشغيلية على PostgreSQL.
