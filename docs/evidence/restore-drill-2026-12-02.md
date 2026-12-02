# Encrypted backup and isolated restore evidence — 2026-12-02

- Source: live `insurecore` database; custom-format `pg_dump` (PostgreSQL 16).
- Encryption: Node.js built-in AES-256-GCM; 256-bit random key and 96-bit random nonce. Authentication tag was verified during decryption before restore. The key and dump were held only in a local temporary directory and were not committed.
- Restore target: fresh disposable `postgres:16-alpine` container/database `insurecore_restore`; the application database was not overwritten or restarted.
- Result: `pg_restore` succeeded. All 15 public tables matched by row count and MD5 of canonically JSON-rendered rows sorted by row JSON.

| Table | Rows | MD5 row-set checksum |
|---|---:|---|
| audit | 152 | 723995eec3c548b426ae2c54f167a96c |
| claim_events | 31 | 04e6bb54f73a027e4b1c3d0a04c01c76 |
| claims | 11 | 794647c460cd26676ec9095f68eb3e5d |
| documents | 11 | 42bf15c7a60a82843d19a5f6bb2d5756 |
| endorsements | 7 | b1b42082e46a49e1a449e56a5551ffbb |
| notifications | 54 | 2b15a754d68548461069255c25a7f735 |
| payment_provider_events | 22 | f4227aaeb1cd74d6db1e9bf2c29f44cf |
| payments | 10 | 18e515b2d5cd3b89e7b182e4c218af39 |
| policies | 23 | fed50ec8237bd6005cc8648555744f80 |
| products | 3 | 7cac78528e5bad3462835c950a19f652 |
| quotes | 30 | c3ba31963b000f768fb382e740298a05 |
| schema_migrations | 3 | d7428744ad435c446d5708ae09d3cd18 |
| sessions | 142 | 449a51ebebe1f54d7afc99107e856354 |
| sms_deliveries | 54 | 7fb1a02a52bd1b68b65c6a6b0524352b |
| users | 6 | c26247661cd598225092d89f27b95557 |

These are verification checksums, not cryptographic signatures. The encrypted archive and its key were intentionally not retained as deliverables.
