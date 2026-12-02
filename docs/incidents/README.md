# A15 incident exercises

All exercises use synthetic data on the local Docker stack. Reproduce with:

```sh
(cd api && node --test test/lifecycle.test.mjs)   # creates synthetic settled claims/evidence; asserts containment controls
node scripts/incident-drill.mjs                   # detection drill; faults injected only inside BEGIN ... ROLLBACK
```

Recorded run: [drill-output-2026-12-03.txt](drill-output-2026-12-03.txt) (all checks passed, lifecycle test 1/1 passed immediately before).

**Method and limits.** Containment and recovery controls are proven by the API lifecycle test (real requests, real persistence). Detection is proven by injecting each fault into a database transaction that is rolled back, then evaluating the same alert rule that `/metrics` and `GET /v1/monitoring/alerts` use (`api/monitoring.mjs`). Faults were *simulated*; no real production incident occurred. Alert delivery to a pager/email is not configured — alerts surface as metrics gauges, an admin API and `alert` structured log lines.

| ID | Incident | Detection (rule) | Containment / prevention control | Recovery & verification |
|---|---|---|---|---|
| INC-01 | Duplicate settlement | `duplicate_settlement` (critical): >1 `claim.settled` audit per claim. Drill 0→1→0. | `payments.claim_id UNIQUE`, `idempotency_key UNIQUE`, `FOR UPDATE` on claim (`api/claims.mjs`), callback event dedupe. Lifecycle test: concurrent same-key settle → one payment; new key → 409; concurrent callback replay → one `duplicate:false`, one `duplicate:true`. | Payment rows=1, settled events=1 for investigated claim; alert back to 0. |
| INC-02 | Incorrect premium | `premium_rating_mismatch` (high): stored premium ≠ engine `rating.premium`. Drill 0→1→0. | Server ignores client-supplied premium (lifecycle sends `premium:'1.00'`, stored `2500.00`); engine is Decimal with explicit rule version recorded in `rating`. | Investigation compares engine record (`2500.00 v2026.1 x1.00`) with stored value; correction = re-quote under the recorded version. |
| INC-03 | Missing claim evidence | `evidence_stuck_queued` (medium) and `evidence_processing_failed` (medium). Drill 0→1→0. Baseline genuinely shows 3 failed fixture documents. | Approval requires a `ready` document — lifecycle asserts 409 *"At least one processed document is required"* and claim stays `review`. Worker kill/retry recovery: `docs/evidence/worker-recovery-2026-12-02.md`. | Policyholder re-uploads; worker retries; approval succeeds only after `ready`. |
| INC-04 | Unauthorized document access | `authorization_denial_spike` (high): ≥20 403s in 5 min (in-process). Drill: 22 agent reads all 403, window count 26, alert active. | Role + claim-scope checks; finance/agent document reads 403 in lifecycle test; `security-boundaries.test.mjs`. | Authorized claims officer read returned 200 after the spike — legitimate access unaffected. |
| INC-05 | Failed claim workflow | `settled_without_payment` (critical) and `payout_failed_unrecovered` (high). Drill 0→1→0. | Claim moves to `settled` only on a succeeded signed callback; failed payout keeps claim `approved`. | Lifecycle test: failed payout → same key returns failed → new key retries (attempts=2) → settled exactly once. |

## Post-incident prevention

- Alert rules run on every metrics scrape and admin alert request; regression coverage in `api/test/monitoring-redaction.test.mjs` and `api/test/lifecycle.test.mjs`.
- Diagnostics are redacted (`api/redact.mjs`): secrets, tokens, identity references are removed; emails and SMS destinations masked.
- `/metrics` is not reachable through the public proxy without `METRICS_TOKEN`.
