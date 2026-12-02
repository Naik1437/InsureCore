# Architecture

```mermaid
flowchart LR
  User[Six role workspaces] --> Caddy
  Caddy --> Web[Next.js App Router]
  Caddy --> API[Express v1 API]
  API --> DB[(PostgreSQL)]
  API --> Rating[FastAPI rating and eligibility]
  API --> Analytics[FastAPI claim analytics]
  API --> S3[(Private evidence bucket)]
  Worker[Document worker] --> DB
  Worker --> S3
  Worker <--> Redis[(BullMQ and Redis)]
```

```mermaid
erDiagram
  USERS ||--o{ SESSIONS : holds
  USERS ||--o{ QUOTES : insured
  PRODUCTS ||--o{ QUOTES : rated
  QUOTES ||--o| POLICIES : issues
  POLICIES o|--o| POLICIES : renews
  POLICIES ||--o{ ENDORSEMENTS : records
  POLICIES ||--o{ CLAIMS : covers
  CLAIMS ||--o{ DOCUMENTS : contains
  CLAIMS ||--o{ CLAIM_EVENTS : records
  CLAIMS ||--o| PAYMENTS : settles
  USERS ||--o{ AUDIT : acts
  USERS ||--o{ NOTIFICATIONS : receives
```

```mermaid
sequenceDiagram
  participant UI as Role workspace
  participant API as Express
  participant Calc as Rating FastAPI
  participant DB as PostgreSQL
  participant Store as SeaweedFS S3
  participant W as Document worker
  UI->>API: Request a quote
  API->>Calc: Exact sum insured, product rate and rule version
  Calc-->>API: Calculated premium
  API->>DB: Store quote and audit event
  UI->>API: Underwrite and issue
  API->>DB: Lock quote and snapshot policy terms
  UI->>API: Submit claim and upload evidence
  API->>Calc: Validate date, coverage and payable
  API->>Store: Upload private evidence
  API->>DB: Persist claim and queued evidence
  W->>DB: Find queued evidence and update processing state
  W->>Store: Validate evidence using Redis-backed job
  UI->>API: Assess and settle
  API->>DB: Lock claim and commit transition, payment and audit
```

Express owns business records. Analytics receives bounded, deidentified claim facts from Express and has no database credentials. Rating is stateless. The interface consumes REST using TanStack Query and refetches affected queries on writes. Caddy keeps browser session requests same-origin and SeaweedFS S3, Redis, and PostgreSQL unexposed. SeaweedFS `mini` is the free Apache-2.0 local substitute for the unavailable MinIO image; the original assessment requires written evaluator approval for an equivalent provider. That approval remains to be obtained and is not represented as granted.

Parameterized SQL through pg makes lock scope and data constraints explicit. PostgreSQL row locks serialize quote issue, claim assessment, and settlement. Uniqueness keys protect quote issuance, renewal, incident references, and payment creation. The payment key belongs to one claim and repeat requests with that exact key return the persisted payment. A claim lacking ready evidence remains under review. Audit entries share each sensitive transition’s transaction. The audit trigger blocks mutation during ordinary database use. Production should provision a separate migration owner and restricted runtime DB role to protect against owner-level bypass.

Policy effective and expiry dates are inclusive. The currently configured product supplies the rate and deductible, and issue snapshots claim eligibility terms. Payable is the lesser of reported loss or the coverage limit, minus deductible. All authoritative monetary computations use Decimal or PostgreSQL exact numeric values. Analytics covers the most recent 30 days, capped at 5,000 claims, and flags claims at or above ₹100,000. This flag is for review.

The documents table acts as a durable dispatch source. The worker enqueues by document UUID, retries a failed job with exponential backoff, and uses conditional updates for processing. The payout adapter creates a pending sandbox payment; an HMAC-SHA256 callback with a five-minute timestamp window and unique event ID must settle it. SMS notifications use a durable retry outbox and record delivery to synthetic `sandbox:<user-id>` destinations without transmitting to a phone carrier. Object upload can leave an orphan if storage succeeds and PostgreSQL commit fails. A restricted operations job to reconcile orphan objects is pending. Evidence validation currently checks file signatures. Production evidence ingestion needs a quarantine and content scanning service.
