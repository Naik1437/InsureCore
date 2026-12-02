# Operations

## Local diagnostics

Use `docker compose ps` and `docker compose logs --tail=100 api worker premium analytics`. Check `/api/ready` for PostgreSQL, Redis, S3 and Python dependency status. API logs include the response request ID, matched route, and status. `/metrics` (Prometheus text) exposes request, 5xx, 401, 403 and 409 counters plus `insurecore_alert{rule,severity}` gauges. It is reachable on the internal network; through the public proxy it returns 404 unless `Authorization: Bearer $METRICS_TOKEN` is sent. Administrators can call `GET /api/v1/monitoring/alerts`. Rules (`api/monitoring.mjs`): duplicate settlement, settled without succeeded payment, failed unrecovered payout, failed or stuck evidence, premium/engine mismatch, claim review older than 72 h, and authorization-denial spike (`ALERT_DENIAL_THRESHOLD`, default 20 in 5 min). Active alerts are also written as redacted `alert` log lines. Delivery to a pager, email or uptime service requires a deployment target. Incident drills: `docs/incidents/README.md`.

## Email sandbox

The optional Mailpit profile captures SMTP locally. Delivery retries up to five times with exponential delay, using the notification row as a durable dispatch record. The deterministic message ID aids correlation. SMTP acceptance followed by a database interruption can result in repeated delivery. Leave SMTP_HOST unset on future deployed environments unless a trusted sandbox has been configured.

## S3 and integration sandboxes

Local evidence storage uses the free, open source SeaweedFS `mini` container in place of the unavailable MinIO image. The API uses the S3-compatible endpoint and a private local bucket. This is an equivalent provider substitution; the assessment handbook says equivalent providers require evaluator approval and written justification. The storage/architecture change is documented here and in `docs/ARCHITECTURE.md`; obtain and retain evaluator approval before assessment submission.

The local payout adapter creates a pending payment and posts a signed callback to the API. HMAC-SHA256 signs `timestamp + "." + raw JSON`; callbacks older than five minutes, invalid signatures, reused event IDs with different payloads, amount mismatches, and invalid transitions are rejected. SMS delivery is recorded to synthetic `sandbox:<user-id>` destinations in PostgreSQL and never reaches a phone carrier. Both SMS and optional Mailpit email use bounded retry schedules.

Rotate local credentials by generating independent random S3 access/secret and payment webhook secrets, updating the ignored `.env`, then selectively recreating `storage`, `api` and `worker`. Verify `GET /api/ready`, the S3 evidence lifecycle and signed callback tests. Never copy local `.env` values into source control; `.env` is ignored and `.env.example` contains placeholders only.

## Future HTTPS deployment

Use an ARM64 Linux VM with Docker Compose installed and test image and dependency architecture support before switching traffic. Allocate sufficient memory for builds. Point DNS at the VM. Set SITE_ADDRESS to its hostname, PUBLIC_ORIGIN to the corresponding HTTPS origin, SECURE_COOKIES=true, DEMO_MODE=false and use fresh secrets. Configure LISTEN_ADDRESS and PROXY_PORT for public HTTP certificate verification on port 80. Set separate database and object-storage service identities with minimum privileges before real data is introduced. Run `docker compose -f compose.yaml -f deploy/https.yaml up --build --wait` only in an authorized deployment phase. Restrict inbound ports to SSH from the approved administration network and ports 80 and 443. Restrict Python service access to loopback. Validate certificate issuance, docs and readiness through the proxy, verify databases and storage remain private, then run the lifecycle.

## Backup and restore

For a consistent local rehearsal, pause application writes and worker dispatch before taking both snapshots. Install age and set BACKUP_RECIPIENT to an age public recipient. Run `sh scripts/backup.sh` and retain encrypted database and object archives in approved storage. Protect the key separately. Set BACKUP_IDENTITY to the identity file and run `sh scripts/restore-drill.sh backups/TIMESTAMP.database.age`. This creates a timestamped drill database and prints counts of policies, settlements, and audit entries. Restore evidence into an isolated storage volume and verify representative object hashes and authorized downloads before promoting a restore. Record counts, hashes, elapsed time and gaps. The object restore and verification steps require a separate rehearsal.

Existing SQL migrations are immutable after merge. Add a new file named `NNN_name.sql`; the `Migration review` workflow rejects modifications, deletions, and non-versioned additions. CODEOWNERS requests review for database and workflow changes; branch protection enforces the configured status checks and reviewer policy when enabled by repository administrators.

## Incident simulations

| Incident | Reproduce in a disposable demo run | Expected control and evidence |
|---|---|---|
| Duplicate settlement | Send concurrent settlement requests with the same UUID key, then try a second key. | Same persisted payment on replay. Conflict on second key. One settled event and one payment. |
| Incorrect premium | Send a forged premium field when requesting a quote. | Record uses Python calculation. Compare rating version and expected Decimal value to stored quote. |
| Missing evidence | Attempt approval from the assigned review queue before attaching evidence. | Conflict. Claim remains in review and has no approval event. |
| Unauthorized evidence | Request a ready object as an agent or finance officer. | Forbidden through API. Direct object endpoint remains private. |
| Failed claim workflow | Stop the project premium service while submitting a new claim. | Service unavailable response and no new claim. Restart premium and submit again. |
| Worker retry | In a disposable environment, interrupt storage after evidence upload and before processing. | Inspect retry attempts in worker logs and restore storage. If retries exhaust, review the failed record and use the admin retry control. |

The lifecycle test exercises the first four cases. Run the last two only with a disposable local stack and record actual results. Correlate API responses with request IDs and validate persisted transitions before declaring recovery.

## Git and release

Link a tracking issue from each PR. Configure required quality checks and reviewed changes on the protected main branch. Assign repository-specific Code Owners for rating rules, migrations and release automation. Require a review of rule versions and migration rollback before merge. Tag reviewed releases using semantic versions. Configure a production environment reviewer before dispatching the release workflow. The workflow validates a release tag on a runner and waits at the production environment gate when the repository has one configured. External deployment requires the later authorized phase.
