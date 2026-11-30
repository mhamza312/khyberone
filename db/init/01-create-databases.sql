-- One logical database per microservice (database-per-service pattern).
-- Each service creates its own tables on startup (and creates its database itself if this script did not run,
-- e.g. when an older Postgres volume is reused).
CREATE DATABASE auth_db;
CREATE DATABASE user_db;
CREATE DATABASE complaint_db;
CREATE DATABASE notification_db;
CREATE DATABASE citizen_db;
CREATE DATABASE document_db;
