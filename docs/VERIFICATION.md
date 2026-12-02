# Verification evidence

## Initial restricted-session findings (superseded by the approved runtime run below)

| Command or inspection | Result |
|---|---|
| DOCX XML extraction | Read document body, tables and included header/footer text. Extracted in ASSESSMENT_SOURCE.txt. |
| python python/test_engine.py | PASS. 5 tests. 10,000 asserted Decimal calculations in 0.0116 s. |
| node --test api/test/evidence.test.mjs | PASS. 2 tests covering allowed and rejected format signatures. |
| node --check for API .mjs files | PASS. JavaScript syntax checks. |
| python -m compileall -q python scripts | PASS. Python compilation. |
| docker compose --env-file .env.example config --quiet | PASS. Base, HTTPS overlay and Mailpit profile configuration parsing only. Docker Desktop gave a host config access warning. |
| docker compose --env-file .env.example up --build --wait | BLOCKED. Permission denied connecting to Docker API at npipe:////./pipe/docker_engine. |
| npm install in api and web | BLOCKED. npm registry requests returned EACCES with a workspace-local cache. |
| pip dependency installation | BLOCKED. No FastAPI versions were available to pip in this session. pytest was absent. |

| git add --all | BLOCKED. Permission denied creating .git/index.lock. |

## Runtime verification (2026-12-02)

| Command or inspection | Result |
|---|---|
| `docker compose --env-file .env up --build --wait` | PASS. Nine core services started; database, Redis, premium, analytics, web, API readiness and worker started. The Mailpit profile was then enabled; all ten containers are running and mailpit is healthy. |
| SeaweedFS S3 storage and rotation | PASS. The free Apache-2.0 S3-compatible SeaweedFS image ran in documented `mini` mode and created `insurecore-evidence`. Evidence upload/download passed after rotating both S3 keys. Old access key and old secret were independently rejected; storage/API keys match ignored `.env`. |
| `GET http://localhost:3172/api/ready` | PASS. `ready`; PostgreSQL, Redis, storage, premium and analytics all fulfilled. |
| `GET http://localhost:3172/` | PASS. HTTP 200; portal served. |
| Synthetic agent login | PASS. HTTP 200 and role `agent`. |
| API tests with `TEST_BASE_URL=http://proxy/api` | PASS. 3/3 tests, including full persisted quote/policy/claim/evidence lifecycle, structured endorsement approval, unauthorized/invalid boundaries, HMAC callback validation and replay, failed payout state, same-key replay, new-key retry, and concurrent idempotent settlement. |
| `pytest -q` in premium container | PASS. 8 tests. Pytest cache warnings were caused by the read-only non-root container filesystem; assertions passed. |
| Frontend Docker production build | PASS after upgrading Next.js dependency tree and adapting Zod/Vite config. Next compile, type checking and static page generation completed. |
| Frontend `npm test` | PASS. Vitest 5.1.2, 2/2 component tests. |
| `npm audit --audit-level=moderate` in API and web | PASS. Both locked dependency trees report 0 vulnerabilities. Nodemailer/Zod, PostCSS, Vitest and Zod upgrades were exercised by API/component tests and production build. |
| SMS and email sandbox delivery | PASS. PostgreSQL recorded 23 SMS deliveries to synthetic `sandbox:<UUID>` destinations; 23 notifications marked delivered by email; Mailpit reported 23 captured messages. |
| Credential and Git boundary | PASS. `.env` is gitignored and untracked; no `.env` value appears in `git status`. S3 access/secret and payment webhook secret are random and distinct. |
| Frontend browser tests/screenshots | Deferred to Prompt 2 as requested. |

The first API test invocation used its container-local default URL and failed with connection refused; rerunning with the compose proxy URL passed. The initial SeaweedFS health probe hit the S3 root (403 without a bucket), so the final setup uses `mini` mode and a master cluster-status probe. An initial SMS SQL ambiguity was isolated and fixed before delivery verification. The original npm advisories were resolved with compatible locked upgrades; both final audits report zero vulnerabilities.

## Final Prompt 4 checks (2026-12-02)

- Live home route returned HTTP 200. `GET /api/ready` returned `ready` with PostgreSQL, Redis, storage, premium, and analytics all fulfilled. All ten compose services remained running; no project service was restarted during this verification.
- Hosted quality runs 46858392605 and 46858377614 passed (Python 8, Vitest 2, API 4, Playwright 8); migration policy run 46858392701 passed. Post-merge main quality runs 46859499852 and 46860383847 passed (Python 8/8, Vitest 2/2, API 4/4, Playwright 8/8; pip-audit and npm audits passed). Targeted API checks cover cross-role denials and record ownership; the full OpenAPI/Postman endpoint reconciliation remains undone. Earlier quality failures identified test secret mismatch; CI now injects one synthetic callback key into stack startup and tests. PR #1 merged as `6ca9f21` at 2026-12-02 10:14 UTC. Branch protection and required reviewers are unavailable on the current private plan.
- Isolated encrypted restore: AES-256-GCM-authenticated temporary dump restored successfully to a disposable PostgreSQL 16 container; all 15 table row counts and sorted-row checksums matched. Evidence and counts: [restore drill](evidence/restore-drill-2026-12-02.md).
- Isolated BullMQ worker interruption: an active synthetic job recovered after the worker was killed; replacement processed once and duplicate `jobId` submission reused the existing job. Evidence: [worker drill](evidence/worker-recovery-2026-12-02.md). This does not assert exactly-once side effects for external systems.
- Still outstanding: production least-privilege database role split, worker outage test against the app's real document queue, focused accessibility/coverage evidence, direct cross-role API denial checks, and full OpenAPI/Postman endpoint reconciliation. The new API unit test verifies premium service connection failure returns generic 503; live premium interruption was not simulated. Branch protection and required review are unavailable on the current private-repository plan; repository privacy is unchanged. SeaweedFS substitution still requires evaluator approval.

Migration records in PostgreSQL: `001.sql`, `002_email_delivery.sql`, and `003_integrations_and_endorsements.sql`. Live database queries showed 10 signed provider events and 5 endorsement records after the lifecycle tests. All migrations, the API lifecycle, the evidence upload path, Mailpit and SMS records were observed against the live local database/services.

## Final implementation sprint (2026-12-02)

- Python rule service tests: 8/8 passed in a disposable container with the updated source mounted read-only. Decimal engine tests: 5/5 passed, including 10,000 asserted calculations. Rebuilt only the premium service; it is healthy and live `/rate` for version `2026.2` returned premium `3500.01`, multiplier `1.40`. Existing product `base_rate` remains the core configurable rate; rule JSON configures supported versions, risk factors and exclusions.
- Frontend Vitest: 4/4 passed, including oversized input rejection, accessible dialog naming, and loading/disabled controls. API tests: 6/6 passed against the live app, including actual document processor validation/idempotency and prior lifecycle authorization/financial cases.
- Actual worker drill: production `evidenceProcessor` ran against isolated Redis; worker interruption recovered, a synthetic object-store failure retried once, only one ready transition occurred, and duplicate job ID was reused. Disposable queue/container were removed. See [worker drill](evidence/worker-recovery-2026-12-02.md).
- Existing encrypted restore evidence remains 15/15 table counts and row-set checksums; scripts use `age` and require an independently protected identity/recipient.
- Final local check: home HTTP 200; API readiness `ready` with PostgreSQL, Redis, storage, premium and analytics fulfilled; all ten project services were running. External DB roles, full form/accessibility review, complete OpenAPI/Postman reconciliation and evaluator/deployment limitations remain. Previous hosted CI predates this sprint; the combined implementation push triggers one final workflow.

## Prompt 2 browser verification (2026-12-02)

| Check | Result |
|---|---|
| Live `GET /` and `/api/ready` | PASS after rebuilding only the web container; HTTP 200 and all reported API dependencies fulfilled. |
| Playwright role checks | PASS 6/6 individually: policyholder, agent, underwriter, claims, finance, administrator. Each navigated to its workspace and opened the expected workflow control/dialog. |
| End-to-end frontend lifecycle | PASS 1/1 after correcting native-select and row-scoped test locators: quote/premium, underwriting decision, policy issue, claim, evidence upload/download, claim assignment/assessment, settlement and policyholder payment status. Synthetic test data only. |
| Mobile viewport | PASS 1/1 at 390×844; no horizontal overflow. |
| Combined Playwright suite | Initial repeated run 7/8; administrator login was HTTP 429 after prior runs exceeded the 15-login/60-second limit. After allowing the existing window to reset, a clean combined run passed 8/8 in 40.0 s. Production rate limiting was unchanged. |
| Desktop/mobile screenshots | Captured under `docs/evidence/prompt2/desktop/` (six role workspaces) and `docs/evidence/prompt2/mobile/policyholder-390x844.png`. |
| PostgreSQL restore drill | INCONCLUSIVE. The first host-stream attempt did not preserve a usable restored schema. A later container-local dump/restore returned success, but the count output was not captured, so data equivalence is not claimed. The temporary database was removed; the working database was not changed. |
| Encrypted backup and worker recovery | NOT RUN. Host `age`/`age-keygen` tools are absent. No live worker outage was induced because an isolated worker/queue test resource was not prepared within the timebox. |

The lifecycle browser test was repaired to target native selects by their `name` and scope the final settled status to the claim row. The UI now disables the creation action while its quote/policy options are loading. The web-only rebuild succeeded; other services were not recreated.

The clean eight-test browser run occurred after the previous rate-limit window expired, not by weakening or resetting production security. The GitHub workflow runs a fresh stack and therefore gets an independent rate-limit window.

## Unverified (reconciled 2026-12-02)

Full negative validation/loading/error coverage for each form, comprehensive accessibility/visual review, production DB role separation, recovery against the app's live document queue, a live premium outage simulation, full OpenAPI/Postman endpoint reconciliation, enforced approval-controlled release, external deployment, and written evaluator approval for SeaweedFS remain outstanding. Encrypted isolated DB restore and isolated BullMQ stalled-job recovery are verified in Prompt 4 evidence files.

## Prompt 4 hosted CI finding

Private repository: `https://github.com/Naik1437/InsureCore`. PR #1: `https://github.com/Naik1437/InsureCore/pull/1`. Migration policy passed in runs `46844892275` and `46846238812`. Quality run `46844855968` found pytest 8.3.5 and Starlette 0.46.2 advisories. After upgrading, run `46845694458` found one remaining Starlette advisory; Starlette is now 1.3.1. Run `46846238820` passed pip-audit, pytest, npm audits, Vitest and stack build, then failed because an ownership test reused the same fixture account. The test now provisions a second synthetic account and passed locally (API 3/3); the next PR check is pending. CI now restarts only its ephemeral API service between API and browser suites to reset in-memory login limits; production's 15-per-minute limit is unchanged.

Issues are enabled and CODEOWNERS/issue/PR templates are present. Attempted branch protection returned HTTP 403 (GitHub Pro required for private repositories); environment reviewer protection returned HTTP 422 on the current plan. No branch protection or enforced release approvals are claimed; the repository remains private and no upgrade/public visibility change was made.

## Final high-priority sprint (2026-12-02)

- API suite: PASS, 7/7. Includes refresh rotation/replay and logout revocation, lifecycle, signature expiry/replay, ownership/RBAC, and worker processor cases. The route contract checker matched all 34 Express operations to OpenAPI and Postman.
- Frontend: Vitest PASS, 4/4; role workspace Playwright PASS, 6/6 for policyholder, agent, underwriter, claims, finance, and administrator. Screenshots: `docs/evidence/final-sprint/`.
- Live `GET /api/ready`: PASS; PostgreSQL, Redis, storage, premium, and analytics fulfilled.
- SQL role probes: app DDL/audit/sequence changes denied; worker DDL/payment writes denied while document operations permitted; migrator schema operations permitted and role creation denied. Existing tables retained. Docker CLI was permission denied in this execution, so no containers were restarted.
- Encrypted isolated restore remains verified against all 15 table counts and row checksums from prior evidence; no restore was repeated against the working DB.
- Remaining: expanded accessibility/negative-form coverage, coverage reports, evaluator approval for SeaweedFS, private repository branch protection/reviewer enforcement, and external deployment.
