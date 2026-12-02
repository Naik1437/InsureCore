# Local integration contracts

All values are synthetic. The local adapters do not contact real financial, identity, email or SMS providers.

## S3-compatible evidence

SeaweedFS `mini` exposes the S3 API inside the Compose network at `http://storage:9000`, using `.env` S3 credentials and the private `insurecore-evidence` bucket. The credentials are not exposed through a published port. Rotate both S3 key values in ignored `.env` and selectively recreate `storage`, `api`, and `worker`.

## Payout sandbox callback

`POST /api/v1/integrations/payments/callback` accepts a strict JSON body:

```json
{
  "event_id": "UUID",
  "reference": "SIM-<claim UUID>[-<attempt>]",
  "amount": "2000.20",
  "status": "succeeded"
}
```

Send `X-Payment-Timestamp` as Unix seconds or milliseconds and `X-Payment-Signature` as lowercase or uppercase hex HMAC-SHA256 over the exact UTF-8 request bytes prefixed by `<timestamp>.`. The secret is `PAYMENT_WEBHOOK_SECRET`, independent of session, database, and S3 secrets. Timestamps have a five-minute acceptance window. The receiver compares signatures in constant time, checks the payment amount, and stores each event ID and payload hash in the same transaction as payment and claim transitions. Exact event replay returns an accepted duplicate; identifier reuse with different content, invalid signatures, stale timestamps, and mismatched amounts are rejected. In `DEMO_MODE=true`, finance can request `{"sandbox_result":"failed"}` during settlement to exercise recovery; the claim stays approved, replay with the same key returns that failed attempt, and a new key creates a bounded retry. This outcome control is rejected outside demo mode.

Webhook delivery retries: the sandbox redelivers the *same* signed event (same `event_id` and payload, fresh timestamp and signature, `X-Delivery-Attempt` header) after network errors or 5xx responses, up to 3 attempts with exponential backoff. 4xx responses are permanent and are not retried. Redelivery is idempotent because the receiver deduplicates by `event_id`. Covered by `api/test/payment-delivery.test.mjs`.

## SMS sandbox

Each customer notification is polled from PostgreSQL by the worker and retried with exponential delay up to five attempts. Delivery records use `sandbox:<user UUID>` destinations and `SMS-<notification ID>` references. No phone number or carrier request is used. `SMS_SANDBOX_FAIL_ATTEMPTS` can inject a bounded number of local transient failures for a disposable rehearsal.

## Endorsement lifecycle

An agent posts a note and one or more changes (`sum_insured`, `deductible`, or a complete `coverage` list) to `POST /api/v1/policies/{id}/endorsements`. This creates a pending request and an audit event. An underwriter posts `decision` (`approved` or `rejected`) and a note to `POST /api/v1/endorsements/{id}/decision`. Approval applies the requested changes to the policy under row locks in the same transaction as the decision and audit record. A second decision is rejected.

## Classification (A08)

| Integration | What runs | Classification | Requirement wording |
|---|---|---|---|
| Payment | In-repo signed payout sandbox (`api/payment-sandbox.mjs`): HMAC webhook, replay dedupe, delivery retry, failed-payout recovery | **Local simulator**, not a third-party sandbox | "payment sandbox"; "use synthetic data and sandbox services"; "do not process real payments" |
| Object storage | SeaweedFS S3 API, private bucket, anonymous list/get → 403 | **Real S3-compatible store**, self-hosted substitute | "object storage". Provider substitution needs evaluator approval (below) |
| Identity | `SYN-` synthetic reference validated, not persisted, audited as `customer.mock_identity_verified` | **Mock**, as the requirement asks | "identity verification mock" |
| Email | Mailpit SMTP sandbox | **Real SMTP sandbox** (self-hosted) | "email/SMS sandbox" |
| SMS | Worker writes delivery records to `sandbox:` destinations with retry | **Local simulator**; no carrier | "email/SMS sandbox" |

A hosted third-party sandbox, such as Stripe test mode or Twilio test credentials, needs account registration. No such account or credential exists in this workspace, so none is claimed.

## Evaluator approval

SeaweedFS replaces the unavailable MinIO image for local S3 compatibility. The assessment handbook requires evaluator approval and a written equivalence explanation for provider substitutions. The rationale is documented here and in `docs/ARCHITECTURE.md`; obtain and attach the evaluator’s approval before submission. No such approval is claimed here.
