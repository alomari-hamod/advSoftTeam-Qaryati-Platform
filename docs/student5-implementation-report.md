# Student 5 implementation report

The course PDF provides the requirements for operational quality, auditable updates, load testing, and architecture documentation. The Student 5 brief defines this branch’s scope. The implementation keeps the existing API shapes, login flow, and mutation permissions.

## Audit

| Operation | Record | Actor |
| --- | --- | --- |
| Village create, update, and delete | Public village fields and alias names before and/or after the change | Authenticated editor or administrator, as allowed by each existing endpoint |
| Self-registration | Initial role and active status | Newly registered account |
| User role and status updates | Previous and resulting role and active status | Active administrator |
| Existing source, population, and village content mutations | Existing module snapshots and action semantics | Existing module actor |

The new audit inserts use the same Prisma transaction as the mutation. Village update and delete take a row lock before reading the previous snapshot. The existing serializable account-update transaction protects account snapshots. PostgreSQL assigns the audit timestamp. The additive audit migration adds the `DELETE` action for hard-deleted villages.

Administrators can call `GET /api/v1/audit-logs?page=1&limit=20` with a bearer token. Results are ordered by timestamp and ID descending. The response contains `data` and `meta`, with a limit between 1 and 100. The list and count share a repeatable-read snapshot. Swagger exposes the API contract at `/api/docs`.

Account snapshots omit email, password, hash, and token fields. Village identity snapshots use the public representation. Existing audit rows and direct database operations can have nullable correlation IDs. Administrative bootstrap through `scripts/create-admin.cjs` and direct database edits sit outside HTTP audit coverage.

## Structured logging and request correlation

The compiled API uses Nest JSON output on process streams. Each HTTP middleware record includes the method, route template, status code, duration in milliseconds, aborted flag, and server-generated request ID. Successful responses use the log level, 4xx and aborted requests use warn, and 5xx responses use error. Unexpected exceptions retain the shared error response and are reflected in the request completion log through their 5xx status.

The request ID is returned in `X-Request-Id` and stored in audit records written during that request. Incoming correlation headers are treated as untrusted. Population requests retain their previous header-length validation. Request logs contain route templates and exclude request bodies, URL queries, authorization headers, exception messages, and database diagnostics. The application uses the JSON logger without additional environment variables.

## CI and configuration

The [Backend CI workflow](../.github/workflows/backend-ci.yml) verifies feature-branch, develop, and main pushes, pull requests, and manual runs. It installs the lockfile with `npm ci`, validates and generates Prisma, builds, lints, and runs Jest, PostgreSQL integration, and E2E tests. The PostgreSQL container and generated JWT signing secret are scoped to the test run. The workflow only performs verification. [GitHub PostgreSQL service documentation](https://docs.github.com/en/actions/tutorials/use-containerized-services/create-postgresql-service-containers)

For a local API, configure `DATABASE_URL` and `JWT_SECRET` using the project’s environment template. Apply the additive migration with `npm run db:migrate` and generate the client with `npm run prisma:generate` before starting the updated API. The audit migration was verified in isolated databases.

## Docker deployment

The root Compose stack builds the integrated NestJS application from `src/app.module.ts`. The Dockerfile uses Node.js 24 on Debian Bookworm, installs locked dependencies with `npm ci`, generates Prisma Client, and compiles the app. The API image carries the compiled app and production dependencies. The separate migration image retains the Prisma CLI. Both application images run as the non-root Node user. [Docker multi-stage build documentation](https://docs.docker.com/build/building/multi-stage/)

Compose starts PostgreSQL 16 with the `qaryati_docker` database and a project-scoped persistent volume. PostgreSQL is reachable on the Compose network. Its TCP health check gates the one-shot `prisma migrate deploy` service. The API waits for that service to exit successfully and uses a database-backed health check. The API is published at `127.0.0.1:3001`. [Compose startup order](https://docs.docker.com/compose/how-tos/startup-order/)

Docker reads database and JWT credentials from the Git-ignored `.env.docker.local` supplied with `--env-file`. The build context excludes dotenv files. The PostgreSQL password is generated as hexadecimal so it can be used in the database URL. The local installation on port 3000 uses its existing configuration. [Docker setup and bootstrap commands](../README.md#run-the-integrated-backend-with-docker-compose)

See the [testing report](student5-testing-report.md), [performance report](performance-report.md), and [ADRs](adr) for evidence and trade-offs.
