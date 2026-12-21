CREATE TABLE `runs` (
	`id` integer PRIMARY KEY AUTOINCREMENT UNIQUE,
	`problem` text,
	`init_colors` integer NOT NULL,
	`init_colisions` integer NOT NULL,
	`init_duration` integer NOT NULL,
	`final_colors` integer NOT NULL,
	`final_colisions` integer NOT NULL,
	`final_duration` integer NOT NULL,
	`condition` text NOT NULL,
	`condition_param` integer,
	`init_algorithm` text NOT NULL,
	`init_algorithm_param` integer,
	`tabu_length` integer NOT NULL,
	`createdAt` integer NOT NULL,
	`updatedAt` integer NOT NULL,
	CONSTRAINT `fk_runs_problem_problem_metadata_uid_fk` FOREIGN KEY (`problem`) REFERENCES `problem_metadata`(`uid`)
);
