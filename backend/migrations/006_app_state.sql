-- Small values the server keeps between restarts, e.g. when the last email
-- went out (used to keep the Brevo API key from expiring).
CREATE TABLE IF NOT EXISTS `app_state` (
  `name` varchar(64) COLLATE utf8mb4_general_ci NOT NULL,
  `value` varchar(255) COLLATE utf8mb4_general_ci NULL,
  `updated_at` datetime NOT NULL,
  PRIMARY KEY (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
