CREATE TABLE `imported_products` (
	`product_id` int NOT NULL,
	`source` varchar(40) NOT NULL,
	`external_id` varchar(120) NOT NULL,
	`source_url` varchar(700) NOT NULL,
	`source_seller` varchar(120),
	`price_pkr` int NOT NULL,
	`markup_percent` int NOT NULL,
	`is_sample` boolean NOT NULL DEFAULT false,
	`last_checked_at` datetime(3) NOT NULL DEFAULT (CURRENT_TIMESTAMP(3)),
	`created_at` datetime(3) NOT NULL DEFAULT (CURRENT_TIMESTAMP(3)),
	CONSTRAINT `imported_products_product_id` PRIMARY KEY(`product_id`),
	CONSTRAINT `imported_source_uq` UNIQUE(`source`,`external_id`),
	CONSTRAINT `imported_price_chk` CHECK(`imported_products`.`price_pkr` > 0 AND `imported_products`.`markup_percent` >= 0)
);
--> statement-breakpoint
CREATE TABLE `notifications` (
	`id` int AUTO_INCREMENT NOT NULL,
	`user_id` int NOT NULL,
	`type` enum('ORDER','REFUND','SUPPORT','PRICE_DROP','NEW_ITEM','SELLER') NOT NULL,
	`title` varchar(140) NOT NULL,
	`body` varchar(400) NOT NULL,
	`link` varchar(300),
	`read_at` datetime(3),
	`created_at` datetime(3) NOT NULL DEFAULT (CURRENT_TIMESTAMP(3)),
	CONSTRAINT `notifications_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `password_resets` (
	`id` int AUTO_INCREMENT NOT NULL,
	`user_id` int NOT NULL,
	`token_hash` varchar(64) NOT NULL,
	`expires_at` datetime(3) NOT NULL,
	`created_at` datetime(3) NOT NULL DEFAULT (CURRENT_TIMESTAMP(3)),
	CONSTRAINT `password_resets_id` PRIMARY KEY(`id`),
	CONSTRAINT `password_resets_token_uq` UNIQUE(`token_hash`)
);
--> statement-breakpoint
CREATE TABLE `store_follows` (
	`user_id` int NOT NULL,
	`seller_id` int NOT NULL,
	`created_at` datetime(3) NOT NULL DEFAULT (CURRENT_TIMESTAMP(3)),
	CONSTRAINT `store_follows_user_id_seller_id_pk` PRIMARY KEY(`user_id`,`seller_id`)
);
--> statement-breakpoint
ALTER TABLE `imported_products` ADD CONSTRAINT `imported_products_product_id_products_id_fk` FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `notifications` ADD CONSTRAINT `notifications_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `password_resets` ADD CONSTRAINT `password_resets_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `store_follows` ADD CONSTRAINT `store_follows_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `store_follows` ADD CONSTRAINT `store_follows_seller_id_sellers_id_fk` FOREIGN KEY (`seller_id`) REFERENCES `sellers`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `notifications_user_idx` ON `notifications` (`user_id`,`read_at`);--> statement-breakpoint
CREATE INDEX `password_resets_user_idx` ON `password_resets` (`user_id`);