ALTER TABLE `problems` RENAME TO `problem_metadata`;--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_problem_metadata` (
	`hash` text PRIMARY KEY UNIQUE,
	`filename` text UNIQUE,
	`vertices` integer NOT NULL,
	`edges` integer NOT NULL,
	`optimal_result` integer
);
--> statement-breakpoint
INSERT INTO `__new_problem_metadata`(`filename`, `hash`, `vertices`, `edges`, `optimal_result`) SELECT `filename`, `hash`, `vertices`, `edges`, `optimal_result` FROM `problem_metadata`;--> statement-breakpoint
DROP TABLE `problem_metadata`;--> statement-breakpoint
ALTER TABLE `__new_problem_metadata` RENAME TO `problem_metadata`;--> statement-breakpoint
PRAGMA foreign_keys=ON;