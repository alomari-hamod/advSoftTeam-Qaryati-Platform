# Student 5 testing report

| Check | Local result |
| --- | --- |
| Clean lockfile install | Passed with `npm ci --offline` in a temporary directory |
| Prisma validation and generation | Schema validated. Client generation passed in the clean temporary installation using local engine binaries. The running Windows API held the workspace engine DLL open, so workspace verification reused the compatible engine. |
| TypeScript build | Passed |
| Lint | 0 errors, 9 pre-existing warnings |
| Default Jest run | 101 passed, 1 database integration test gated |
| Isolated PostgreSQL migration deploy | All three migrations applied |
| Explicit PostgreSQL integration run | 1 passed |
| End-to-end | 130 passed across 7 suites |
| Compiled HTTP and Swagger smoke | Passed JSON request logging, correlation, query and unmatched-path redaction, and Swagger discovery for the audit endpoint |
| Git whitespace check | `git diff --check` passed |

The original skipped test is intentional. Its suite runs when `RUN_DB_INTEGRATION=1`. The isolated runner provisions a uniquely named `qaryati_test_*` database using a localhost connection, deploys migrations there, and enables the integration suite. Earlier checks used separate disposable schemas within the local PostgreSQL database. The final E2E and integration verification ran in a dedicated database. The runner preserves that database after execution for inspection.

The new tests cover log levels, redaction, single log emission, and request context, plus real bearer authentication, audit authorization, pagination, village and user snapshots, duplicate handling, and database rollback when an audit insert fails.

```sh
npm ci
npx --no-install prisma validate
npm run prisma:generate
npm run build
npm run lint
npm test -- --runInBand
node --env-file=.env scripts/test-isolated-db.cjs
```

The local PostgreSQL role needs permission to create a test database. The GitHub-hosted workflow is pending its first run.

## Docker deployment verification

After adding the root Docker configuration, the existing regression suite passed again. Jest reported 101 unit tests passed, the explicitly enabled PostgreSQL integration suite passed its one test, and all 130 E2E tests across seven suites passed. The database tests used a newly provisioned test database. Lint reported zero errors and the same nine existing warnings.

| Docker check | Observed result |
| --- | --- |
| Build and startup | Docker Desktop 4.101.0 and Compose v5.8.1 built both targets and started the integrated stack. The API ran on Node.js 24.23.0 and Prisma 6.19.0 as UID 1000. |
| Service health | PostgreSQL and API both reported healthy. The one-shot migration container exited with status 0. |
| Prisma migrations | All three migrations applied successfully to `qaryati_docker`. |
| PostgreSQL isolation and persistence | PostgreSQL 16.16 used the `qaryati-integrated_postgres_data` volume with no published host port. Audit records were still present after restarting the database container, and Swagger continued to respond. |
| Swagger | `/api/docs` returned HTTP 200. The OpenAPI JSON contained routes from every integrated domain. |
| Authentication | The existing bootstrap helper created a disposable administrator. Public registration, administrator and viewer login, and authenticated identity lookup passed. |
| Villages | Administrator create, search, retrieve, update, and delete passed. Viewer create returned 403. |
| Audit | Anonymous and viewer requests returned 401 and 403. The administrator retrieved a paginated list containing the expected actor, request IDs, and village before/after snapshots. |
| Structured logging | The API emitted JSON request records with method, route, status, duration, severity, and matching request IDs. The tested account credentials and tokens were absent from those records. The Docker-only dotenv file was absent from the runtime image. |

The smoke-test records were created in the Docker database. The pre-existing local database was outside the Compose stack.
