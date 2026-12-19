CREATE TABLE `expense_categories` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `expense_categories_name_unique` ON `expense_categories` (`name`);--> statement-breakpoint
-- Hand-edited: seed the categories that used to be hard-coded, then rebuild `expenses` so
-- existing rows keep their category. SQLite cannot add a NOT NULL column to a table with rows.
-- Nothing references `expenses`, so dropping it inside the transaction is safe.
INSERT INTO `expense_categories` (`id`, `name`, `created_at`, `updated_at`) VALUES
	(1, 'Bienenhaus', CAST(strftime('%s', 'now') AS integer), CAST(strftime('%s', 'now') AS integer)),
	(2, 'Beuten + Zubehör', CAST(strftime('%s', 'now') AS integer), CAST(strftime('%s', 'now') AS integer)),
	(3, 'Futter', CAST(strftime('%s', 'now') AS integer), CAST(strftime('%s', 'now') AS integer)),
	(4, 'Werkzeug', CAST(strftime('%s', 'now') AS integer), CAST(strftime('%s', 'now') AS integer)),
	(5, 'Medikamente', CAST(strftime('%s', 'now') AS integer), CAST(strftime('%s', 'now') AS integer)),
	(6, 'Kleidung', CAST(strftime('%s', 'now') AS integer), CAST(strftime('%s', 'now') AS integer));
--> statement-breakpoint
CREATE TABLE `__new_expenses` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`spent_at` integer NOT NULL,
	`price_chf` real NOT NULL,
	`category_id` integer NOT NULL,
	`notes` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`category_id`) REFERENCES `expense_categories`(`id`) ON UPDATE no action ON DELETE restrict
);
--> statement-breakpoint
INSERT INTO `__new_expenses` (`id`, `spent_at`, `price_chf`, `category_id`, `notes`, `created_at`)
SELECT `id`, `spent_at`, `price_chf`,
	CASE `category`
		WHEN 'bienenhaus' THEN 1
		WHEN 'beuten_zubehoer' THEN 2
		WHEN 'futter' THEN 3
		WHEN 'werkzeug' THEN 4
		WHEN 'medikamente' THEN 5
		WHEN 'kleidung' THEN 6
	END,
	`notes`, `created_at`
FROM `expenses`;
--> statement-breakpoint
DROP TABLE `expenses`;--> statement-breakpoint
ALTER TABLE `__new_expenses` RENAME TO `expenses`;
