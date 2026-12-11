-- Raised each time the password changes (or is reset): sign-in tokens carry the
-- value they were issued with, so every older token stops working at once.
ALTER TABLE `user` ADD COLUMN `session_version` int NOT NULL DEFAULT 0;
