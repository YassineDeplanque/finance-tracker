-- Forgotten passwords: a recovery key shown once at sign up (only its hash is
-- kept) and a one-time reset link sent by email (only its SHA-256 is kept).
ALTER TABLE `user` ADD COLUMN `recovery_hash` varchar(255) COLLATE utf8mb4_general_ci NULL;
ALTER TABLE `user` ADD COLUMN `reset_token_hash` char(64) COLLATE utf8mb4_general_ci NULL;
ALTER TABLE `user` ADD COLUMN `reset_expires` datetime NULL;
