# advSoftTeam-Qaryati-Platform
Qaryati is a backend platform that organizes reliable information about Palestinian villages, including their history, location, population, heritage, and local economy. It provides structured REST APIs for managing and accessing this information.
## Student 3 – Authentication and Village Content

For implementation details, API endpoints, security decisions,
testing results, and integration notes, see the
[Student 3 Handoff Documentation](docs/student3-handoff.md).

## Student 5 operational quality

- [Architecture](docs/architecture.md)
- [Audit logging, request correlation, and CI](docs/student5-implementation-report.md)
- [Local verification and isolated PostgreSQL tests](docs/student5-testing-report.md)
- [k6 performance analysis](docs/performance-report.md)

## Run the integrated backend with Docker Compose

Start Docker Desktop in Linux-container mode. From the repository root, create a Docker-only environment file with random credentials. The generator refuses to overwrite an existing file.

```powershell
@'
const { writeFileSync } = require('node:fs');
const { randomBytes } = require('node:crypto');
writeFileSync('.env.docker.local', [
  'QARYATI_DOCKER_DB_PASSWORD=' + randomBytes(32).toString('hex'),
  'QARYATI_DOCKER_JWT_SECRET=' + randomBytes(48).toString('hex'),
  '',
].join('\n'), { flag: 'wx', mode: 0o600 });
'@ | node
$sid = [System.Security.Principal.WindowsIdentity]::GetCurrent().User.Value
icacls .env.docker.local /inheritance:r /grant:r ("*$($sid):(F)") '*S-1-5-18:(F)'
```

Use [.env.docker.example](.env.docker.example) as the variable reference. Keep the generated file private and reuse it with the same database volume.

```powershell
docker compose --env-file .env.docker.local up --build --detach --wait
docker compose --env-file .env.docker.local ps --all
```

Open Swagger at [localhost:3001/api/docs](http://localhost:3001/api/docs). The API uses `/api/v1`. Compose waits for its private PostgreSQL service, runs the Prisma migrations, and starts the API after they succeed.

To create the initial administrator, supply the credentials to the existing helper through the current shell. Choose a password of at least 12 characters.

```powershell
$env:ADMIN_EMAIL = Read-Host 'Administrator email'
$env:ADMIN_PASSWORD = [System.Net.NetworkCredential]::new('', (Read-Host 'Administrator password' -AsSecureString)).Password
try {
  docker compose --env-file .env.docker.local exec -T -e ADMIN_EMAIL -e ADMIN_PASSWORD api node scripts/create-admin.cjs
} finally {
  Remove-Item Env:ADMIN_EMAIL, Env:ADMIN_PASSWORD
}
```

Use `docker compose --env-file .env.docker.local logs api` to view the JSON application logs. Use `docker compose --env-file .env.docker.local down` to stop the stack and retain the database volume.

The Docker build and startup check passed. Both running services became healthy, all three migrations applied, and smoke checks passed for Swagger, authentication, village operations, audit access, and JSON request logging. [Implementation report](docs/student5-implementation-report.md#docker-deployment) · [Verification results](docs/student5-testing-report.md#docker-deployment-verification)
