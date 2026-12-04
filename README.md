# InsureCore

InsureCore is a synthetic insurance operations workspace for quote rating, policy issuance, claims and settlement. The local stack uses Next.js, Express, PostgreSQL, two FastAPI services, Redis/BullMQ, a document worker, SeaweedFS S3 and Caddy. SeaweedFS is a free, open source substitute for the unavailable MinIO image; evaluator approval is still required for this equivalent-provider substitution.

## Evaluator verification — 3 December 2026

- **Verified baseline:** [GitHub Actions run 46959203038](https://github.com/Naik1437/InsureCore/actions/runs/46959203038) passed on commit `0eb86c1`.
- **Current checks:** [GitHub Actions](https://github.com/Naik1437/InsureCore/actions).
- [Security scan run 46959203040](https://github.com/Naik1437/InsureCore/actions/runs/46959203040) also passed, including dependency/configuration and history secret scanning.
- Quality verification passed Python engine tests, dependency audits, web tests, isolated Docker startup, least-privilege database roles, synthetic SMS worker delivery, API coverage and browser cases.
- Local evidence includes the six role workspaces, persisted insurance lifecycle, encrypted restore comparison across 15 tables and five controlled incident drills. See [verification evidence](docs/VERIFICATION.md) and [project status](PROJECT_STATUS.md).
- The repository is public and main is protected. A free hosted portfolio demo is now live (see below); genuine independent approval, external financial/identity/SMS delivery and evaluator approval of the object-storage substitution are not established. CI verification is not a claim of full assessment acceptance.

## Free hosted deployment configuration

- **Live application:** [InsureCore on Render](https://insurecore-portfolio-demo.onrender.com/)
- **API readiness:** [Ready endpoint](https://insurecore-portfolio-demo.onrender.com/api/ready)
- **API documentation:** [Swagger UI](https://insurecore-portfolio-demo.onrender.com/api/docs/)
- **Hosting verification (4 December 2026):** Render reported the free service live at revision [`678241e`](https://github.com/Naik1437/InsureCore/commit/678241ecdc163aa4450e9a76c5180da12f041fe4). [Quality CI](https://github.com/Naik1437/InsureCore/actions/runs/47287157394) and [security scan](https://github.com/Naik1437/InsureCore/actions/runs/47287157452) passed for that revision.
- **Continuous deployment:** Render tracks `main` with **After CI Checks Pass** enabled. The initial hosted deployment was verified; a subsequent GitHub-triggered deployment must be verified separately. Free-tier services may sleep when idle.

The repository includes [Dockerfile.render](Dockerfile.render) and [the Render launcher](deploy/render-start.sh). The single HTTPS web service runs Next.js, Express, the two FastAPI engines, Redis/BullMQ and the evidence worker. The local Docker Compose setup remains unchanged. Hosted Postgres uses an isolated Neon database with distinct migrator, application and worker logins, and the private evidence bucket uses Neon S3-compatible storage with a scoped credential. SQL records and objects remain external to the Render container. Redis itself is ephemeral; the document worker recovers queued document IDs from PostgreSQL on restart. The deployment is a synthetic portfolio environment, not production insurance infrastructure. Use Render Free and Neon Free, allowing idle suspension and provider quota limits. Hosted credentials are injected by Render and must not be committed. Use the live application and readiness endpoints above to confirm availability before each demonstration.

### Render configuration

Use the repository root as Docker context, `Dockerfile.render`, the `main` branch and a Free Web Service. Add `DATABASE_URL`, `MIGRATION_DATABASE_URL`, `WORKER_DATABASE_URL`, `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`, `JWT_SECRET`, `REFRESH_SECRET`, `PAYMENT_WEBHOOK_SECRET`, `METRICS_TOKEN`, `DEMO_MODE=true`, and a generated `DEMO_PASSWORD` as runtime environment variables. Use `/api/ready` for readiness. Render supplies the public origin and port. Seeded emails are synthetic; share the generated hosted demo password privately with reviewers, not in GitHub. 

## Start locally

Install Docker Desktop with Linux containers on Windows, or Docker Engine and the Compose plugin on Linux. Allow at least 4 GB for Docker builds. Make ports 3172, 8172 and 8173 available. Linux startup also uses OpenSSL to generate secrets.

Run from the project directory.

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\start.ps1
```

```sh
sh scripts/start.sh
```

The script creates a local .env with independent random secrets on first run and starts the stack. The migration service runs before the API starts and seeds the six demo users and three insurance products when DEMO_MODE=true. Use the application workflows to create synthetic transactions. To rebuild and restart with the existing configuration, run `docker compose up --build --wait`. To stop the stack while retaining named volumes, run `docker compose down`.

| Service | Local URL once started |
|---|---|
| Application | http://localhost:3172 |
| API liveness | http://localhost:3172/api/health |
| API readiness | http://localhost:3172/api/ready |
| API Swagger | http://localhost:3172/api/docs/ |
| API OpenAPI | http://localhost:3172/api/openapi.json |
| Premium FastAPI | http://localhost:8172/docs |
| Claims Analytics FastAPI | http://localhost:8173/docs |

### Demo accounts

All six local accounts use the local seed's synthetic demo password. Obtain it from your local seed configuration and keep passwords private; hosted demo credentials are supplied separately.

| Role | Email |
|---|---|
| Policyholder | policyholder@insurecore.test |
| Agent | agent@insurecore.test |
| Underwriter | underwriter@insurecore.test |
| Claims officer | claims@insurecore.test |
| Finance officer | finance@insurecore.test |
| Administrator | admin@insurecore.test |

## Tests

```sh
npm --prefix api ci
npm --prefix web ci
python -m pip install -r python/requirements.txt
python -m pytest python -q
npm --prefix web test
npm --prefix api test
cd web
npx playwright install chromium
npm run e2e
```

Start the stack before running the API and browser suites. Use a dedicated demo database for tests. The API test creates records with unique incident references and checks stored state through the API. The browser suite checks navigation and controls for all six roles and saves overview screenshots in its test output directory. Import the Postman collection under docs and select the appropriate demo account for each operation. Postman uses the same cookie jar as requests to its configured localhost base. Replace record variables with IDs returned by prior requests.

Two suites can run without project dependencies using `python python/test_engine.py` and `node --test api/test/evidence.test.mjs`.

## Design and coverage

See [architecture](docs/ARCHITECTURE.md), [operations and incident recovery](docs/OPERATIONS.md), [demo recording walkthrough](docs/DEMO.md), [assessment matrix](ASSESSMENT_MATRIX.md) and [test evidence](docs/VERIFICATION.md).

Settlement uses a local payment sandbox, HMAC-signed callback, timestamp window and idempotent event storage; it does not contact a financial provider. Identity validation is an explicit synthetic-reference mock. SMS is recorded to synthetic sandbox destinations with bounded retries. For email capture, set SMTP_HOST=mailpit and run `docker compose --profile mail up --build --wait`; Mailpit captures messages at http://localhost:3173. Agent-requested endorsements require underwriter approval and apply policy term changes transactionally. Evidence checks verify allowed file signatures only. No external deployment or hosted release is performed in this phase. Dependency lockfiles are committed and npm audits report zero vulnerabilities. See [integration contracts](docs/INTEGRATIONS.md) and [verification evidence](docs/VERIFICATION.md).
