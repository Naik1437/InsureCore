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
- Hosted Python dependency installation, Python tests, and `pip-audit` passed in quality runs 46855916354 and 46856827253; migration policy passed in runs 46855916496, 46856827315, and 46857697484. Quality runs 46855916354 and 46856827253 failed at the lifecycle callback because the test and container used different HMAC secrets. The workflow now injects one synthetic CI-only value into stack startup and test process. For commit 49b9635, quality run 46857686471 and migration policy run 46857697484 passed; duplicate quality run 46857697473 was still in progress at last check. The PR is mergeable; this branch has no enforced protection/reviewer requirement on the current plan.
- Isolated encrypted restore: AES-256-GCM-authenticated temporary dump restored successfully to a disposable PostgreSQL 16 container; all 15 table row counts and sorted-row checksums matched. Evidence and counts: [restore drill](evidence/restore-drill-2026-12-02.md).
- Isolated BullMQ worker interruption: an active synthetic job recovered after the worker was killed; replacement processed once and duplicate `jobId` submission reused the existing job. Evidence: [worker drill](evidence/worker-recovery-2026-12-02.md). This does not assert exactly-once side effects for external systems.
- Still outstanding: production least-privilege database role split, worker outage test against the app's real document queue, focused accessibility/coverage evidence, and full OpenAPI/Postman endpoint reconciliation. The new API unit test verifies premium service connection failure returns generic 503; live premium interruption was not simulated. Branch protection and required review are unavailable on the current private-repository plan; repository privacy is unchanged. SeaweedFS substitution still requires evaluator approval.

Migration records in PostgreSQL: `001.sql`, `002_email_delivery.sql`, and `003_integrations_and_endorsements.sql`. Live database queries showed 10 signed provider events and 5 endorsement records after the lifecycle tests. All migrations, the API lifecycle, the evidence upload path, Mailpit and SMS records were observed against the live local database/services.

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

Direct cross-role API rejection, full negative validation/loading/error coverage for each form, comprehensive accessibility/visual review, production DB role separation, recovery against the app's live document queue, a live premium outage simulation, final hosted quality completion for the latest commit, enforced approval-controlled release, external deployment, and written evaluator approval for SeaweedFS remain outstanding. Encrypted isolated DB restore and isolated BullMQ stalled-job recovery are verified in Prompt 4 evidence files.

## Prompt 4 hosted CI finding

Private repository: `https://github.com/Naik1437/InsureCore`. PR #1: `https://github.com/Naik1437/InsureCore/pull/1`. Migration policy passed in runs `46844892275` and `46846238812`. Quality run `46844855968` found pytest 8.3.5 and Starlette 0.46.2 advisories. After upgrading, run `46845694458` found one remaining Starlette advisory; Starlette is now 1.3.1. Run `46846238820` passed pip-audit, pytest, npm audits, Vitest and stack build, then failed because an ownership test reused the same fixture account. The test now provisions a second synthetic account and passed locally (API 3/3); the next PR check is pending. CI now restarts only its ephemeral API service between API and browser suites to reset in-memory login limits; production's 15-per-minute limit is unchanged.

Issues are enabled and CODEOWNERS/issue/PR templates are present. Attempted branch protection returned HTTP 403 (GitHub Pro required for private repositories); environment reviewer protection returned HTTP 422 on the current plan. No branch protection or enforced release approvals are claimed; the repository remains private and no upgrade/public visibility change was made.
