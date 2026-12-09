-- Run once on an existing database (after 003). New databases created from
-- finance.sql already have this table.

-- Savings goals: "Holidays, 1 200 € by June". `saved` moves with each deposit
-- or withdrawal; goals are not transactions (saving is not spending).
CREATE TABLE IF NOT EXISTS `goal` (
  `id` int NOT NULL AUTO_INCREMENT,
  `user_id` int NOT NULL,
  `name` varchar(100) COLLATE utf8mb4_general_ci NOT NULL,
  `target` decimal(10,2) NOT NULL,
  `saved` decimal(10,2) NOT NULL DEFAULT 0,
  `deadline` date DEFAULT NULL,
  `color` varchar(16) COLLATE utf8mb4_general_ci NOT NULL DEFAULT '#3b66f5',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_goal_user` (`user_id`),
  CONSTRAINT `fk_goal_user` FOREIGN KEY (`user_id`) REFERENCES `user` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
