# Project status

All 15 assessments were reviewed against the original handbook, ASSESSMENT_SOURCE.txt, and ASSESSMENT_MATRIX.md. Runtime verification was completed locally on 2026-12-02 after Docker/network approval. No external deployment, push, or paid resource was created.

| # | Assessment | Status | Evidence or remaining work |
|---|---|---|---|
| 01 | Insurance frontend | PARTIAL | Clean combined Playwright run passed 8/8 after the configured 60-second login window reset; six roles, lifecycle and mobile overflow covered. Screenshots are in docs/evidence/prompt2/. Comprehensive accessibility review remains. |
| 02 | Insurance backend APIs | IMPLEMENTED | Quotes, issuance, renewal, structured endorsement approval, claim lifecycle and signed payout callback exercised by API integration tests. |
| 03 | Insurance database | IMPLEMENTED | Migrations 001–003 applied; constraints, indexes, endorsement state, callback dedupe and SMS delivery tables verified at runtime. |
| 04 | Insurance access security | PARTIAL | Role/ownership checks, secure evidence permissions, HMAC callback signature/time/replay checks and secret rotation verified. Production identity/DB role separation remains. |
| 05 | Python premium and eligibility engine | PARTIAL | Decimal core and service tests pass (8); hosted audit found vulnerable pytest/Starlette versions, upgraded to FastAPI 0.151.0, Starlette 1.3.0 and pytest 9.0.3. PR audit rerun pending. |
| 06 | FastAPI claims analytics | IMPLEMENTED | Time window, volumes, review timing and high-value indicator in source; service healthy. |
| 07 | Claims workflow engine | IMPLEMENTED | Full persisted synthetic lifecycle passed, including evidence gate, appeal/review states, payment idempotency and signed payout finalization. |
| 08 | Insurance integrations | IMPLEMENTED | Rotated SeaweedFS S3 credential verified (both old key parts rejected); signed/deduplicated payout callback including failed payout recovery; 23 SMS records to synthetic destinations and 23 Mailpit captures. Identity remains a synthetic mock. |
| 09 | Docker insurance stack | IMPLEMENTED | Ten local containers (nine core services plus Mailpit) running; API readiness and service health verified. SeaweedFS provides private S3-compatible storage. |
| 10 | Git change governance | PARTIAL | Private GitHub repository created; main and migration-governance commits pushed. CODEOWNERS and issue/PR templates added; PR #1 open. Required branch protection/reviewer settings remain pending. |
| 11 | Insurance CI/CD | PARTIAL | Quality, migration policy and approval-gated release workflows are configured. Hosted quality first failed on pip-audit and is rerunning after compatible upgrades; branch protection remains pending. |
| 12 | Claims and policy testing | PARTIAL | API 3/3, Python 8/8, Vitest 2/2 and clean combined Playwright 8/8 pass. Browser tests include roles, complete lifecycle and mobile overflow; coverage and direct cross-role API rejection remain. |
| 13 | Insurance API documentation | IMPLEMENTED | Swagger and Postman artifacts plus `docs/INTEGRATIONS.md` describe endorsements, callback signature/replay contract, S3 and SMS sandbox. Runtime callback contract passed. |
| 14 | Insurance deployment | PARTIAL | Reverse proxy and HTTPS overlay exist. Backup restore rehearsal was inconclusive (no usable count evidence); encrypted backup tool `age` is unavailable. Domain, monitoring and verified restore evidence pending. |
| 15 | Insurance incident simulation | PARTIAL | API and browser lifecycle checks passed; full browser suite had one admin login 429 after repeated runs. Worker outage/recovery and verified backup/restore drills remain. |

See [verification](docs/VERIFICATION.md) for executed checks.
