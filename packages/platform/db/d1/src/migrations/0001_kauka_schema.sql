CREATE TABLE `list_items` (
	`id` text PRIMARY KEY NOT NULL,
	`room_id` text NOT NULL,
	`product_id` text,
	`name` text NOT NULL,
	`name_key` text NOT NULL,
	`quantity` integer DEFAULT 1 NOT NULL,
	`category` text NOT NULL,
	`status` text NOT NULL,
	`checked_at` text,
	`checked_by` text,
	`created_by` text NOT NULL,
	`version` integer NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `list_items_room_name_key_unique` ON `list_items` (`room_id`,`name_key`);--> statement-breakpoint
CREATE INDEX `list_items_room_status_idx` ON `list_items` (`room_id`,`status`);--> statement-breakpoint
CREATE TABLE `products` (
	`id` text PRIMARY KEY NOT NULL,
	`room_id` text NOT NULL,
	`name` text NOT NULL,
	`name_key` text NOT NULL,
	`category` text NOT NULL,
	`cycle_mode` text DEFAULT 'auto' NOT NULL,
	`manual_cycle_days` integer,
	`hidden` integer DEFAULT false NOT NULL,
	`snoozed_until` text,
	`version` integer NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `products_room_name_key_unique` ON `products` (`room_id`,`name_key`);--> statement-breakpoint
CREATE TABLE `purchase_records` (
	`id` text PRIMARY KEY NOT NULL,
	`room_id` text NOT NULL,
	`list_item_id` text NOT NULL,
	`product_id` text,
	`product_name` text NOT NULL,
	`quantity` integer NOT NULL,
	`purchased_at` text NOT NULL,
	`purchased_by` text NOT NULL,
	`cancelled_at` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `purchase_records_active_item_unique` ON `purchase_records` (`list_item_id`) WHERE "purchase_records"."cancelled_at" IS NULL;--> statement-breakpoint
CREATE INDEX `purchase_records_room_product_idx` ON `purchase_records` (`room_id`,`product_id`,`purchased_at`);--> statement-breakpoint
CREATE TABLE `room_members` (
	`room_id` text NOT NULL,
	`user_id` text NOT NULL,
	`joined_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `room_members_user_id_unique` ON `room_members` (`user_id`);--> statement-breakpoint
CREATE INDEX `room_members_room_id_idx` ON `room_members` (`room_id`);--> statement-breakpoint
CREATE TABLE `rooms` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_users_app` (
	`id` text PRIMARY KEY NOT NULL,
	`sub` text,
	`email` text NOT NULL,
	`name` text,
	`version` integer NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
INSERT INTO `__new_users_app`("id", "sub", "email", "name", "version", "created_at", "updated_at") SELECT "id", "sub", "email", NULL, "version", "created_at", "updated_at" FROM `users_app`;--> statement-breakpoint
DROP TABLE `users_app`;--> statement-breakpoint
ALTER TABLE `__new_users_app` RENAME TO `users_app`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE UNIQUE INDEX `users_app_sub_unique` ON `users_app` (`sub`);--> statement-breakpoint
CREATE UNIQUE INDEX `users_app_email_unique` ON `users_app` (`email`);