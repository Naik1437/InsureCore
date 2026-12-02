# Project status

All 15 assessments were reviewed against the original handbook, ASSESSMENT_SOURCE.txt, and ASSESSMENT_MATRIX.md. Runtime verification was completed locally on 2026-12-02 after Docker/network approval. No external deployment, push, or paid resource was created.

| # | Assessment | Status | Evidence or remaining work |
|---|---|---|---|
| 01 | Insurance frontend | PARTIAL | Six-role Playwright checks passed; browser lifecycle and mobile overflow check passed. Desktop/mobile screenshots are in docs/evidence/prompt2/. One combined run hit the configured login rate limit (admin 429); broader accessibility/visual review remains. |
| 02 | Insurance backend APIs | IMPLEMENTED | Quotes, issuance, renewal, structured endorsement approval, claim lifecycle and signed payout callback exercised by API integration tests. |
| 03 | Insurance database | IMPLEMENTED | Migrations 001–003 applied; constraints, indexes, endorsement state, callback dedupe and SMS delivery tables verified at runtime. |
| 04 | Insurance access security | PARTIAL | Role/ownership checks, secure evidence permissions, HMAC callback signature/time/replay checks and secret rotation verified. Production identity/DB role separation remains. |
| 05 | Python premium and eligibility engine | PARTIAL | Decimal core and service verified; Python suite passed 8 tests. |
| 06 | FastAPI claims analytics | IMPLEMENTED | Time window, volumes, review timing and high-value indicator in source; service healthy. |
| 07 | Claims workflow engine | IMPLEMENTED | Full persisted synthetic lifecycle passed, including evidence gate, appeal/review states, payment idempotency and signed payout finalization. |
| 08 | Insurance integrations | IMPLEMENTED | Rotated SeaweedFS S3 credential verified (both old key parts rejected); signed/deduplicated payout callback including failed payout recovery; 23 SMS records to synthetic destinations and 23 Mailpit captures. Identity remains a synthetic mock. |
| 09 | Docker insurance stack | IMPLEMENTED | Ten local containers (nine core services plus Mailpit) running; API readiness and service health verified. SeaweedFS provides private S3-compatible storage. |
| 10 | Git change governance | PARTIAL | Local Git initialized and review templates written. Staging failed because .git/index.lock is read-only. GitHub repository rules, code owners, issue linkage and release evidence pending. |
| 11 | Insurance CI/CD | PARTIAL | Quality and gated release validation workflows written. Hosted CI and staging evidence pending. |
| 12 | Claims and policy testing | PARTIAL | API 3/3, Python 8/8, Vitest 2/2; Playwright role suite 6/6, lifecycle 1/1, mobile 1/1 passed individually. Combined run 7/8 because repeated runs exceeded login rate limit (admin 429). |
| 13 | Insurance API documentation | IMPLEMENTED | Swagger and Postman artifacts plus `docs/INTEGRATIONS.md` describe endorsements, callback signature/replay contract, S3 and SMS sandbox. Runtime callback contract passed. |
| 14 | Insurance deployment | PARTIAL | Reverse proxy and HTTPS overlay exist. Backup restore rehearsal was inconclusive (no usable count evidence); encrypted backup tool `age` is unavailable. Domain, monitoring and verified restore evidence pending. |
| 15 | Insurance incident simulation | PARTIAL | API and browser lifecycle checks passed; full browser suite had one admin login 429 after repeated runs. Worker outage/recovery and verified backup/restore drills remain. |

See [verification](docs/VERIFICATION.md) for executed checks.
