-- ON CONFLICT(notification_id) DO NOTHING needs read access to its arbiter key.
-- Keep all delivery payload columns unreadable to the restricted worker role.
GRANT SELECT (notification_id) ON sms_deliveries TO insurecore_worker;
