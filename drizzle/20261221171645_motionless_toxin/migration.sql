CREATE TABLE `runs` (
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
CREATE TABLE `config` (
	`uid` integer PRIMARY KEY AUTOINCREMENT UNIQUE,
	`init_algorithm_type` text NOT NULL,
	`init_algorithm_config` text NOT NULL,
	`condition_type` text NOT NULL,
	`condition_config` text NOT NULL,
	`tabu_length` integer NOT NULL,
	`createdAt` integer NOT NULL,
	`updatedAt` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `problem_metadata` (
	`uid` text PRIMARY KEY UNIQUE,
	`filename` text UNIQUE,
	`origin` text DEFAULT 'Unknown',
	`vertices` integer NOT NULL,
	`edges` integer NOT NULL,
	`optimal_result` integer,
	`createdAt` integer NOT NULL,
	`updatedAt` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `config_parameters_unique` ON `config` (`condition_config`,`init_algorithm_config`,`tabu_length`);