CREATE TABLE `attachments` (
	`id` text PRIMARY KEY NOT NULL,
	`task` text NOT NULL,
	`path` text NOT NULL,
	FOREIGN KEY (`task`) REFERENCES `tasks`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `bug_details` (
	`task` text PRIMARY KEY NOT NULL,
	`severity` text NOT NULL,
	`details` text NOT NULL,
	FOREIGN KEY (`task`) REFERENCES `tasks`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `time_entries` (
	`id` text PRIMARY KEY NOT NULL,
	`task` text,
	`title` text NOT NULL,
	`projectName` text NOT NULL,
	`start` integer NOT NULL,
	`end` integer,
	`mode` text NOT NULL,
	`duration` integer NOT NULL,
	`review` integer NOT NULL,
	FOREIGN KEY (`task`) REFERENCES `tasks`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `single_timer` ON `time_entries` ((1)) WHERE end is null;--> statement-breakpoint
CREATE INDEX `times` ON `time_entries` (`start`);--> statement-breakpoint
CREATE TABLE `note_folders` (
	`name` text PRIMARY KEY NOT NULL
);
--> statement-breakpoint
CREATE TABLE `daily_journals` (
	`day` text PRIMARY KEY NOT NULL,
	`body` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `notes` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`created` integer NOT NULL,
	`updated` integer NOT NULL,
	`state` text NOT NULL,
	`details` text NOT NULL,
	`project` text,
	`folder` text,
	`body` text NOT NULL,
	FOREIGN KEY (`project`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`folder`) REFERENCES `note_folders`(`name`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `task_progress_notes` (
	`id` integer PRIMARY KEY NOT NULL,
	`task` text NOT NULL,
	`at` integer NOT NULL,
	`body` text NOT NULL,
	FOREIGN KEY (`task`) REFERENCES `tasks`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `projects` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`created` integer NOT NULL,
	`updated` integer NOT NULL,
	`state` text NOT NULL,
	`details` text NOT NULL,
	`color` text NOT NULL,
	`status` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `recurring_rules` (
	`task` text PRIMARY KEY NOT NULL,
	`frequency` text NOT NULL,
	FOREIGN KEY (`task`) REFERENCES `tasks`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `reminders` (
	`task` text PRIMARY KEY NOT NULL,
	`at` integer NOT NULL,
	`sent` integer NOT NULL,
	FOREIGN KEY (`task`) REFERENCES `tasks`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `reports` (
	`period` text PRIMARY KEY NOT NULL,
	`body` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `settings` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `code_snippets` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`created` integer NOT NULL,
	`updated` integer NOT NULL,
	`state` text NOT NULL,
	`details` text NOT NULL,
	`project` text,
	`language` text NOT NULL,
	`body` text NOT NULL,
	FOREIGN KEY (`project`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE TABLE `tags` (
	`name` text PRIMARY KEY NOT NULL
);
--> statement-breakpoint
CREATE TABLE `task_activities` (
	`id` integer PRIMARY KEY NOT NULL,
	`task` text,
	`at` integer NOT NULL,
	`event` text NOT NULL,
	`snapshot` text NOT NULL,
	FOREIGN KEY (`task`) REFERENCES `tasks`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `history` ON `task_activities` (`at`);--> statement-breakpoint
CREATE TABLE `task_checklists` (
	`id` integer PRIMARY KEY NOT NULL,
	`task` text NOT NULL,
	`label` text NOT NULL,
	`done` integer NOT NULL,
	FOREIGN KEY (`task`) REFERENCES `tasks`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `task_dependencies` (
	`task` text NOT NULL,
	`dependency` text NOT NULL,
	PRIMARY KEY(`task`, `dependency`),
	FOREIGN KEY (`task`) REFERENCES `tasks`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`dependency`) REFERENCES `tasks`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `task_tags` (
	`task` text NOT NULL,
	`tag` text NOT NULL,
	PRIMARY KEY(`task`, `tag`),
	FOREIGN KEY (`task`) REFERENCES `tasks`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`tag`) REFERENCES `tags`(`name`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `tasks` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`created` integer NOT NULL,
	`updated` integer NOT NULL,
	`state` text NOT NULL,
	`details` text NOT NULL,
	`project` text,
	`parent` text,
	`type` text NOT NULL,
	`status` text NOT NULL,
	`priority` text NOT NULL,
	`planned` text NOT NULL,
	`due` text NOT NULL,
	`position` integer NOT NULL,
	`completed` integer,
	FOREIGN KEY (`project`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`parent`) REFERENCES `tasks`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `agenda` ON `tasks` (`state`,`planned`,`due`);--> statement-breakpoint
CREATE INDEX `board` ON `tasks` (`project`,`status`,`position`);