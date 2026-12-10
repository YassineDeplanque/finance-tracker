-- Run once on an existing database (after 002). New databases created from
-- finance.sql already have these changes.

-- Id of the bank statement line a transaction was imported from (OFX FITID or a
-- hash of date + amount + label): the same line is never imported twice.
ALTER TABLE `expenses` ADD COLUMN `external_id` varchar(64) COLLATE utf8mb4_general_ci NULL AFTER `recurring_id`;
ALTER TABLE `expenses` ADD UNIQUE KEY `uq_expenses_external` (`user_id`, `external_id`);
ALTER TABLE `income` ADD COLUMN `external_id` varchar(64) COLLATE utf8mb4_general_ci NULL AFTER `recurring_id`;
ALTER TABLE `income` ADD UNIQUE KEY `uq_income_external` (`user_id`, `external_id`);

-- Categories learnt from imports: a label containing `keyword` goes to `category`
-- (an expense category, or the income source).
CREATE TABLE IF NOT EXISTS `import_rule` (
  `id` int NOT NULL AUTO_INCREMENT,
  `user_id` int NOT NULL,
  `type` enum('expense','income') COLLATE utf8mb4_general_ci NOT NULL DEFAULT 'expense',
  `keyword` varchar(100) COLLATE utf8mb4_general_ci NOT NULL,
  `category` varchar(255) COLLATE utf8mb4_general_ci NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_import_rule` (`user_id`, `type`, `keyword`),
  CONSTRAINT `fk_import_rule_user` FOREIGN KEY (`user_id`) REFERENCES `user` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
