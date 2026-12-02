-- Applied after schema migrations so grants are valid on an empty database.
GRANT SELECT, INSERT ON users TO insurecore_app;
GRANT SELECT, INSERT, UPDATE ON sessions, quotes, policies, endorsements, claims, documents, payments TO insurecore_app;
GRANT SELECT, INSERT ON claim_events, audit, payment_provider_events, sms_deliveries TO insurecore_app;
GRANT SELECT, INSERT ON notifications, products TO insurecore_app;
REVOKE SELECT, UPDATE ON ALL SEQUENCES IN SCHEMA public FROM insurecore_app;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO insurecore_app;

GRANT SELECT ON users TO insurecore_worker;
GRANT SELECT, UPDATE ON documents, notifications TO insurecore_worker;
GRANT INSERT ON sms_deliveries TO insurecore_worker;

ALTER DEFAULT PRIVILEGES FOR ROLE insurecore_migrator IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE ON TABLES TO insurecore_app;
ALTER DEFAULT PRIVILEGES FOR ROLE insurecore_migrator IN SCHEMA public
  GRANT USAGE ON SEQUENCES TO insurecore_app;
