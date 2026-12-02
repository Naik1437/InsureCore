# PostgreSQL schema and runtime roles

```mermaid
erDiagram
  USERS ||--o{ SESSIONS : authenticates
  USERS ||--o{ QUOTES : requests
  PRODUCTS ||--o{ QUOTES : rates
  QUOTES ||--o| POLICIES : issues
  POLICIES ||--o{ ENDORSEMENTS : changes
  POLICIES ||--o{ CLAIMS : covers
  USERS ||--o{ CLAIMS : submits
  CLAIMS ||--o{ DOCUMENTS : evidences
  CLAIMS ||--o{ CLAIM_EVENTS : transitions
  CLAIMS ||--o| PAYMENTS : settles
  PAYMENTS ||--o{ PAYMENT_PROVIDER_EVENTS : receives
  USERS ||--o{ AUDIT : acts
  USERS ||--o{ NOTIFICATIONS : receives
  NOTIFICATIONS ||--o| SMS_DELIVERIES : delivers
```

The applied additive migrations are `001.sql`, `002_email_delivery.sql`, and `003_integrations_and_endorsements.sql`. User/policy/product/claim relationships use foreign keys; incident references, quote issuance, settlement keys, payment references, provider events, and notification delivery have unique constraints. Claim amount/payable and all monetary amounts are `numeric(14,2)`; product base rates are `numeric(9,6)`. The API locks quote/claim/payment rows inside transactions; unique claim/payment keys prevent duplicates. Indexed queue and ownership reads include `claims_queue`, `claims_customer`, `documents_claim`, `notifications_user` and provider indexes.

`insurecore` remains the local bootstrap administrator and is used only by the `db-roles` bootstrap service. `insurecore_migrator` owns the database schema and runs versioned migrations; it cannot create roles. `insurecore_app` has required table DML and sequence `USAGE`, but no DDL, audit mutation, or sequence-administration privileges. `insurecore_worker` can read users/notifications/documents, update notifications/documents and insert SMS sandbox deliveries; it cannot write payments or perform DDL. Passwords are generated into ignored `.env`, distinct by role, and never included in the API runtime environment except that API receives only its app role URL.

Run `docker compose run --rm db-roles` to apply idempotent role grants, then `docker compose run --rm migrate`. The quality workflow executes `api/db-role-probe.mjs` under each role and verifies allowed and denied statements. Database rows are preserved during bootstrap; it transfers ownership in place and does not reset the volume.
