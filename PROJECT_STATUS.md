# Project status

All 15 assessment entries are tracked below against the original handbook and matrix. Local verification was performed 2026-12-02. Repository remains private; PR #1 is merged. No external deployment or paid resource was created.

| # | Assessment | Status | Evidence or remaining work |
|---|---|---|---|
| 01 | Insurance frontend | PARTIAL | Playwright 8/8 covers six roles, lifecycle and mobile; Vitest 4/4 includes oversized-input rejection, accessible dialog naming and loading-state prevention of duplicate submits. Keyboard/focus/contrast review remains. |
| 02 | Insurance backend APIs | IMPLEMENTED | Quotes, issuance, renewal, structured endorsement approval, claim lifecycle and signed payout callback exercised by API integration tests. |
| 03 | Insurance database | IMPLEMENTED | Migrations 001–003 applied; constraints, indexes, endorsement state, callback dedupe and SMS delivery tables verified at runtime. |
| 04 | Insurance access security | PARTIAL | RBAC/ownership, document denials, token tampering, revocation and signed callback replay tests pass. Separate least-privilege application/migration DB roles remain unimplemented; identity is synthetic. |
| 05 | Python premium and eligibility engine | IMPLEMENTED | File-backed rule versions 2026.1/2026.2 configure risk multipliers and excluded perils; product base rates remain database-configurable. Unsupported versions reject; Decimal rounding/bounds/expiry/exclusion tests pass 8/8. Live 2026.2 result: 3500.01, multiplier 1.40. |
| 06 | FastAPI claims analytics | IMPLEMENTED | Time window, volumes, review timing and high-value indicator in source; service healthy. |
| 07 | Claims workflow engine | IMPLEMENTED | Full persisted synthetic lifecycle passed, including evidence gate, appeal/review states, payment idempotency and signed payout finalization. |
| 08 | Insurance integrations | IMPLEMENTED | Rotated SeaweedFS S3 credential verified (both old key parts rejected); signed/deduplicated payout callback including failed payout recovery; 23 SMS records to synthetic destinations and 23 Mailpit captures. Identity remains a synthetic mock. |
| 09 | Docker insurance stack | IMPLEMENTED | Ten local containers (nine core services plus Mailpit) running; API readiness and service health verified. SeaweedFS provides private S3-compatible storage. |
| 10 | Git change governance | PARTIAL | Private repository, CODEOWNERS, issue/PR templates and migration policy; PR #1 merged as 6ca9f21. Branch protection was rejected with HTTP 403 because this plan requires GitHub Pro for private repositories; independent approval is unavailable. |
| 11 | Insurance CI/CD | PARTIAL | Staging/release validation workflow and approval environment gates are configured; prior main CI 46861226824 passed. Final sprint changes will trigger one new run. Required reviewer enforcement is unavailable on this plan (HTTP 422); no deployment occurred. |
| 12 | Claims and policy testing | PARTIAL | Previous hosted quality passed Python 8/8, Vitest 2/2, API 4/4, Playwright 8/8. Final focused local suites pass Python 8/8, Vitest 4/4, API 6/6; earlier API tests verify cross-role/ownership and lifecycle boundaries. Broad coverage reporting remains. |
| 13 | Insurance API documentation | PARTIAL | Swagger and Postman artifacts plus `docs/INTEGRATIONS.md` describe endorsements, callback signature/replay contract, S3 and SMS sandbox. Callback contract passed; full endpoint-by-endpoint OpenAPI/Postman reconciliation remains. |
| 14 | Insurance deployment | PARTIAL | HTTPS overlay and age-based backup/isolated restore scripts exist; encrypted restore previously matched 15 table counts/checksums. External domain, monitoring, production DB role split and evaluator approval remain. |
| 15 | Insurance incident simulation | PARTIAL | Production evidence processor verified with isolated Redis: worker kill recovered job, synthetic store failure retried once, one ready transition, duplicate job ID reused. Existing API lifecycle covers expiry, exclusions, duplicate claim/settlement, concurrent approval, missing evidence and denied documents. |

Marks estimate: retain the independent audit baseline of **1010/1500 (67.3%)** pending evaluator rescoring. This session added verified recovery evidence and a focused premium outage test; it does not claim evaluator-awarded marks.

Final sprint conservative estimate (engineering estimate, not evaluator score): A01 72, A02 88, A03 88, A04 55, A05 90, A06 82, A07 88, A08 82, A09 80, A10 60, A11 65, A12 78, A13 58, A14 58, A15 78 = **1122/1500 (74.8%)**. The 1350 target is not met; DB role separation, accessibility breadth, complete API contract reconciliation and external requirements still limit marks.

Recording readiness: **ready** on the local synthetic-data application. External deployment readiness: **not ready** pending least-privilege DB roles, broader security/accessibility evidence, evaluator approval for SeaweedFS, and deployment-specific review.

See [verification](docs/VERIFICATION.md) for executed checks.
