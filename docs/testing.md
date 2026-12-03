# Testing & Quality Assurance

> **Qaryati Platform — Backend**  
> Scope: integrated NestJS application, PostgreSQL persistence, Prisma schema and migrations, API security, and operational verification.  
> Evidence: `docs/student5-testing-report.md` and the final local verification on **3 December 2026**.

## 1. Purpose and Scope

Quality assurance for Qaryati aims to verify that the integrated backend builds correctly, applies its database migrations, enforces API access rules, persists and audits data changes, and behaves as expected through its HTTP interfaces. The test strategy combines isolated unit tests, a separately enabled PostgreSQL integration test, end-to-end (E2E) suites, static checks, Docker smoke checks, and performance testing.

This document records **observed results**, not a guarantee that the application is free of all defects. Detailed endpoint documentation is available in [API Documentation](api.md); the overall design is described in [System Architecture](architecture.md).

## 2. Test Strategy

```mermaid
flowchart TD
    A[Source code and configuration] --> B[Static checks and build]
    A --> C[Unit tests]
    A --> D[Isolated PostgreSQL integration]
    A --> E[End-to-end HTTP tests]
    B --> F[Release confidence]
    C --> F
    D --> F
    E --> F
    F --> G[Docker and operational smoke checks]
    G --> H[Deployment readiness review]
```

| Layer | Tools / method | Primary focus |
| --- | --- | --- |
| Static validation | TypeScript, Prisma CLI | Compile-time correctness and schema validation |
| Linting | `oxlint` | Code quality and potential issues |
| Unit | Jest | Services, utilities, middleware and isolated behavior |
| Database integration | Jest + temporary PostgreSQL database | Real database and transactional behavior |
| End-to-end | Jest + Supertest | HTTP routes, authorization, persistence and complete request flows |
| Operational smoke | Docker Compose + HTTP checks | Container startup, health, migrations, authentication and logs |
| Performance | k6 | Read/write workloads; detailed measurements are documented separately |

## 3. Verified Test Results

### 3.1 Final local results

| Check | Observed result | Notes |
| --- | --- | --- |
| TypeScript type checking | **Passed** | Final `npx.cmd tsc --noEmit --project tsconfig.build.json` run produced no errors |
| Unit tests | **101 passed, 1 skipped** | The database integration test is deliberately disabled during the default unit run |
| PostgreSQL integration | **1 passed** | Executed separately with the isolated database runner |
| E2E tests | **130 passed / 130 total** | All **7** suites passed in the final local run on 3 December 2026 |
| Prisma migrations | **Applied successfully** | Missing local migrations were deployed before the final E2E rerun |
| TypeScript build | **Passed** | Recorded in the existing testing report |
| Lint | **0 errors, 9 existing warnings** | From the documented verification run; warnings should be reviewed separately |
| Docker startup and smoke verification | **Passed** | Recorded in `student5-testing-report.md` |

The verified executions contain **232 passing test cases** in total: 101 unit, 1 explicitly enabled database integration, and 130 E2E. The 1 skipped database test in the default Jest run is not an additional passing test; it is the same database integration suite exercised separately.

### 3.2 End-to-end suites

The final Windows PowerShell run used:

```powershell
npm.cmd run test:e2e -- --runInBand
```

Its output confirmed the following seven passing suites:

| Suite | Result |
| --- | --- |
| `test/audit.e2e-spec.ts` | Passed |
| `test/villages.e2e-spec.ts` | Passed |
| `test/village-content.e2e-spec.ts` | Passed |
| `test/auth.e2e-spec.ts` | Passed |
| `test/users.e2e-spec.ts` | Passed |
| `test/app.e2e-spec.ts` | Passed |
| `test/auth-rate-limit.e2e-spec.ts` | Passed |
| **Total** | **7 suites; 130 tests passed** |

The final E2E run completed without failing suites or failing tests.

## 4. How to Run the Checks

> Run these commands from the repository root. The examples use **Windows PowerShell**. Ensure the configured local PostgreSQL service is available for database-dependent checks. Never commit `.env` or print credentials and JWT secrets in a shared test log.

### 4.1 Install and validate

```powershell
npm.cmd ci
npx.cmd prisma validate
npm.cmd run prisma:generate
npx.cmd tsc --noEmit --project tsconfig.build.json
npm.cmd run build
npm.cmd run lint
```

`npm ci` restores the dependency versions from the lockfile. `prisma validate` checks the schema; `prisma:generate` regenerates the Prisma client. The TypeScript command checks types without emitting files, while `build` creates a compiled backend. Lint warnings must be reviewed even if the lint command exits successfully.

### 4.2 Unit tests

```powershell
npm.cmd test -- --runInBand
```

The default run excludes the real-database integration suite unless the integration flag is enabled. The documented result was **101 passed, 1 skipped**.

### 4.3 Isolated PostgreSQL integration and E2E testing

```powershell
node --env-file=.env scripts/test-isolated-db.cjs
```

The repository's isolated runner provisions a dedicated `qaryati_test_*` database, deploys schema migrations, and runs database-dependent checks against it. The report records **1 PostgreSQL integration test** and **130 E2E tests** passing through this approach. The local PostgreSQL role needs sufficient permission to create a test database. **The runner retains its generated test database for inspection**, so remove old test databases manually only when they are no longer needed and you have verified the correct target.

To run E2E independently with the currently configured test setup:

```powershell
npm.cmd run test:e2e -- --runInBand
```

**Caution:** Verify which database the active test environment targets before running independent E2E tests. A test suite may create, modify, or delete records. Prefer the isolated runner for repeatable database-backed verification.

### 4.4 Schema and migration status

```powershell
npx.cmd prisma migrate status
```

When a development database has pending committed migrations, apply them with:

```powershell
npx.cmd prisma migrate deploy
```

`migrate deploy` applies existing migrations; it does not author new ones. Review `DATABASE_URL` configuration before running database commands, especially outside a disposable local environment.

## 5. Coverage by Functional Area

The existing verification report identifies tests for the following behaviors:

| Area | Documented scenarios |
| --- | --- |
| Authentication | Registration, login, bearer-token authentication and identity retrieval |
| Authorization | Administrative and viewer restrictions, including `401` and `403` responses |
| Villages | Create, search, retrieve, update, delete, duplicate handling and pagination |
| Village content | Domain content workflows exercised by `village-content.e2e-spec.ts` |
| Audit logging | Actor attribution, request IDs, snapshots, access restrictions and pagination |
| Transaction integrity | Rollback when the audit insert fails |
| API protection | Authentication rate-limit E2E coverage |
| HTTP observability | Log levels, structured fields, redaction, request context and single-log behavior |
| Database persistence | Real PostgreSQL verification and migration-based setup |

For individual assertions and edge cases, consult the corresponding files under `test/` and `src/**/*.spec.ts`; this table summarizes reported coverage rather than claiming exhaustive field-by-field coverage.

## 6. Database Isolation and Migration Safety

The isolated runner is the preferred approach for integration and E2E verification because it reduces the risk of test data affecting a developer's normal database. The report states that the runner:

1. Creates a uniquely named local PostgreSQL test database (`qaryati_test_*`).
2. Applies the checked-in Prisma migrations.
3. Enables the database integration suite using `RUN_DB_INTEGRATION=1`.
4. Runs database-backed tests and preserves the test database for optional inspection.

The student testing report recorded three successful migrations in its specific Docker and isolated-database verification snapshot. Migration counts may change as the repository evolves; use `prisma migrate status` to establish the current state rather than treating that historic count as permanent.

In the final project verification, an initial E2E run had two failing village-delete cases caused by missing local migrations. After the pending migrations were deployed, the E2E rerun passed **130/130**. This is a useful example of why the application schema and the actual database migration state must remain aligned.

## 7. Security and Audit Validation

Security-related checks recorded in the testing report include:

- Anonymous access to the audit API rejected with `401 Unauthorized`.
- Viewer access to administrator-only audit data rejected with `403 Forbidden`.
- Administrator audit retrieval returned records with the expected actor, request IDs, and before/after village snapshots.
- Viewer village creation was rejected with `403 Forbidden`.
- Authentication and request-context behavior were exercised with real HTTP requests.
- API request logs were checked for sensitive-value redaction; tested credentials and tokens were absent from the emitted JSON records.
- A database failure during audit insertion triggered transactional rollback in the tested scenario.

These checks validate important behaviors in the tested paths. They are not a substitute for a full security audit or penetration test.

## 8. Docker and Operational Smoke Checks

The existing report documents successful integrated Docker verification using a PostgreSQL 16 service and the compiled API. In that recorded run:

| Operational check | Verified outcome |
| --- | --- |
| Container build/startup | Integrated Compose services started successfully |
| Health checks | API and PostgreSQL reported healthy; one-shot migration task exited successfully |
| Migrations | Required migrations applied to the Docker database |
| Swagger/OpenAPI | `/api/docs` responded with HTTP 200 and exposed integrated routes |
| Auth flows | Administrator provisioning, registration, login and identity checks succeeded |
| Village operations | Administrator CRUD checks passed |
| Audit checks | Authorization and expected metadata/snapshots were verified |
| Structured logs | JSON logs included method, route, status, duration, severity and request ID |
| Persistence | Audit data remained available after the PostgreSQL container restart |

The Docker database was separate from the pre-existing local database. The Docker-only environment file was not included in the runtime image, according to the verification report.

See [Installation & Setup](setup.md) for stack startup commands and environment guidance.

## 9. Performance Testing

The project uses **k6** for performance checks of read and authenticated-write workloads. Performance measurements, scenarios, and interpretation belong in the dedicated [Performance Report](performance-report.md). Do not substitute test pass counts for latency, throughput, or scalability measurements; quantitative performance claims should cite the measured k6 results.

## 10. CI and Release Checks

The repository includes a backend CI workflow: [`.github/workflows/backend-ci.yml`](../.github/workflows/backend-ci.yml). The student testing report explicitly recorded that the **GitHub-hosted workflow was pending its first run at the time of that report**. Local checks passing does **not** by itself establish that GitHub Actions has run successfully.

Before a final release or academic submission, verify:

- The documentation matches the current source and Prisma schema.
- No secrets or private `.env` files are staged for commit.
- The final commit builds and runs the expected test suites.
- The GitHub Actions workflow status is checked independently.
- Swagger's generated route inventory agrees with the API reference.
- Database changes are represented by committed migrations.
- Any lint warnings or newly skipped tests are reviewed and explained.

## 11. Limitations and Follow-up

- A passing suite verifies only the exercised behavior; not every production failure mode is covered.
- The default Jest run intentionally skips the database integration test unless explicitly enabled.
- The documented lint run retained nine warnings, despite zero lint errors.
- The external geography lookup relies on a third-party service, whose availability and results can vary.
- The test report and local logs do not establish a successful cloud CI run; verify the workflow on GitHub.
- Performance conclusions require the separate k6 measurements.
- The final local E2E result is a point-in-time verification from **3 December 2026**; later code or migration changes require a new run.

## 12. References

- [Student 5 Testing Report](student5-testing-report.md) — original test evidence, isolated database behavior and Docker verification
- [Student 5 Implementation Report](student5-implementation-report.md) — audit, logging, request correlation and operational changes
- [Performance Report](performance-report.md) — k6 methodology and measured outcomes
- [Architecture Documentation](architecture.md) — system design and runtime layers
- [Database Documentation](database.md) — schema, relations and migrations
- [API Documentation](api.md) — endpoint reference and access requirements
- [Setup Guide](setup.md) — installation and local/Docker execution

---

**Verification summary:** 101 unit tests passed (1 intentionally skipped), 1 separately enabled PostgreSQL integration test passed, and 130 E2E tests passed across 7 suites. Type checking, schema/migration verification, and Docker smoke checks completed successfully in the documented environments.
