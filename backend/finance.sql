SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";

DROP TABLE IF EXISTS `budget`;
DROP TABLE IF EXISTS `goal`;
DROP TABLE IF EXISTS `import_rule`;
DROP TABLE IF EXISTS `expenses`;
DROP TABLE IF EXISTS `income`;
DROP TABLE IF EXISTS `recurring`;
DROP TABLE IF EXISTS `expenses`;
CREATE TABLE IF NOT EXISTS `expenses` (
  `id` int NOT NULL AUTO_INCREMENT,
  `amount` decimal(10,2) NOT NULL,
  `category` varchar(255) COLLATE utf8mb4_general_ci NOT NULL,
  `date` date NOT NULL,
  `note` varchar(255) COLLATE utf8mb4_general_ci DEFAULT NULL,
  `user_id` int NOT NULL,
  `recurring_id` int DEFAULT NULL,
  `external_id` varchar(64) COLLATE utf8mb4_general_ci DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `fk_expenses_user` (`user_id`),
  UNIQUE KEY `uq_expenses_external` (`user_id`, `external_id`),
  KEY `fk_expenses_recurring` (`recurring_id`)
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

INSERT INTO `expenses` (`id`, `amount`, `category`, `date`, `user_id`) VALUES
(1, 35, 'Food', '2025-08-31', 1),
(2, 15, 'Restaurant', '2025-09-02', 1),
(3, 25, 'Restaurant', '2025-09-02', 1);

DROP TABLE IF EXISTS `income`;
CREATE TABLE IF NOT EXISTS `income` (
  `id` int NOT NULL AUTO_INCREMENT,
  `amount` decimal(10,2) NOT NULL,
  `source` varchar(255) COLLATE utf8mb4_general_ci NOT NULL,
  `date` date NOT NULL,
  `note` varchar(255) COLLATE utf8mb4_general_ci DEFAULT NULL,
  `user_id` int NOT NULL,
  `recurring_id` int DEFAULT NULL,
  `external_id` varchar(64) COLLATE utf8mb4_general_ci DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `fk_income_user` (`user_id`),
  UNIQUE KEY `uq_income_external` (`user_id`, `external_id`),
  KEY `fk_income_recurring` (`recurring_id`)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

INSERT INTO `income` (`id`, `amount`, `source`, `date`, `user_id`) VALUES
(2, 1400, 'Salary', '2025-09-01', 1);

DROP TABLE IF EXISTS `user`;
CREATE TABLE IF NOT EXISTS `user` (
  `id` int NOT NULL AUTO_INCREMENT,
  `email` varchar(255) COLLATE utf8mb4_general_ci NOT NULL,
  `name` varchar(255) COLLATE utf8mb4_general_ci NOT NULL,
  `lastname` varchar(255) COLLATE utf8mb4_general_ci NOT NULL,
  `password` varchar(255) COLLATE utf8mb4_general_ci NOT NULL,
  `recovery_hash` varchar(255) COLLATE utf8mb4_general_ci NULL,
  `reset_token_hash` char(64) COLLATE utf8mb4_general_ci NULL,
  `reset_expires` datetime NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=7 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

INSERT INTO `user` (`id`, `email`, `name`, `lastname`, `password`) VALUES
(1, 'test@gmail.com', 'test', 'test', '$argon2id$v=19$m=65536,t=3,p=4$fjhLeWdudmItq2mS/C45lg$sWWDidAMlU1qyozcV4UaE+av5CYSFXQtd/gOigtQkJw'),
(2, 'yassine59958@gmail.com', 'Deplanque', 'Yassine', '$argon2id$v=19$m=65536,t=3,p=4$Trt7iTSylxCPhijguG3StA$uiQzSjrEMQDdAKLoPndBrBzlIFQdt3gBAPy7O5ynBbY'),
(3, 'test1@gmail.com', 'test', 'test', '$argon2id$v=19$m=65536,t=3,p=4$DlAVNdRMb6/tqTv/Zp4hzQ$migEQ838QugtAvQPn4Ka9XtKnxWuKGrcZzsc2fw4PPI'),
(4, 'darkaoui@gmail.com', 'Darkaoui', 'Brioit', '$argon2id$v=19$m=65536,t=3,p=4$OPXZX1ZBncmR9WPZb6ITAQ$Te0D/kh2IeovitNgbBArn49fMHb7wYQBdYxqMehh0X8'),
(5, 'werg', 'werg', 'weg', '$argon2id$v=19$m=65536,t=3,p=4$NKoD3TsOrLCINcDeAj2j5A$7HglRcjD6o2fKUgtsVp9hE0eHCBbpQJG1xytvki+hYo'),
(6, 'werh', 'werg', 'wehr', '$argon2id$v=19$m=65536,t=3,p=4$IoFcap329UfQ1+Oqj9uc5w$lC8yutrbgrF8Dh7nGA6Auio/g1ceZecATopMaeKcVZk');

CREATE TABLE IF NOT EXISTS `budget` (
  `id` int NOT NULL AUTO_INCREMENT,
  `user_id` int NOT NULL,
  `category` varchar(255) COLLATE utf8mb4_general_ci NOT NULL,
  `amount` decimal(10,2) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_budget_user_category` (`user_id`, `category`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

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
  KEY `idx_recurring_due` (`active`, `next_date`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS `import_rule` (
  `id` int NOT NULL AUTO_INCREMENT,
  `user_id` int NOT NULL,
  `type` enum('expense','income') COLLATE utf8mb4_general_ci NOT NULL DEFAULT 'expense',
  `keyword` varchar(100) COLLATE utf8mb4_general_ci NOT NULL,
  `category` varchar(255) COLLATE utf8mb4_general_ci NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_import_rule` (`user_id`, `type`, `keyword`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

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
  KEY `idx_goal_user` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

ALTER TABLE `budget`
  ADD CONSTRAINT `fk_budget_user` FOREIGN KEY (`user_id`) REFERENCES `user` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `expenses`
  ADD CONSTRAINT `fk_expenses_user` FOREIGN KEY (`user_id`) REFERENCES `user` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `income`
  ADD CONSTRAINT `fk_income_user` FOREIGN KEY (`user_id`) REFERENCES `user` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `goal`
  ADD CONSTRAINT `fk_goal_user` FOREIGN KEY (`user_id`) REFERENCES `user` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `import_rule`
  ADD CONSTRAINT `fk_import_rule_user` FOREIGN KEY (`user_id`) REFERENCES `user` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `recurring`
  ADD CONSTRAINT `fk_recurring_user` FOREIGN KEY (`user_id`) REFERENCES `user` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `expenses`
  ADD CONSTRAINT `fk_expenses_recurring` FOREIGN KEY (`recurring_id`) REFERENCES `recurring` (`id`) ON DELETE SET NULL;

ALTER TABLE `income`
  ADD CONSTRAINT `fk_income_recurring` FOREIGN KEY (`recurring_id`) REFERENCES `recurring` (`id`) ON DELETE SET NULL;
COMMIT;