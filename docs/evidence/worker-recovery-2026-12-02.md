# Isolated worker interruption drill — 2026-12-02

- Started a disposable Redis 7 container on loopback port 55440 and a uniquely named BullMQ queue; both were removed after the drill.
- The job used the production `evidenceProcessor` implementation in `api/evidence-worker.mjs`, with synthetic document/object adapters. The first worker was killed while processing; BullMQ reclaimed the stalled job.
- The recovery processor encountered one synthetic object-store interruption, retried, validated PDF bytes, and transitioned the record from queued to ready once.
- Re-enqueueing the same `jobId` returned the existing job rather than creating a duplicate.
- Result: interruption **true**, recovery **true**, retries **1**, final status **ready**, ready transitions **1**, duplicate ID reused **true**. This verifies the production processor and BullMQ recovery in isolation; external provider side effects are not exactly-once.

## Timeline and postmortem

1. Isolated queue started and synthetic work accepted.
2. Worker interruption left the job locked until its lease expired.
3. Replacement worker reclaimed and completed the job after stalled detection.
4. Repeated enqueue with the same ID returned the existing record; queue was drained and removed.

No live worker, Redis instance, or application data was interrupted. No customer or provider integrations were called.
