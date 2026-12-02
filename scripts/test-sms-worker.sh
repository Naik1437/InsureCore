#!/bin/sh
set -eu

notification_id=$(docker compose exec -T db psql -X -q -v ON_ERROR_STOP=1 -U insurecore -d insurecore -Atc \
  "INSERT INTO notifications(user_id,message)
   SELECT id,'Synthetic CI SMS worker permission regression'
   FROM users WHERE email='policyholder@insurecore.test' RETURNING id")
case "$notification_id" in ''|*[!0-9]*) echo "Could not seed synthetic SMS notification" >&2; exit 1;; esac

for attempt in $(seq 1 30); do
  status=$(docker compose exec -T db psql -X -v ON_ERROR_STOP=1 -U insurecore -d insurecore -Atc \
    "SELECT CASE WHEN n.sms_delivered_at IS NOT NULL AND s.notification_id IS NOT NULL
      AND s.destination='sandbox:'||n.user_id::text THEN 'delivered' ELSE 'pending' END
     FROM notifications n LEFT JOIN sms_deliveries s ON s.notification_id=n.id WHERE n.id=$notification_id")
  if [ "$status" = delivered ]; then
    echo "Restricted worker delivered synthetic SMS notification $notification_id"
    exit 0
  fi
  sleep 1
done
echo "Restricted worker did not deliver synthetic SMS notification $notification_id" >&2
exit 1
