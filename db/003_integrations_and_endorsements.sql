ALTER TABLE endorsements
  ADD COLUMN changes jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN status text NOT NULL DEFAULT 'approved' CHECK(status IN ('pending','approved','rejected')),
  ADD COLUMN decision_note text,
  ADD COLUMN decided_by uuid REFERENCES users,
  ADD COLUMN decided_at timestamptz;

ALTER TABLE payments
  ADD COLUMN provider_status text NOT NULL DEFAULT 'succeeded'
    CHECK(provider_status IN ('pending','succeeded','failed')),
  ADD COLUMN initiated_by uuid REFERENCES users,
  ADD COLUMN attempts integer NOT NULL DEFAULT 1 CHECK(attempts BETWEEN 1 AND 10);

CREATE TABLE payment_provider_events (
  event_id uuid PRIMARY KEY,
  payment_id uuid NOT NULL REFERENCES payments,
  payload_sha256 text NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE notifications
  ADD COLUMN sms_attempts integer NOT NULL DEFAULT 0 CHECK(sms_attempts BETWEEN 0 AND 5),
  ADD COLUMN sms_delivered_at timestamptz,
  ADD COLUMN sms_next_attempt_at timestamptz NOT NULL DEFAULT now();
CREATE INDEX notifications_sms_pending ON notifications(sms_next_attempt_at,id)
  WHERE sms_delivered_at IS NULL AND sms_attempts<5;
CREATE TABLE sms_deliveries (
  notification_id bigint PRIMARY KEY REFERENCES notifications,
  destination text NOT NULL CHECK(destination LIKE 'sandbox:%'),
  provider_reference text NOT NULL UNIQUE,
  delivered_at timestamptz NOT NULL DEFAULT now()
);
