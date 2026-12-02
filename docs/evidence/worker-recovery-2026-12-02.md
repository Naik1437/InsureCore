# Isolated worker interruption drill — 2026-12-02

- Started a disposable Redis 7 container on loopback port 55440 and a uniquely named BullMQ queue.
- Enqueued synthetic job `same-job`; confirmed worker pickup, then forcibly interrupted that worker process while it held the job.
- Started a replacement worker with a 1-second stalled check and 2-second lock. BullMQ reclaimed and completed the same job.
- Re-enqueueing the same `jobId` returned the existing job; it did not create a duplicate.
- Result: worker interrupted **true**, recovered **true**, replacement executions **1**, duplicate ID reused **true**. Temporary Redis and queue were removed. This proves BullMQ stalled-job recovery and ID de-duplication in isolation; it does not establish exactly-once side effects across external providers.

## Timeline and postmortem

1. Isolated queue started and synthetic work accepted.
2. Worker interruption left the job locked until its lease expired.
3. Replacement worker reclaimed and completed the job after stalled detection.
4. Repeated enqueue with the same ID returned the existing record; queue was drained and removed.

No live worker, Redis instance, or application data was interrupted. No customer or provider integrations were called.
