# Student 3 – Implementation and Handoff

## 1. Project Information

- Project: Qaryati – Palestinian Villages Knowledge Platform
- Course: Advanced Software Engineering
- Feature branch: `feature/student3-auth`
- Integration target: `develop`

## 2. Implemented Responsibilities

### Authentication and Authorization

- User registration and login.
- Password hashing using bcrypt with 12 salt rounds.
- JWT access tokens using HS256 with a 15-minute expiration.
- Passport JWT strategy.
- JWT authentication guard.
- Role-based access control (RBAC).
- Database-backed account status and role validation.
- Current authenticated user endpoint.
- Login and registration rate limiting.
- Environment variable validation.
- Safe user responses excluding password hashes.

### User Management

- Administrator-only user listing and retrieval.
- Role management.
- Account activation and deactivation.
- Prevention of administrator self-demotion and self-deactivation.
- Serializable transactions and retry handling for concurrent account modifications.

### History

- Village historical overview retrieval and updates.
- Historical event creation, retrieval, updating and deletion.
- Historical timeline ordering and year filtering.
- Optional source references.
- Pagination and validation.

### Heritage

- Heritage item creation, retrieval, updating and deletion.
- Heritage category filtering.
- Support for traditional crafts, food, agricultural heritage and customs.
- Optional source references.
- Pagination and validation.

### Landmarks

- Landmark creation, retrieval, updating and deletion.
- Landmark type filtering.
- Geographic coordinate validation.
- Optional source references.
- Pagination and validation.

## 3. API Endpoints

All endpoints use the `/api/v1` prefix.

### Authentication

| Method | Endpoint | Access |
|---|---|---|
| POST | /auth/register | Public |
| POST | /auth/login | Public |
| GET | /auth/me | Authenticated |

### User Management

| Method | Endpoint | Access |
|---|---|---|
| GET | /users | ADMIN |
| GET | /users/:id | ADMIN |
| PATCH | /users/:id/role | ADMIN |
| PATCH | /users/:id/status | ADMIN |

### History

| Method | Endpoint | Access |
|---|---|---|
| GET | /villages/:villageId/history | Public |
| PATCH | /villages/:villageId/history | ADMIN, EDITOR |
| GET | /villages/:villageId/historical-events | Public |
| POST | /villages/:villageId/historical-events | ADMIN, EDITOR |
| GET | /historical-events/:id | Public |
| PATCH | /historical-events/:id | ADMIN, EDITOR |
| DELETE | /historical-events/:id | ADMIN |

### Heritage

| Method | Endpoint | Access |
|---|---|---|
| GET | /villages/:villageId/heritage | Public |
| POST | /villages/:villageId/heritage | ADMIN, EDITOR |
| GET | /heritage-items/:id | Public |
| PATCH | /heritage-items/:id | ADMIN, EDITOR |
| DELETE | /heritage-items/:id | ADMIN |

### Landmarks

| Method | Endpoint | Access |
|---|---|---|
| GET | /villages/:villageId/landmarks | Public |
| POST | /villages/:villageId/landmarks | ADMIN, EDITOR |
| GET | /landmarks/:id | Public |
| PATCH | /landmarks/:id | ADMIN, EDITOR |
| DELETE | /landmarks/:id | ADMIN |

Total implemented endpoints: 24.

## 4. Security Decisions

- Public registration always assigns the VIEWER role.
- Password hashes are never returned by the implemented user APIs.
- JWT signatures, expiration, issuer and audience are validated.
- Current account roles and activation status are retrieved from the database.
- Registration is limited to five requests per minute per IP.
- Login is limited to ten requests per minute per IP.
- Administrative account modifications use serializable transactions.
- Content write operations require appropriate roles.
- Historical, heritage and landmark write operations generate audit records.
- Sensitive environment variables must not be committed.

## 5. Database Integration

The implementation reuses the existing PrismaService and database models.

Models used:

- User
- Village
- HistoricalEvent
- HeritageItem
- Landmark
- Source
- AuditLog

No database schema changes or additional migrations were required.

## 6. Environment Configuration

Copy `.env.example` to `.env` and configure:

- NODE_ENV
- PORT
- DATABASE_URL
- JWT_SECRET
- JWT_ISSUER
- JWT_AUDIENCE

JWT_SECRET must be at least 32 characters and must not contain the provided placeholder value.

The example database port is 5433. Adjust it according to the local PostgreSQL configuration.

Generate a secure local JWT secret using:

`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`

## 7. Setup and Execution

Run the following commands from the backend directory:

- `npm ci`
- `npx prisma generate`
- `npx prisma migrate deploy`
- `npm run start:dev`

On Windows PowerShell, use `npm.cmd` and `npx.cmd` if required.

Swagger documentation:

`http://localhost:3000/api/docs`

## 8. Testing

| Test suite | Passed |
|---|---:|
| Existing unit tests | 71 |
| Existing E2E tests | 21 |
| Authentication E2E tests | 19 |
| User management E2E tests | 15 |
| Village content E2E tests | 67 |
| Authentication rate limit E2E tests | 4 |
| Total | 197 |

- Failed tests: 0
- Existing skipped tests: 1
- New E2E tests: 105
- Total E2E tests: 126

Additional verification completed:

- Prisma schema validation.
- Database migration status.
- TypeScript compilation.
- Production build.
- Dependency lock file compatibility.
- Git diff whitespace validation.

The concurrent administrator test may produce an expected Prisma write-conflict log while the transaction retry mechanism handles the conflict.

## 9. Known Limitations and Integration Notes

- Access tokens expire after 15 minutes. Refresh tokens and server-side logout are not implemented.
- Deactivated accounts cannot authenticate. Previously issued, unexpired tokens may become usable again after account reactivation.
- Rate limiting uses in-memory storage. Distributed deployments require shared storage and appropriate proxy configuration.
- Historical overview does not have a dedicated source reference in the current database schema.
- Content deletion is currently a hard delete recorded using the existing ARCHIVE audit action. A dedicated deletion or soft-deletion policy requires team agreement.
- User management auditing and request-ID propagation require coordination with the audit module owner.
- The administrator listing endpoint is currently unpaginated.
- Initial administrator provisioning requires a trusted database or deployment process.
- Previously reported npm dependency vulnerabilities require team-level review.
- JWT environment variables must be configured in deployment and CI environments.

## 10. Integration Status

The implementation has passed local compilation, build, database validation and all executed test suites.

The feature is ready for pull request submission and team review before integration into `develop`.