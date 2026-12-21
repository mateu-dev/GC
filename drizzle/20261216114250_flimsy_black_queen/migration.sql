CREATE TABLE `config` (
	`uid` integer PRIMARY KEY AUTOINCREMENT UNIQUE,
	`condition` text NOT NULL,
	`condition_param` integer,
	`init_algorithm` text NOT NULL,
	`init_algorithm_param` integer,
	`tabu_length` integer NOT NULL,
	`createdAt` integer NOT NULL,
	`updatedAt` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `config_parameters_unique` ON `config` (`condition`,ifnull("condition_param", -2147483649),`init_algorithm`,ifnull("init_algorithm_param", -2147483649),`tabu_length`);--> statement-breakpoint
INSERT OR IGNORE INTO `config` (`condition`, `condition_param`, `init_algorithm`, `init_algorithm_param`, `tabu_length`, `createdAt`, `updatedAt`)
SELECT `condition`, `condition_param`, `init_algorithm`, `init_algorithm_param`, `tabu_length`, MIN(`createdAt`), MAX(`updatedAt`)
FROM `runs`
GROUP BY `condition`, `condition_param`, `init_algorithm`, `init_algorithm_param`, `tabu_length`;--> statement-breakpoint
CREATE TABLE `__new_runs` (
	`uid` integer PRIMARY KEY AUTOINCREMENT UNIQUE,
	`problem` text NOT NULL,
	`config` integer NOT NULL,
	`init_colors` integer NOT NULL,
	`init_colisions` integer NOT NULL,
	`init_duration` integer NOT NULL,
	`final_colors` integer NOT NULL,
	`final_colisions` integer NOT NULL,
	`final_duration` integer NOT NULL,
	`createdAt` integer NOT NULL,
	`updatedAt` integer NOT NULL,
	CONSTRAINT `fk_runs_problem_problem_metadata_uid_fk` FOREIGN KEY (`problem`) REFERENCES `problem_metadata`(`uid`),
	CONSTRAINT `fk_runs_config_config_uid_fk` FOREIGN KEY (`config`) REFERENCES `config`(`uid`)
);
--> statement-breakpoint
INSERT INTO `__new_runs`(`uid`, `problem`, `config`, `init_colors`, `init_colisions`, `init_duration`, `final_colors`, `final_colisions`, `final_duration`, `createdAt`, `updatedAt`)
SELECT r.`id`, r.`problem`, c.`uid`, r.`init_colors`, r.`init_colisions`, r.`init_duration`, r.`final_colors`, r.`final_colisions`, r.`final_duration`, r.`createdAt`, r.`updatedAt`
FROM `runs` r
JOIN `config` c
	ON c.`condition` = r.`condition`
	AND c.`condition_param` IS r.`condition_param`
	AND c.`init_algorithm` = r.`init_algorithm`
	AND c.`init_algorithm_param` IS r.`init_algorithm_param`
	AND c.`tabu_length` = r.`tabu_length`;--> statement-breakpoint
DROP TABLE `runs`;--> statement-breakpoint
ALTER TABLE `__new_runs` RENAME TO `runs`;