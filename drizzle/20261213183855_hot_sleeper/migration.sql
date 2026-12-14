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
