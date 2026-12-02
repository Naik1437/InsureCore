ALTER TABLE notifications ADD COLUMN email_attempts integer NOT NULL DEFAULT 0 CHECK(email_attempts BETWEEN 0 AND 5);
ALTER TABLE notifications ADD COLUMN email_delivered_at timestamptz;
ALTER TABLE notifications ADD COLUMN email_next_attempt_at timestamptz NOT NULL DEFAULT now();
CREATE INDEX notifications_email_pending ON notifications(email_next_attempt_at,id)
  WHERE email_delivered_at IS NULL AND email_attempts<5;
