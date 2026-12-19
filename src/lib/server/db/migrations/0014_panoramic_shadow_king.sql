CREATE TABLE `expenses` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`spent_at` integer NOT NULL,
	`price_chf` real NOT NULL,
	`category` text NOT NULL,
	`notes` text,
	`created_at` integer NOT NULL
);
