CREATE TABLE `problems` (
	`filename` text PRIMARY KEY UNIQUE,
	`hash` text NOT NULL UNIQUE,
	`vertices` integer NOT NULL,
	`edges` integer NOT NULL,
	`optimal_result` integer
);
