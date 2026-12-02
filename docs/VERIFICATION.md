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

Remaining after final functional sprint: broad form negative-state and accessibility coverage, FastAPI source coverage, exhaustive frontend control testing, hosted fresh-database CI confirmation, enforced reviewer approval, external deployment, and written evaluator approval for SeaweedFS. Prior encrypted 15-table restore and isolated BullMQ recovery remain verified.

## Prompt 4 hosted CI finding

Private repository: `https://github.com/Naik1437/InsureCore`. PR #1: `https://github.com/Naik1437/InsureCore/pull/1`. Migration policy passed in runs `46844892275` and `46846238812`. Quality run `46844855968` found pytest 8.3.5 and Starlette 0.46.2 advisories. After upgrading, run `46845694458` found one remaining Starlette advisory; Starlette is now 1.3.1. Run `46846238820` passed pip-audit, pytest, npm audits, Vitest and stack build, then failed because an ownership test reused the same fixture account. The test now provisions a second synthetic account and passed locally (API 3/3); the next PR check is pending. CI now restarts only its ephemeral API service between API and browser suites to reset in-memory login limits; production's 15-per-minute limit is unchanged.

Issues are enabled and CODEOWNERS/issue/PR templates are present. Attempted branch protection returned HTTP 403 (GitHub Pro required for private repositories); environment reviewer protection returned HTTP 422 on the current plan. No branch protection or enforced release approvals are claimed; the repository remains private and no upgrade/public visibility change was made.

## Final functional quality sprint (2026-12-02)

- Frontend role E2E: PASS, 6/6 after adding checks for console errors, failed requests, unexpected HTTP errors, workspace navigation, dialog focus/tab/cancel, notifications and logout. Invalid-login UI: PASS, 1/1 (HTTP 401 and safe message). Real-browser JS execution capture: PASS, 1/1; 1,320/2,579 functions (51.2%) executed across eight Next.js bundles during quote workflow; this is not source-mapped coverage. See `docs/FRONTEND_FUNCTIONAL_CHECKLIST.md` and screenshots under `docs/evidence/final-sprint/`.
- API suite: PASS, 8/8 with Node built-in coverage and contract checks. Instrumented module results: lines 92.67%, branches 93.85%, functions 83.33%; API route modules are tested through live HTTP but are outside this instrumentation scope. Contract checker confirms 34/34 operations with operation IDs, behavior descriptions, request bodies and response/error schemas. OpenAPI JSON parses; live `/api/docs/` returns 200 and `/api/openapi.json` serves 34 operations.
- Python: stdlib trace runner PASS, 5/5 Decimal engine tests; `engine.py` 100% and `rulesets.py` 92% line coverage. Existing FastAPI pytest evidence remains 8/8; FastAPI source coverage is not captured.
- Security/database: expired JWT, tampering, refresh replay, logout, ownership/RBAC and document denials pass. Additive migration `004_runtime_role_grants.sql` applied; 15 base tables remain and migration ledger contains 004. Read-only app/worker/migrator permission probes all PASS. No database reset occurred.
- Health: API ready with PostgreSQL, Redis, storage, premium and analytics fulfilled. API and migrator images alone were rebuilt; other services were left running.
- Hosted Quality `46878700436` FAILED before tests because initial role bootstrap granted privileges on tables before migrations created them. The grants were moved into additive migration 004; local migration and role probes pass. Hosted fresh-database verification is pending the next push.
- Governance: genuine tracking issues [#2](https://github.com/Naik1437/InsureCore/issues/2) (remaining frontend/accessibility/coverage) and [#3](https://github.com/Naik1437/InsureCore/issues/3) (fresh-database hosted verification). Branch/reviewer enforcement remains plan-limited; repository remains private.

### Final frontend and access-security closure (2026-12-02)

- Targeted Playwright test `web/tests/remaining-controls.spec.ts`: **5/5 passed** across focused runs. New case exercised all six claim status-filter requests (HTTP 200) plus required-field validity and keyboard focus in policyholder claim, agent quote, and administrator customer dialogs. Earlier cases in the same file exercised pagination, empty search, endorsement/renewal, audit, retry/worker recovery, notifications and toast dismissal. No app defect found.
- Targeted live API test `api/test/security-boundaries.test.mjs`: **1/1 passed**. Admin and finance underwriting attempts returned 403; malformed quote returned 422 without stack/secret/token details. Existing lifecycle evidence already verifies cross-customer policy isolation (404), unauthorized document access (403), and other role denials; JWT/session and database-role evidence above reused without rerunning.
- Original A01 has no per-notification dismissal/retry requirement; the UI exposes notification listing only. Checklist records remaining untested form/action combinations. Readiness was verified ready immediately before this pass.

### Git governance and hosted CI follow-up (2026-12-02)

- Verified private repository, meaningful history, merged PR #1, issue references #2/#3, CODEOWNERS, PR/issue templates, additive migration-review workflow, `.env`/assessment-source ignore rules, quality workflow, and staging/approval-gated release workflow. No release tag is created while hosted CI is failing. Branch protection/reviewer enforcement remain unavailable for this private repository plan (previous API responses: HTTP 403/422).
- Latest hosted Quality run [46892381200](https://github.com/Naik1437/InsureCore/actions/runs/46892381200) failed in the runtime app-role probe. The immutable audit trigger raises PostgreSQL `P0001` before privilege checks can raise `42501`; probe now accepts either rejection while still requiring DDL/role-creation to return permission denied.
- The Playwright evidence-retry case now creates its failed state from a ready synthetic document in the isolated Compose database, removing its undocumented `RETRY_CLAIM_REF` requirement. Targeted local execution was attempted but Docker Engine access was denied by the sandbox; no second restricted attempt was made. Hosted rerun is required to verify this fixture and the role-probe correction.

### Fresh CI authentication fixture correction (2026-12-02)

- Hosted run 46901630453 reached `npm --prefix api run test:coverage`; 6 tests passed and the login-dependent `auth-rotation`, `lifecycle`, and `security-boundaries` tests failed at synthetic login with HTTP 401. Root cause: Compose's YAML merge is shallow for nested maps; `migrate.environment` replaced the shared `x-api.environment`, leaving migrations without `DEMO_MODE` and skipping fresh test-account seeds.
- `compose.yaml` now explicitly supplies `DEMO_MODE` (defaults to false) and the synthetic demo seed password to `migrate`. This does not alter authentication policy; tests still use seeded credentials and production-like default mode does not seed users. A fresh hosted run is required to verify the correction.

### Browser CI rate-window isolation (2026-12-02)

- Run 46903473598 passed fresh migrations, all least-privilege probes, and the complete API coverage step; browser E2E then failed six cases after separate Playwright specs shared the same 15-per-minute login bucket. Production rate limits were not changed.
- The quality workflow now runs each browser spec separately, restarting only the ephemeral CI API between specs. Database and worker state persist; per-spec output directories preserve artifacts from all specs. A new hosted run is required to verify the change.

### A06/A08/A09 analytics, integration, and container verification (2026-12-02)

- Analytics now returns explicit anomaly counts for claims at/above INR 100,000 and reviewed claims taking over 72 hours, plus a risk summary (high-value share and open-claim count). These are aggregate indicators only and do not make underwriting decisions. Focused Python suite: **4/4 passed**; authenticated live `/api/v1/analytics` to FastAPI integration: **1/1 passed**. The live response covered 28 synthetic claims, reported 5 open claims, and included anomaly/risk fields. Invalid analytics input returned HTTP **422** without stack details.
- A08 checks were reused from existing evidence and successful hosted API step: callback signature/expiry/replay handling, failed payout and idempotent retry; synthetic identity references are constrained to `SYN-...` and audited; prior Mailpit/SMS sandbox evidence recorded 23 email and 23 SMS deliveries. No external provider integration is claimed.
- Added worker liveness and proxy-to-API readiness health checks to Compose, then recreated only those two containers without rebuilding images. `docker compose ps` reported DB, Redis, storage, API, web, premium, analytics, worker, proxy and Mailpit healthy; `/api/ready` was `ready` with postgres, Redis, storage, premium and analytics fulfilled. Existing isolated worker-recovery and encrypted 15-table restore drills were reused, not rerun.

### SMS worker permission and evidence retry regressions (2026-12-02)

- Hosted run 46906810229 logged PostgreSQL `42501 permission denied for table sms_deliveries` from the worker's `INSERT ... ON CONFLICT(notification_id) DO NOTHING`. Additive migration `005_worker_sms_conflict_key.sql` grants only `SELECT(notification_id)` to `insurecore_worker`; INSERT remains as previously granted. Live privilege probe: INSERT `true`, conflict-key SELECT `true`, destination SELECT `false`. The restricted worker role delivered synthetic notification 137 to its `sandbox:<user-id>` destination and set `sms_delivered_at`.
- The hosted retry test's psql fixture captured both the returned incident reference and `UPDATE 1`, then searched for the combined string. It now uses quiet psql output, waits for the filtered claims response, and opens the row matched by incident reference. Focused retry Playwright test: **1/1 passed**; worker changed the document to Ready and Download became available.
- Added `scripts/test-sms-worker.sh` as a fresh-stack regression step: it inserts one synthetic notification and waits for the restricted worker to persist its sandbox delivery. Hosted execution of this new step is pending.

### A04/A12/A15 final focused closure (2026-12-02)

- Added forbidden-action assertions to the live API security regression: admin settlement and endorsement decision, finance underwriting and product creation, and agent customer creation all return 403. Existing lifecycle evidence for cross-customer 404, finance/agent document 403, invalid premium, expiry/exclusion, missing evidence, duplicate claim/settlement and concurrent approval was reused.
- Added `api/test/role-middleware.test.mjs` to exercise the actual RBAC middleware directly under Node coverage. Allowed role proceeds; disallowed role gets a safe 403. Focused security API test **1/1 passed**; middleware coverage test **1/1 passed**.
- A15 incident cases are already demonstrated by `api/test/lifecycle.test.mjs` and the isolated worker-recovery drill: duplicate settlement/idempotency, tampered premium recalculation, missing evidence containment, unauthorized document access, failed payout recovery, worker interruption/retry and post-recovery Ready state. These completed exercises were not rerun.

### Renewal idempotency and appeal API regression (2026-12-02)

- Inspection found that renewing a policy twice reached the database unique constraint on `policies.previous_id` and could surface as an internal error. The endpoint now treats the uniqueness conflict as a safe HTTP 409 business conflict and emits no duplicate renewal audit entry.
- Extended the live synthetic API lifecycle test to verify renewal starts the day after expiry, the new policy is persisted, repeat renewal returns 409, and a rejected claim can be appealed with the status persisted as `appealed`.
- Verification: `node --test api/test/lifecycle.test.mjs` — **1/1 passed** against the running application; `git diff --check` passed. This reused the existing lifecycle setup and added no dependency or service rebuild.
- The user confirmed hosted quality run [46917310934](https://github.com/Naik1437/InsureCore/actions/runs/46917310934) passed. Staging execution and approval-protected release remain unverified; no deployment is claimed.

### Final focused incident, browser, and contract checks (2026-12-02)

- A15 synthetic dependency incident: an isolated local premium-service stub returned 503 with internal detail; the API client reported a generic safe 503, then returned a valid calculation after the stub recovered. `node --test api/test/service.test.mjs`: **2/2 passed** (including the existing refused-connection case). No live service or database was interrupted.
- A01 appeal workflow: targeted `claim-appeal.spec.ts` **1/1 passed**. Keyboard focus remained within the modal, required-note validity was false while empty, and the completed appeal persisted in the UI. No application defect was found.
- A13: `node scripts/check-api-contract.mjs` reported **34 implemented operations** consistent with OpenAPI and Postman. Live Swagger returned **200**; authenticated `GET /v1/products` returned **200** and malformed `POST /v1/quotes` returned documented **422** with a safe error.
- Release candidate [v0.1.0-rc.1](https://github.com/Naik1437/InsureCore/releases/tag/v0.1.0-rc.1) is a prerelease targeting commit `913f1fac55ad2b1dc41907ca1a7680cef76cf18a`, for which Quality run [46927718776](https://github.com/Naik1437/InsureCore/actions/runs/46927718776) was confirmed successful. No staging/production deployment or reviewer approval is claimed.

### GitHub ruleset and environment settings (2026-12-02)

- GitHub API reports active ruleset `main` on the default branch: PR required, 0 approvals, required check `quality`, conversation resolution; deletion and non-fast-forward are blocked. Stale reviews are dismissed. Last-push approval and extra unattributed-change approval are disabled. CODEOWNERS review is disabled, and migration-review/issue-traceability checks are not required by this ruleset.
- `staging` allows protected branches only and has no reviewer gate. `Production` has a branch-policy rule and one configured reviewer; `prevent_self_review` is false.
- Release workflow now references `Production` exactly. The workflow has not been run against that environment; no approval or deployment is claimed. Quality run 46933158650 was confirmed successful for b3c579e.
- Added a focused underwriter rejection workflow test: agent creates a synthetic quote, underwriter rejects with required notes, and the persisted `declined` status appears in the UI. Empty-note validity and focus containment are asserted. Playwright: **1/1 passed**. An initial locator assertion incorrectly expected the UUID to be rendered in the table; it was replaced with API persistence plus visible status assertions. No application defect was found.
- A15/A12 concurrent callback replay: extended the synthetic persisted lifecycle test to submit two valid signed callbacks with the same provider event concurrently. Detection was one `duplicate:false` and one `duplicate:true`; investigation read the persisted payment/claim state; containment was callback event deduplication and a single settlement audit; recovery replay returned `duplicate:true`; post-recovery claim status and payment amount remained settled/correct. Targeted `node --test api/test/lifecycle.test.mjs`: **1/1 passed**. No application defect was found.

## A15 incidents, monitoring, redaction, contracts and CI (2026-12-03)

| Check | Result |
|---|---|
| Interrupted concurrent callback replay test (`api/test/lifecycle.test.mjs`) | Re-executed: **1/1 passed**. Executed again after API changes: **1/1 passed**. |
| `node --test test/monitoring-redaction.test.mjs` (new) | **4/4 passed**: secret/contact redaction, raw secrets absent from log line, alert rule evaluation, denial-spike alert. |
| `role-middleware`, `monitoring-redaction`, `security-boundaries` | **6/6 passed** after the API rebuild. |
| Live metrics gating after rebuilding only the `api` container | `GET /api/metrics` via proxy → 404; internal `GET :4172/metrics` → 200 with alert gauges. |
| Live `/v1/monitoring/alerts` RBAC | admin 200, agent 403, unauthenticated 401. |
| `node scripts/incident-drill.mjs` | All 5 incident drills and the post-check **passed**. Output: `docs/incidents/drill-output-2026-12-03.txt`. Faults were injected only inside rolled-back transactions. |
| `npx playwright test tests/accessibility.spec.ts` (new) | **6/6 portals passed**: lang, a single h1, main landmark, named controls, img alt, unique ids, keyboard focus on every workspace page. The first two runs failed because of test timing (rendering race, Overview heading locator), not application defects. axe-core was not added: its install was not permitted in this session. |
| OpenAPI success schemas | 32 operations now have exact success codes and typed component schemas, replacing the generic 200/201/202 objects. `/v1/analytics` and `/v1/dashboard` remain generic objects. `check-api-contract.mjs`: **35 operations consistent**. Live response-to-schema validation was not run. |
| gitleaks v8.21.2 local history scan | 34 commits, **no leaks found**. |
| `docker compose -f compose.yaml -f deploy/https.yaml config` | Renders. |
| New `security.yml` / reworked `release.yml` | Written. Hosted runs are pending on the PR. The release workflow has not been executed and no deployment was performed. |

## A08 integration completion (2026-12-03)

| Check | Result |
|---|---|
| `node --test test/payment-delivery.test.mjs` (new) | **4/4 passed**: redelivery after network error and 503 with an identical signed event; 4xx not retried; bounded to 3 attempts; tampered and stale signatures rejected. |
| `api` container rebuilt, then `node --test test/lifecycle.test.mjs` | **1/1 passed**: settlement, failed-payout recovery and concurrent callback replay still work through the browser-facing API. |
| Live DB evidence | 186 SMS delivery records, 0 non-`sandbox:` destinations; 187 notifications delivered by email and 187 by SMS; 23 `customer.mock_identity_verified` audit events; 95 deduplicated payment provider events. |
| Mailpit API inside its container | 187 captured messages. |
| Anonymous S3 access from the Compose network | bucket list 403, object get 403. |
| Not claimed | No third-party payment or SMS sandbox is used: both need account credentials. No live SMS retry occurred in this data set (0 notifications retried); no automated test exercises SMS retry. `SMS_SANDBOX_FAIL_ATTEMPTS` exists for a manual rehearsal, which was not run here. |

## Local technical closure (2026-12-03)

| Check | Result |
|---|---|
| `sh scripts/test-sms-retry.sh` | **PASS** (`docs/evidence/sms-retry-2026-12-03.txt`). The worker was recreated with `SMS_SANDBOX_FAIL_ATTEMPTS=2`: 2 failed attempts, then delivery; exactly 1 delivery record, to a `sandbox:` destination. The worker was restored to `0` and confirmed with `printenv`. To compress the minute-scale backoff, the fixture moves `sms_next_attempt_at` forward. The first run's PASS/FAIL check misread a psql boolean; that was corrected and the test rerun. |
| `node scripts/validate-live-contracts.mjs` (new) | **19/19 live responses match OpenAPI**: dashboard for 6 roles, analytics for 3, plus lists, detail, audit, notifications and alerts. No sensitive fields appear. The first run found 4 genuine schema errors in my earlier schemas (nullable renewal `quote_id`, bigint ids as strings, policies have no `status`); these were fixed. |
| Response guard (`api/redact.mjs` `responseGuard`) | Unit test 5/5. After the API rebuild: lifecycle, auth rotation and security boundaries **4/4 passed**; live contract check passed. The incident drill rerun was blocked by the login rate limit (429, working as designed); the drill was not re-executed. |
| axe-core (`@axe-core/playwright`, installed) on 6 portals | **Not clean**. Runs reported `document-title` (serious) on different pages each time (admin Quotes; then policyholder Claims and agent Products), which points to a transient empty title during client-side navigation. Per-section `generateMetadata` titles were added and `web` rebuilt, but the violation persists intermittently. Unresolved. No other axe rule violations were reported in these runs. |

## CI correction (2026-12-03)

- Hosted Quality run 46950559713: the only axe violation was `document-title` (serious), on a different page for each of 5 roles. Root cause: streamed Next.js metadata left `<title>` empty during client navigation. Fix: `Workspace` sets the section title in `useLayoutEffect`, alongside the per-section `generateMetadata`. Axe assertions unchanged. After rebuilding only `web`: `accessibility.spec.ts --repeat-each=2` **12/12 passed**.
- Security workflow: `trivy-action@0.28.0` could not be resolved. Both steps are now pinned to commit `ed142fd0673e97e23eac54620cfb913e5ce36c25` (tag v0.36.0, resolved through the GitHub API). Failure enforcement (`exit-code: 1` on HIGH/CRITICAL) is unchanged.
