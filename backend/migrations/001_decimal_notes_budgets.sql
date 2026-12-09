-- Run once on an existing database created from the old finance.sql.
-- New databases created from finance.sql already have these changes.

-- Exact money amounts (FLOAT turned 36.90 into 36.900001525878906)
ALTER TABLE `income`   MODIFY `amount` DECIMAL(10,2) NOT NULL;
ALTER TABLE `expenses` MODIFY `amount` DECIMAL(10,2) NOT NULL;

-- Optional note on each transaction
ALTER TABLE `income`   ADD COLUMN `note` VARCHAR(255) NULL AFTER `date`;
ALTER TABLE `expenses` ADD COLUMN `note` VARCHAR(255) NULL AFTER `date`;

-- Monthly budget per expense category
CREATE TABLE IF NOT EXISTS `budget` (
  `id` int NOT NULL AUTO_INCREMENT,
  `user_id` int NOT NULL,
  `category` varchar(255) COLLATE utf8mb4_general_ci NOT NULL,
  `amount` DECIMAL(10,2) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_budget_user_category` (`user_id`, `category`),
  CONSTRAINT `fk_budget_user` FOREIGN KEY (`user_id`) REFERENCES `user` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
