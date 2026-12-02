# Project status

All 15 assessment entries are tracked below against the original handbook and matrix. Local verification was performed 2026-12-02. Repository remains private; PR #1 is merged. No external deployment or paid resource was created.

| # | Assessment | Status | Evidence or remaining work |
|---|---|---|---|
| 01 | Insurance frontend | PARTIAL | 27/27 reusable control classes now exercised across accumulated targeted browser evidence; latest tests cover every claims status filter and required-field/focus behavior in quote, claim and customer forms. Full combination coverage remains incomplete. See docs/FRONTEND_FUNCTIONAL_CHECKLIST.md. |
| 02 | Insurance backend APIs | IMPLEMENTED | Quotes, issuance, renewal, structured endorsement approval, claim lifecycle and signed payout callback exercised by API integration tests. |
| 03 | Insurance database | IMPLEMENTED | Migrations 001â€“004 applied additively; 15 tables preserved. Constraints, indexes, endorsement state, callback dedupe and runtime role grants verified. |
| 04 | Insurance access security | PARTIAL | Prior JWT expiry/tampering, refresh rotation/replay, logout, six-role boundaries, cross-customer policy 404, unauthorized document denials and DB least-privilege probes remain valid. New live API test confirms admin and finance cannot underwrite (403) and malformed quote input returns safe 422. Further role/action combinations remain. |
| 05 | Python premium and eligibility engine | IMPLEMENTED | File-backed rule versions 2026.1/2026.2 configure risk multipliers and excluded perils; product base rates remain database-configurable. Unsupported versions reject; Decimal rounding/bounds/expiry/exclusion tests pass 8/8. Live 2026.2 result: 3500.01, multiplier 1.40. |
| 06 | FastAPI claims analytics | IMPLEMENTED | Time window, volumes, review timing and high-value indicator in source; service healthy. |
| 07 | Claims workflow engine | IMPLEMENTED | Full persisted synthetic lifecycle passed, including evidence gate, appeal/review states, payment idempotency and signed payout finalization. |
| 08 | Insurance integrations | IMPLEMENTED | Rotated SeaweedFS S3 credential verified (both old key parts rejected); signed/deduplicated payout callback including failed payout recovery; 23 SMS records to synthetic destinations and 23 Mailpit captures. Identity remains a synthetic mock. |
| 09 | Docker insurance stack | IMPLEMENTED | Ten local containers (nine core services plus Mailpit) running; API readiness and service health verified. SeaweedFS provides private S3-compatible storage. |
| 10 | Git change governance | PARTIAL | Meaningful commit history, merged PR #1, issue linkage (#2/#3), CODEOWNERS, PR/issue templates, migration review workflow and secret/document ignore rules verified. Branch protection returned HTTP 403 on the free private plan; reviewer enforcement remains unavailable (HTTP 422). No release tag yet: current hosted CI is failing, so no candidate is labeled verified. |
| 11 | Insurance CI/CD | PARTIAL | Quality workflow includes Python/API/Vitest/browser, dependency audits, fresh Compose migrations, app/worker/migrator role probes, image build, evidence artifact and staging/approval-gated release config. Latest hosted run 46892381200 failed in the runtime-role probe: immutable-audit trigger returned P0001 before expected permission error; probe now accepts either protective denial. Retry browser fixture now marks existing synthetic ready evidence failed via isolated Compose DB and waits for worker recovery. New hosted verification is pending. |
| 12 | Claims and policy testing | PARTIAL | API coverage run 8/8 (instrumented Node modules: 92.67% lines, 93.85% branches, 83.33% functions; excludes unimported routes). Python stdlib trace: 5/5, engine 100%, rulesets 92%. Browser: roles 6/6, invalid login 1/1, JS coverage 1/1 (51.2% function execution in loaded bundles). Full source coverage/a11y remains. |
| 13 | Insurance API documentation | PARTIAL | 34/34 implemented operations mapped to OpenAPI and Postman; operation IDs, role/behavior descriptions, request/error schemas and callback examples added. Swagger renders at /api/docs/ (200) with current spec; some success response schemas remain broad. |
| 14 | Insurance deployment | PARTIAL | HTTPS overlay and age-based backup/isolated restore scripts exist; encrypted restore previously matched 15 table counts/checksums. External domain, monitoring, production deployment-specific role validation and evaluator approval remain. |
| 15 | Insurance incident simulation | PARTIAL | Production evidence processor verified with isolated Redis: worker kill recovered job, synthetic store failure retried once, one ready transition, duplicate job ID reused. Existing API lifecycle covers expiry, exclusions, duplicate claim/settlement, concurrent approval, missing evidence and denied documents. |

Marks estimate: conservative engineering estimate only; no evaluator score is claimed.

Current conservative engineering estimate (not evaluator score): A01 78, A02 88, A03 88, A04 86, A05 90, A06 82, A07 88, A08 82, A09 80, A10 60, A11 65, A12 83, A13 86, A14 65, A15 78 = **1199/1500 (79.9%)**. The 90% target is not met; protected-branch/reviewer controls, release tag and fresh hosted verification remain.

Recording readiness: **ready** on the local synthetic-data application. External deployment readiness: **not ready** pending hosted fresh-database CI, broader security/accessibility evidence, evaluator approval for SeaweedFS, and deployment-specific review.

See [verification](docs/VERIFICATION.md) and the [frontend checklist](docs/FRONTEND_FUNCTIONAL_CHECKLIST.md) for executed checks and untested controls.
