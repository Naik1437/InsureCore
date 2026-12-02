#!/bin/sh
# Controlled SMS failure-and-retry rehearsal. The worker is recreated with SMS_SANDBOX_FAIL_ATTEMPTS=2
# and no rebuild. Retry backoff is in minutes, so the fixture moves sms_next_attempt_at to now()
# after each observed failure to simulate elapsed time. The worker is then restored to 0.
set -eu
cd "$(dirname "$0")/.."
sql() { docker compose exec -T db psql -X -q -v ON_ERROR_STOP=1 -U insurecore -d insurecore -Atc "$1"; }
restore() { SMS_SANDBOX_FAIL_ATTEMPTS=0 docker compose up -d --no-deps --no-build worker >/dev/null 2>&1; }
trap restore EXIT
SMS_SANDBOX_FAIL_ATTEMPTS=2 docker compose up -d --no-deps --no-build --wait worker >/dev/null 2>&1
id=$(sql "INSERT INTO notifications(user_id,message,email_delivered_at) SELECT id,'Synthetic SMS retry rehearsal',now() FROM users WHERE email='policyholder@insurecore.test' RETURNING id")
echo "seeded notification $id (email pre-marked delivered to isolate SMS)"
seen=0
for i in $(seq 1 60); do
  row=$(sql "SELECT sms_attempts||' '||(sms_delivered_at IS NOT NULL) FROM notifications WHERE id=$id")
  attempts=${row% *}; delivered=${row#* }
  if [ "$attempts" != "$seen" ]; then echo "$(date -u +%T) attempts=$attempts delivered=$delivered"; seen=$attempts; fi
  [ "$delivered" = true ] && break
  sql "UPDATE notifications SET sms_next_attempt_at=now() WHERE id=$id AND sms_delivered_at IS NULL AND sms_next_attempt_at>now()" >/dev/null
  sleep 1
done
rows=$(sql "SELECT count(*) FROM sms_deliveries WHERE notification_id=$id")
dest=$(sql "SELECT count(*) FROM sms_deliveries WHERE notification_id=$id AND destination LIKE 'sandbox:%'")
echo "final attempts=$attempts delivered=$delivered delivery_rows=$rows sandbox_destinations=$dest"
[ "$delivered" = true ] && [ "$attempts" -le 5 ] && [ "$attempts" -ge 2 ] && [ "$rows" = 1 ] && [ "$dest" = 1 ] \
  && echo "PASS: bounded retry, eventual delivery, exactly one delivery record" || { echo FAIL; exit 1; }
