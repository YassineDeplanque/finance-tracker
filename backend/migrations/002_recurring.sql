-- Run once on an existing database (after 001). New databases created from
-- finance.sql already have these changes.

-- Subscriptions, recurring bills (rent...) and recurring income (salary...).
-- The server adds a transaction on every due date (next_date) automatically.
CREATE TABLE IF NOT EXISTS `recurring` (
  `id` int NOT NULL AUTO_INCREMENT,
  `user_id` int NOT NULL,
  `kind` enum('subscription','bill','income') COLLATE utf8mb4_general_ci NOT NULL DEFAULT 'bill',
  `name` varchar(100) COLLATE utf8mb4_general_ci NOT NULL,
  `label` varchar(255) COLLATE utf8mb4_general_ci NOT NULL,
  `amount` decimal(10,2) NOT NULL,
  `frequency` enum('weekly','monthly','yearly') COLLATE utf8mb4_general_ci NOT NULL DEFAULT 'monthly',
  `start_date` date NOT NULL,
  `next_date` date NOT NULL,
  `end_date` date DEFAULT NULL,
  `active` tinyint(1) NOT NULL DEFAULT 1,
  `note` varchar(255) COLLATE utf8mb4_general_ci DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_recurring_user` (`user_id`),
  KEY `idx_recurring_due` (`active`, `next_date`),
  CONSTRAINT `fk_recurring_user` FOREIGN KEY (`user_id`) REFERENCES `user` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- Link generated transactions to their recurring payment (kept if it is deleted)
ALTER TABLE `expenses` ADD COLUMN `recurring_id` int NULL AFTER `user_id`;
ALTER TABLE `expenses` ADD KEY `fk_expenses_recurring` (`recurring_id`);
ALTER TABLE `expenses` ADD CONSTRAINT `fk_expenses_recurring` FOREIGN KEY (`recurring_id`) REFERENCES `recurring` (`id`) ON DELETE SET NULL;
ALTER TABLE `income` ADD COLUMN `recurring_id` int NULL AFTER `user_id`;
ALTER TABLE `income` ADD KEY `fk_income_recurring` (`recurring_id`);
ALTER TABLE `income` ADD CONSTRAINT `fk_income_recurring` FOREIGN KEY (`recurring_id`) REFERENCES `recurring` (`id`) ON DELETE SET NULL;
