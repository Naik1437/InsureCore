# Project status

All 15 assessment entries are tracked below against the original handbook and matrix. Local verification was performed 2026-12-02. Repository remains private; PR #1 is merged. No external deployment or paid resource was created.

| # | Assessment | Status | Evidence or remaining work |
|---|---|---|---|
| 01 | Insurance frontend | PARTIAL | Playwright 8/8 covers six roles, lifecycle and mobile; Vitest 4/4 includes oversized-input rejection, accessible dialog naming and loading-state prevention of duplicate submits. Keyboard/focus/contrast review remains. |
| 02 | Insurance backend APIs | IMPLEMENTED | Quotes, issuance, renewal, structured endorsement approval, claim lifecycle and signed payout callback exercised by API integration tests. |
| 03 | Insurance database | IMPLEMENTED | Migrations 001–003 applied; constraints, indexes, endorsement state, callback dedupe and SMS delivery tables verified at runtime. |
| 04 | Insurance access security | PARTIAL | RBAC/ownership, document denials, token tampering, revocation and signed callback replay tests pass. Runtime app, migrator and worker roles are separate. Live negative SQL probes confirm app DDL/audit/sequence changes are denied; worker payment writes and DDL are denied; migrator schema operation succeeds but role creation is denied. JWT tamper, refresh rotation/replay, logout, ownership and document denials pass. Identity is synthetic. |
| 05 | Python premium and eligibility engine | IMPLEMENTED | File-backed rule versions 2026.1/2026.2 configure risk multipliers and excluded perils; product base rates remain database-configurable. Unsupported versions reject; Decimal rounding/bounds/expiry/exclusion tests pass 8/8. Live 2026.2 result: 3500.01, multiplier 1.40. |
| 06 | FastAPI claims analytics | IMPLEMENTED | Time window, volumes, review timing and high-value indicator in source; service healthy. |
| 07 | Claims workflow engine | IMPLEMENTED | Full persisted synthetic lifecycle passed, including evidence gate, appeal/review states, payment idempotency and signed payout finalization. |
| 08 | Insurance integrations | IMPLEMENTED | Rotated SeaweedFS S3 credential verified (both old key parts rejected); signed/deduplicated payout callback including failed payout recovery; 23 SMS records to synthetic destinations and 23 Mailpit captures. Identity remains a synthetic mock. |
| 09 | Docker insurance stack | IMPLEMENTED | Ten local containers (nine core services plus Mailpit) running; API readiness and service health verified. SeaweedFS provides private S3-compatible storage. |
| 10 | Git change governance | PARTIAL | Private repository, CODEOWNERS, issue/PR templates and migration policy; PR #1 merged as 6ca9f21. Branch protection was rejected with HTTP 403 because this plan requires GitHub Pro for private repositories; independent approval is unavailable. |
| 11 | Insurance CI/CD | PARTIAL | Staging/release validation workflow and approval environment gates are configured; prior main CI 46861226824 passed. Final sprint changes will trigger one new run. Required reviewer enforcement is unavailable on this plan (HTTP 422); no deployment occurred. |
| 12 | Claims and policy testing | PARTIAL | Previous hosted quality passed Python 8/8, Vitest 2/2, API 4/4, Playwright 8/8. Current focused local suites: API 7/7 plus 34-operation contract check, Vitest 4/4, Python 8/8 (prior), and role E2E 6/6; lifecycle covers authorization and financial boundaries. Broad coverage reporting remains. |
| 13 | Insurance API documentation | PARTIAL | Swagger and Postman artifacts plus `docs/INTEGRATIONS.md` describe endorsements, callback signature/replay contract, S3 and SMS sandbox. Callback contract passed; route checker verifies all 34 operations in OpenAPI and Postman. |
| 14 | Insurance deployment | PARTIAL | HTTPS overlay and age-based backup/isolated restore scripts exist; encrypted restore previously matched 15 table counts/checksums. External domain, monitoring, production deployment-specific role validation and evaluator approval remain. |
| 15 | Insurance incident simulation | PARTIAL | Production evidence processor verified with isolated Redis: worker kill recovered job, synthetic store failure retried once, one ready transition, duplicate job ID reused. Existing API lifecycle covers expiry, exclusions, duplicate claim/settlement, concurrent approval, missing evidence and denied documents. |

Marks estimate: conservative engineering estimate only, not evaluator-awarded. This session added verified recovery evidence and a focused premium outage test; it does not claim evaluator-awarded marks.

Final sprint conservative engineering estimate (not evaluator score): A01 72, A02 88, A03 88, A04 78, A05 90, A06 82, A07 88, A08 82, A09 80, A10 60, A11 65, A12 80, A13 82, A14 65, A15 78 = **1178/1500 (78.5%)**. The target is not met; accessibility breadth, full coverage reporting and external requirements still limit marks.

Recording readiness: **ready** on the local synthetic-data application. External deployment readiness: **not ready** pending deployment-specific role review, broader security/accessibility evidence, evaluator approval for SeaweedFS, and deployment-specific review.

See [verification](docs/VERIFICATION.md) for executed checks.


## Final high-priority sprint (2026-12-02)

- Runtime database roles verified: app, worker, migrator probes passed; unauthorized DDL/payment writes denied; migrator schema operation allowed, role administration denied. Existing tables retained.
- API: 7/7 Node tests pass, including refresh rotation/replay and logout revocation. Contract check confirms 34 implemented operations in OpenAPI and Postman.
- Frontend: six role workspace checks pass; screenshots in `docs/evidence/final-sprint/`. Vitest 4/4. Live /api/ready returned ready with all dependencies fulfilled. Docker CLI is permission denied in this execution; no service restarted.
- Prior encrypted isolated restore evidence matched all 15 tables; no destructive database operation.
- Remaining: broader accessibility/negative-form coverage, coverage reports, evaluator approval for SeaweedFS, private-repository branch protection/reviewer enforcement, external deployment.
