CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE TABLE users (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), email text UNIQUE NOT NULL, name text NOT NULL,
 password_hash text NOT NULL, role text NOT NULL CHECK(role IN ('policyholder','agent','underwriter','claims','finance','admin'))
);
CREATE TABLE sessions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES users,
 digest text NOT NULL, expires_at timestamptz NOT NULL, revoked_at timestamptz
);
CREATE TABLE products (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), code text UNIQUE NOT NULL, name text NOT NULL,
 coverage text[] NOT NULL, exclusions text[] NOT NULL DEFAULT '{}',
 base_rate numeric(9,6) NOT NULL CHECK(base_rate > 0),
 deductible numeric(14,2) NOT NULL CHECK(deductible >= 0), rule_version text NOT NULL DEFAULT '2026.1'
);
CREATE TABLE quotes (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), customer_id uuid NOT NULL REFERENCES users,
 created_by uuid NOT NULL REFERENCES users, product_id uuid NOT NULL REFERENCES products,
 sum_insured numeric(14,2) NOT NULL CHECK(sum_insured > 0), premium numeric(14,2) NOT NULL CHECK(premium > 0),
 rating jsonb NOT NULL, status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','declined','issued')),
 decision_note text, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE policies (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), quote_id uuid UNIQUE REFERENCES quotes,
 previous_id uuid UNIQUE REFERENCES policies, customer_id uuid NOT NULL REFERENCES users,
 product_id uuid NOT NULL REFERENCES products, coverage text[] NOT NULL, exclusions text[] NOT NULL,
 deductible numeric(14,2) NOT NULL CHECK(deductible >= 0), sum_insured numeric(14,2) NOT NULL CHECK(sum_insured > 0),
 premium numeric(14,2) NOT NULL CHECK(premium > 0), rule_version text NOT NULL,
 starts_on date NOT NULL, ends_on date NOT NULL CHECK(ends_on >= starts_on),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE endorsements (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), policy_id uuid NOT NULL REFERENCES policies,
 note text NOT NULL, created_by uuid NOT NULL REFERENCES users, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE claims (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), policy_id uuid NOT NULL REFERENCES policies,
 customer_id uuid NOT NULL REFERENCES users, incident_ref text NOT NULL, incident_on date NOT NULL, peril text NOT NULL,
 description text NOT NULL, amount numeric(14,2) NOT NULL CHECK(amount > 0),
 payable numeric(14,2) NOT NULL CHECK(payable >= 0),
 status text NOT NULL DEFAULT 'submitted' CHECK(status IN ('submitted','review','approved','rejected','appealed','settled')),
 assigned_to uuid REFERENCES users, reviewed_at timestamptz, created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(policy_id, incident_ref)
);
CREATE TABLE documents (
 id uuid PRIMARY KEY, claim_id uuid NOT NULL REFERENCES claims, object_key text UNIQUE NOT NULL,
 name text NOT NULL, media_type text NOT NULL, status text NOT NULL DEFAULT 'queued'
 CHECK(status IN ('queued','ready','failed')), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE claim_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), claim_id uuid NOT NULL REFERENCES claims,
 actor_id uuid NOT NULL REFERENCES users, action text NOT NULL, note text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE payments (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), claim_id uuid UNIQUE NOT NULL REFERENCES claims,
 idempotency_key uuid UNIQUE NOT NULL, amount numeric(14,2) NOT NULL CHECK(amount > 0),
 reference text UNIQUE NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE audit (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, actor_id uuid NOT NULL REFERENCES users,
 action text NOT NULL, target_id uuid NOT NULL, request_id uuid NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE FUNCTION reject_audit_mutation() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'Audit history is append-only'; END; $$;
CREATE TRIGGER audit_immutable BEFORE UPDATE OR DELETE OR TRUNCATE ON audit
 FOR EACH STATEMENT EXECUTE FUNCTION reject_audit_mutation();
CREATE INDEX quotes_customer ON quotes(customer_id, created_at DESC);
CREATE INDEX quotes_originator ON quotes(created_by, created_at DESC);
CREATE INDEX policies_customer ON policies(customer_id, created_at DESC);
CREATE INDEX claims_customer ON claims(customer_id, created_at DESC);
CREATE INDEX claims_queue ON claims(status, created_at DESC);
CREATE INDEX documents_claim ON documents(claim_id, status);
CREATE INDEX claim_events_claim ON claim_events(claim_id, created_at DESC);
CREATE TABLE notifications (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, user_id uuid NOT NULL REFERENCES users,
 message text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX notifications_user ON notifications(user_id, created_at DESC);
