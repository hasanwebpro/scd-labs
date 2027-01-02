-- Temu clone database schema (MySQL 8), exported from the running database.
-- The application creates it from apps/server/src/db/migrations.
SET FOREIGN_KEY_CHECKS = 0;

CREATE TABLE `addresses` (
  `id` int NOT NULL AUTO_INCREMENT,
  `user_id` int NOT NULL,
  `full_name` varchar(80) NOT NULL,
  `phone` varchar(40) NOT NULL,
  `line1` varchar(120) NOT NULL,
  `line2` varchar(120) DEFAULT NULL,
  `city` varchar(80) NOT NULL,
  `state` varchar(80) NOT NULL,
  `postal_code` varchar(12) NOT NULL,
  `country` varchar(60) NOT NULL,
  `is_default` tinyint(1) NOT NULL DEFAULT '0',
  `created_at` datetime(3) NOT NULL DEFAULT (now(3)),
  PRIMARY KEY (`id`),
  KEY `addresses_user_idx` (`user_id`),
  CONSTRAINT `addresses_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `audit_logs` (
  `id` int NOT NULL AUTO_INCREMENT,
  `actor_id` int DEFAULT NULL,
  `action` varchar(60) NOT NULL,
  `entity` varchar(40) NOT NULL,
  `entity_id` int DEFAULT NULL,
  `details` text,
  `created_at` datetime(3) NOT NULL DEFAULT (now(3)),
  PRIMARY KEY (`id`),
  KEY `audit_logs_actor_id_users_id_fk` (`actor_id`),
  KEY `audit_created_idx` (`created_at`),
  CONSTRAINT `audit_logs_actor_id_users_id_fk` FOREIGN KEY (`actor_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `banners` (
  `id` int NOT NULL AUTO_INCREMENT,
  `title` varchar(80) NOT NULL,
  `subtitle` varchar(140) DEFAULT NULL,
  `cta_label` varchar(30) NOT NULL DEFAULT 'Shop now',
  `link` varchar(200) NOT NULL DEFAULT '/',
  `background` varchar(200) NOT NULL,
  `emoji` varchar(16) DEFAULT NULL,
  `position` int NOT NULL DEFAULT '0',
  `is_active` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` datetime(3) NOT NULL DEFAULT (now(3)),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `cart_items` (
  `id` int NOT NULL AUTO_INCREMENT,
  `user_id` int NOT NULL,
  `variant_id` int NOT NULL,
  `quantity` int NOT NULL,
  `selected` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` datetime(3) NOT NULL DEFAULT (now(3)),
  PRIMARY KEY (`id`),
  UNIQUE KEY `cart_user_variant_uq` (`user_id`,`variant_id`),
  KEY `cart_items_variant_id_product_variants_id_fk` (`variant_id`),
  CONSTRAINT `cart_items_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `cart_items_variant_id_product_variants_id_fk` FOREIGN KEY (`variant_id`) REFERENCES `product_variants` (`id`) ON DELETE CASCADE,
  CONSTRAINT `cart_quantity_chk` CHECK ((`quantity` > 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `categories` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(60) NOT NULL,
  `slug` varchar(80) NOT NULL,
  `icon` varchar(16) NOT NULL DEFAULT 'shopping-bag',
  `parent_id` int DEFAULT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT (now(3)),
  PRIMARY KEY (`id`),
  UNIQUE KEY `categories_slug_uq` (`slug`),
  KEY `categories_parent_idx` (`parent_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `coupons` (
  `id` int NOT NULL AUTO_INCREMENT,
  `code` varchar(30) NOT NULL,
  `description` varchar(140) NOT NULL,
  `type` enum('PERCENT','FIXED','FREE_SHIPPING') NOT NULL,
  `value` int NOT NULL,
  `min_spend` int NOT NULL DEFAULT '0',
  `max_discount` int DEFAULT NULL,
  `starts_at` datetime(3) DEFAULT NULL,
  `ends_at` datetime(3) DEFAULT NULL,
  `usage_limit` int DEFAULT NULL,
  `used_count` int NOT NULL DEFAULT '0',
  `per_user_limit` int NOT NULL DEFAULT '1',
  `new_users_only` tinyint(1) NOT NULL DEFAULT '0',
  `is_active` tinyint(1) NOT NULL DEFAULT '1',
  `is_public` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` datetime(3) NOT NULL DEFAULT (now(3)),
  PRIMARY KEY (`id`),
  UNIQUE KEY `coupons_code_uq` (`code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `flash_deals` (
  `id` int NOT NULL AUTO_INCREMENT,
  `variant_id` int NOT NULL,
  `deal_price` int NOT NULL,
  `starts_at` datetime(3) NOT NULL,
  `ends_at` datetime(3) NOT NULL,
  `quantity_limit` int NOT NULL,
  `sold_count` int NOT NULL DEFAULT '0',
  `created_at` datetime(3) NOT NULL DEFAULT (now(3)),
  PRIMARY KEY (`id`),
  KEY `flash_variant_idx` (`variant_id`),
  KEY `flash_window_idx` (`starts_at`,`ends_at`),
  CONSTRAINT `flash_deals_variant_id_product_variants_id_fk` FOREIGN KEY (`variant_id`) REFERENCES `product_variants` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `imported_products` (
  `product_id` int NOT NULL,
  `source` varchar(40) NOT NULL,
  `external_id` varchar(120) NOT NULL,
  `source_url` varchar(700) NOT NULL,
  `source_seller` varchar(120) DEFAULT NULL,
  `price_pkr` int NOT NULL,
  `markup_percent` int NOT NULL,
  `is_sample` tinyint(1) NOT NULL DEFAULT '0',
  `last_checked_at` datetime(3) NOT NULL DEFAULT (now(3)),
  `created_at` datetime(3) NOT NULL DEFAULT (now(3)),
  PRIMARY KEY (`product_id`),
  UNIQUE KEY `imported_source_uq` (`source`,`external_id`),
  CONSTRAINT `imported_products_product_id_products_id_fk` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE CASCADE,
  CONSTRAINT `imported_price_chk` CHECK (((`price_pkr` > 0) and (`markup_percent` >= 0)))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `inventory_movements` (
  `id` int NOT NULL AUTO_INCREMENT,
  `variant_id` int NOT NULL,
  `delta` int NOT NULL,
  `reason` varchar(140) NOT NULL,
  `reference_id` int DEFAULT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT (now(3)),
  PRIMARY KEY (`id`),
  KEY `inv_variant_idx` (`variant_id`),
  CONSTRAINT `inventory_movements_variant_id_product_variants_id_fk` FOREIGN KEY (`variant_id`) REFERENCES `product_variants` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `notifications` (
  `id` int NOT NULL AUTO_INCREMENT,
  `user_id` int NOT NULL,
  `type` enum('ORDER','REFUND','SUPPORT','PRICE_DROP','NEW_ITEM','SELLER') NOT NULL,
  `title` varchar(140) NOT NULL,
  `body` varchar(400) NOT NULL,
  `link` varchar(300) DEFAULT NULL,
  `read_at` datetime(3) DEFAULT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT (now(3)),
  PRIMARY KEY (`id`),
  KEY `notifications_user_idx` (`user_id`,`read_at`),
  CONSTRAINT `notifications_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `order_items` (
  `id` int NOT NULL AUTO_INCREMENT,
  `order_id` int NOT NULL,
  `product_id` int NOT NULL,
  `variant_id` int NOT NULL,
  `seller_id` int NOT NULL,
  `title` varchar(200) NOT NULL,
  `image` varchar(500) NOT NULL,
  `variant_label` varchar(200) NOT NULL,
  `unit_price` int NOT NULL,
  `compare_at_price` int DEFAULT NULL,
  `quantity` int NOT NULL,
  `returned_quantity` int NOT NULL DEFAULT '0',
  `flash_deal_id` int DEFAULT NULL,
  `shipment_id` int DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `order_items_product_id_products_id_fk` (`product_id`),
  KEY `order_items_variant_id_product_variants_id_fk` (`variant_id`),
  KEY `order_items_order_idx` (`order_id`),
  KEY `order_items_seller_idx` (`seller_id`),
  CONSTRAINT `order_items_order_id_orders_id_fk` FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`) ON DELETE CASCADE,
  CONSTRAINT `order_items_product_id_products_id_fk` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`),
  CONSTRAINT `order_items_seller_id_sellers_id_fk` FOREIGN KEY (`seller_id`) REFERENCES `sellers` (`id`),
  CONSTRAINT `order_items_variant_id_product_variants_id_fk` FOREIGN KEY (`variant_id`) REFERENCES `product_variants` (`id`),
  CONSTRAINT `order_items_returned_chk` CHECK (((`quantity` > 0) and (`returned_quantity` >= 0) and (`returned_quantity` <= `quantity`)))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `orders` (
  `id` int NOT NULL AUTO_INCREMENT,
  `order_number` varchar(30) NOT NULL,
  `user_id` int NOT NULL,
  `status` enum('PENDING_PAYMENT','AWAITING_SHIPMENT','SHIPPED','DELIVERED','CANCELLED','REFUNDED') NOT NULL,
  `payment_status` enum('UNPAID','PAID','COD_PENDING','FAILED','PARTIALLY_REFUNDED','REFUNDED') NOT NULL DEFAULT 'UNPAID',
  `payment_method` enum('CARD','CREDIT_BALANCE','COD') NOT NULL,
  `shipping_method` enum('STANDARD','EXPRESS') NOT NULL,
  `shipping_address` json NOT NULL,
  `items_subtotal` int NOT NULL,
  `product_savings` int NOT NULL DEFAULT '0',
  `coupon_id` int DEFAULT NULL,
  `coupon_code` varchar(30) DEFAULT NULL,
  `coupon_discount` int NOT NULL DEFAULT '0',
  `shipping_fee` int NOT NULL DEFAULT '0',
  `tax` int NOT NULL DEFAULT '0',
  `total` int NOT NULL,
  `refunded_amount` int NOT NULL DEFAULT '0',
  `created_at` datetime(3) NOT NULL DEFAULT (now(3)),
  `paid_at` datetime(3) DEFAULT NULL,
  `delivered_at` datetime(3) DEFAULT NULL,
  `cancelled_at` datetime(3) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `orders_number_uq` (`order_number`),
  KEY `orders_coupon_id_coupons_id_fk` (`coupon_id`),
  KEY `orders_user_idx` (`user_id`),
  KEY `orders_status_idx` (`status`),
  CONSTRAINT `orders_coupon_id_coupons_id_fk` FOREIGN KEY (`coupon_id`) REFERENCES `coupons` (`id`),
  CONSTRAINT `orders_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`),
  CONSTRAINT `orders_refund_chk` CHECK (((`refunded_amount` >= 0) and (`refunded_amount` <= `total`)))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `password_resets` (
  `id` int NOT NULL AUTO_INCREMENT,
  `user_id` int NOT NULL,
  `token_hash` varchar(64) NOT NULL,
  `expires_at` datetime(3) NOT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT (now(3)),
  PRIMARY KEY (`id`),
  UNIQUE KEY `password_resets_token_uq` (`token_hash`),
  KEY `password_resets_user_idx` (`user_id`),
  CONSTRAINT `password_resets_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `payments` (
  `id` int NOT NULL AUTO_INCREMENT,
  `order_id` int NOT NULL,
  `kind` enum('CHARGE','REFUND') NOT NULL DEFAULT 'CHARGE',
  `method` enum('CARD','CREDIT_BALANCE','COD') NOT NULL,
  `provider` varchar(40) NOT NULL,
  `status` enum('SUCCEEDED','FAILED','PENDING') NOT NULL,
  `amount` int NOT NULL,
  `reference` varchar(80) NOT NULL,
  `card_last4` varchar(4) DEFAULT NULL,
  `card_brand` varchar(20) DEFAULT NULL,
  `message` varchar(600) DEFAULT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT (now(3)),
  PRIMARY KEY (`id`),
  KEY `payments_order_idx` (`order_id`),
  CONSTRAINT `payments_order_id_orders_id_fk` FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `product_variants` (
  `id` int NOT NULL AUTO_INCREMENT,
  `product_id` int NOT NULL,
  `sku` varchar(60) NOT NULL,
  `attributes` json NOT NULL DEFAULT (json_object()),
  `price` int NOT NULL,
  `compare_at_price` int DEFAULT NULL,
  `stock` int NOT NULL DEFAULT '0',
  `is_active` tinyint(1) NOT NULL DEFAULT '1',
  PRIMARY KEY (`id`),
  UNIQUE KEY `variants_sku_uq` (`sku`),
  KEY `variants_product_idx` (`product_id`),
  CONSTRAINT `product_variants_product_id_products_id_fk` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE CASCADE,
  CONSTRAINT `variants_stock_chk` CHECK ((`stock` >= 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `product_views` (
  `id` int NOT NULL AUTO_INCREMENT,
  `user_id` int NOT NULL,
  `product_id` int NOT NULL,
  `viewed_at` datetime(3) NOT NULL DEFAULT (now(3)),
  PRIMARY KEY (`id`),
  KEY `product_views_product_id_products_id_fk` (`product_id`),
  KEY `views_user_idx` (`user_id`,`viewed_at`),
  CONSTRAINT `product_views_product_id_products_id_fk` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE CASCADE,
  CONSTRAINT `product_views_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `products` (
  `id` int NOT NULL AUTO_INCREMENT,
  `seller_id` int NOT NULL,
  `category_id` int NOT NULL,
  `title` varchar(200) NOT NULL,
  `slug` varchar(220) NOT NULL,
  `description` text NOT NULL,
  `images` json NOT NULL,
  `tags` json NOT NULL DEFAULT (json_array()),
  `search_tags` varchar(700) GENERATED ALWAYS AS (cast(`tags` as char(700) charset utf8mb4)) STORED,
  `free_shipping` tinyint(1) NOT NULL DEFAULT '1',
  `status` enum('DRAFT','ACTIVE','INACTIVE','BANNED') NOT NULL DEFAULT 'ACTIVE',
  `rating` double NOT NULL DEFAULT '0',
  `review_count` int NOT NULL DEFAULT '0',
  `sold_count` int NOT NULL DEFAULT '0',
  `created_at` datetime(3) NOT NULL DEFAULT (now(3)),
  `updated_at` datetime(3) NOT NULL DEFAULT (now(3)),
  PRIMARY KEY (`id`),
  UNIQUE KEY `products_slug_uq` (`slug`),
  KEY `products_seller_idx` (`seller_id`),
  KEY `products_category_idx` (`category_id`),
  KEY `products_status_idx` (`status`),
  FULLTEXT KEY `products_search_ft` (`title`,`description`,`search_tags`),
  FULLTEXT KEY `products_title_ft` (`title`),
  CONSTRAINT `products_category_id_categories_id_fk` FOREIGN KEY (`category_id`) REFERENCES `categories` (`id`),
  CONSTRAINT `products_seller_id_sellers_id_fk` FOREIGN KEY (`seller_id`) REFERENCES `sellers` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `return_items` (
  `id` int NOT NULL AUTO_INCREMENT,
  `return_id` int NOT NULL,
  `order_item_id` int NOT NULL,
  `quantity` int NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `return_items_line_uq` (`return_id`,`order_item_id`),
  KEY `return_items_order_item_id_order_items_id_fk` (`order_item_id`),
  KEY `return_items_return_idx` (`return_id`),
  CONSTRAINT `return_items_order_item_id_order_items_id_fk` FOREIGN KEY (`order_item_id`) REFERENCES `order_items` (`id`),
  CONSTRAINT `return_items_return_id_return_requests_id_fk` FOREIGN KEY (`return_id`) REFERENCES `return_requests` (`id`) ON DELETE CASCADE,
  CONSTRAINT `return_items_quantity_chk` CHECK ((`quantity` > 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `return_requests` (
  `id` int NOT NULL AUTO_INCREMENT,
  `order_id` int NOT NULL,
  `user_id` int NOT NULL,
  `status` enum('REQUESTED','APPROVED','REJECTED','REFUNDED') NOT NULL DEFAULT 'REQUESTED',
  `reason` varchar(120) NOT NULL,
  `details` varchar(1000) DEFAULT NULL,
  `refund_destination` enum('ORIGINAL','CREDIT_BALANCE') NOT NULL,
  `refund_amount` int NOT NULL,
  `decision_note` varchar(500) DEFAULT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT (now(3)),
  `resolved_at` datetime(3) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `return_requests_user_id_users_id_fk` (`user_id`),
  KEY `returns_order_idx` (`order_id`),
  KEY `returns_status_idx` (`status`),
  CONSTRAINT `return_requests_order_id_orders_id_fk` FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`) ON DELETE CASCADE,
  CONSTRAINT `return_requests_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `reviews` (
  `id` int NOT NULL AUTO_INCREMENT,
  `product_id` int NOT NULL,
  `user_id` int NOT NULL,
  `order_item_id` int DEFAULT NULL,
  `rating` int NOT NULL,
  `body` text NOT NULL,
  `variant_label` varchar(200) DEFAULT NULL,
  `helpful_count` int NOT NULL DEFAULT '0',
  `created_at` datetime(3) NOT NULL DEFAULT (now(3)),
  PRIMARY KEY (`id`),
  UNIQUE KEY `reviews_order_item_uq` (`order_item_id`),
  KEY `reviews_user_id_users_id_fk` (`user_id`),
  KEY `reviews_product_idx` (`product_id`),
  CONSTRAINT `reviews_order_item_id_order_items_id_fk` FOREIGN KEY (`order_item_id`) REFERENCES `order_items` (`id`),
  CONSTRAINT `reviews_product_id_products_id_fk` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE CASCADE,
  CONSTRAINT `reviews_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `reviews_rating_chk` CHECK ((`rating` between 1 and 5))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `search_logs` (
  `id` int NOT NULL AUTO_INCREMENT,
  `term` varchar(100) NOT NULL,
  `user_id` int DEFAULT NULL,
  `result_count` int NOT NULL DEFAULT '0',
  `created_at` datetime(3) NOT NULL DEFAULT (now(3)),
  PRIMARY KEY (`id`),
  KEY `search_term_idx` (`term`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `sellers` (
  `id` int NOT NULL AUTO_INCREMENT,
  `user_id` int NOT NULL,
  `store_name` varchar(80) NOT NULL,
  `slug` varchar(120) NOT NULL,
  `description` varchar(600) NOT NULL,
  `status` enum('PENDING','ACTIVE','SUSPENDED','REJECTED') NOT NULL DEFAULT 'PENDING',
  `rating` double NOT NULL DEFAULT '0',
  `followers` int NOT NULL DEFAULT '0',
  `created_at` datetime(3) NOT NULL DEFAULT (now(3)),
  PRIMARY KEY (`id`),
  UNIQUE KEY `sellers_user_uq` (`user_id`),
  UNIQUE KEY `sellers_slug_uq` (`slug`),
  CONSTRAINT `sellers_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `sessions` (
  `id` int NOT NULL AUTO_INCREMENT,
  `user_id` int NOT NULL,
  `token_hash` varchar(64) NOT NULL,
  `user_agent` varchar(200) DEFAULT NULL,
  `expires_at` datetime(3) NOT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT (now(3)),
  PRIMARY KEY (`id`),
  UNIQUE KEY `sessions_token_uq` (`token_hash`),
  KEY `sessions_user_idx` (`user_id`),
  CONSTRAINT `sessions_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `shipment_events` (
  `id` int NOT NULL AUTO_INCREMENT,
  `shipment_id` int NOT NULL,
  `status` varchar(30) NOT NULL,
  `description` varchar(200) NOT NULL,
  `location` varchar(140) NOT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT (now(3)),
  PRIMARY KEY (`id`),
  KEY `events_shipment_idx` (`shipment_id`),
  CONSTRAINT `shipment_events_shipment_id_shipments_id_fk` FOREIGN KEY (`shipment_id`) REFERENCES `shipments` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `shipments` (
  `id` int NOT NULL AUTO_INCREMENT,
  `order_id` int NOT NULL,
  `seller_id` int NOT NULL,
  `carrier` varchar(40) DEFAULT NULL,
  `tracking_number` varchar(40) DEFAULT NULL,
  `status` enum('PENDING','SHIPPED','IN_TRANSIT','OUT_FOR_DELIVERY','DELIVERED','CANCELLED') NOT NULL DEFAULT 'PENDING',
  `shipped_at` datetime(3) DEFAULT NULL,
  `delivered_at` datetime(3) DEFAULT NULL,
  `last_event_at` datetime(3) DEFAULT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT (now(3)),
  PRIMARY KEY (`id`),
  KEY `shipments_order_idx` (`order_id`),
  KEY `shipments_seller_idx` (`seller_id`,`status`),
  CONSTRAINT `shipments_order_id_orders_id_fk` FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`) ON DELETE CASCADE,
  CONSTRAINT `shipments_seller_id_sellers_id_fk` FOREIGN KEY (`seller_id`) REFERENCES `sellers` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `store_follows` (
  `user_id` int NOT NULL,
  `seller_id` int NOT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT (now(3)),
  PRIMARY KEY (`user_id`,`seller_id`),
  KEY `store_follows_seller_id_sellers_id_fk` (`seller_id`),
  CONSTRAINT `store_follows_seller_id_sellers_id_fk` FOREIGN KEY (`seller_id`) REFERENCES `sellers` (`id`) ON DELETE CASCADE,
  CONSTRAINT `store_follows_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `support_tickets` (
  `id` int NOT NULL AUTO_INCREMENT,
  `user_id` int NOT NULL,
  `order_id` int DEFAULT NULL,
  `subject` varchar(120) NOT NULL,
  `category` enum('ORDER','SHIPPING','RETURN_REFUND','PAYMENT','ACCOUNT','OTHER') NOT NULL,
  `status` enum('OPEN','AWAITING_CUSTOMER','RESOLVED','CLOSED') NOT NULL DEFAULT 'OPEN',
  `created_at` datetime(3) NOT NULL DEFAULT (now(3)),
  `updated_at` datetime(3) NOT NULL DEFAULT (now(3)),
  PRIMARY KEY (`id`),
  KEY `support_tickets_order_id_orders_id_fk` (`order_id`),
  KEY `tickets_user_idx` (`user_id`),
  KEY `tickets_status_idx` (`status`),
  CONSTRAINT `support_tickets_order_id_orders_id_fk` FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`),
  CONSTRAINT `support_tickets_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `ticket_messages` (
  `id` int NOT NULL AUTO_INCREMENT,
  `ticket_id` int NOT NULL,
  `author_id` int NOT NULL,
  `is_staff` tinyint(1) NOT NULL DEFAULT '0',
  `body` text NOT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT (now(3)),
  PRIMARY KEY (`id`),
  KEY `ticket_messages_author_id_users_id_fk` (`author_id`),
  KEY `ticket_messages_ticket_idx` (`ticket_id`),
  CONSTRAINT `ticket_messages_author_id_users_id_fk` FOREIGN KEY (`author_id`) REFERENCES `users` (`id`),
  CONSTRAINT `ticket_messages_ticket_id_support_tickets_id_fk` FOREIGN KEY (`ticket_id`) REFERENCES `support_tickets` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `user_coupons` (
  `user_id` int NOT NULL,
  `coupon_id` int NOT NULL,
  `claimed_at` datetime(3) NOT NULL DEFAULT (now(3)),
  PRIMARY KEY (`user_id`,`coupon_id`),
  KEY `user_coupons_coupon_id_coupons_id_fk` (`coupon_id`),
  CONSTRAINT `user_coupons_coupon_id_coupons_id_fk` FOREIGN KEY (`coupon_id`) REFERENCES `coupons` (`id`) ON DELETE CASCADE,
  CONSTRAINT `user_coupons_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `users` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(100) NOT NULL,
  `email` varchar(254) NOT NULL,
  `phone` varchar(40) DEFAULT NULL,
  `password_hash` varchar(100) NOT NULL,
  `role` enum('CUSTOMER','SELLER','ADMIN') NOT NULL DEFAULT 'CUSTOMER',
  `status` enum('ACTIVE','BANNED') NOT NULL DEFAULT 'ACTIVE',
  `credit_balance` int NOT NULL DEFAULT '0',
  `created_at` datetime(3) NOT NULL DEFAULT (now(3)),
  PRIMARY KEY (`id`),
  UNIQUE KEY `users_email_uq` (`email`),
  CONSTRAINT `users_credit_chk` CHECK ((`credit_balance` >= 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `wishlist_items` (
  `user_id` int NOT NULL,
  `product_id` int NOT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT (now(3)),
  PRIMARY KEY (`user_id`,`product_id`),
  KEY `wishlist_items_product_id_products_id_fk` (`product_id`),
  CONSTRAINT `wishlist_items_product_id_products_id_fk` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE CASCADE,
  CONSTRAINT `wishlist_items_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

SET FOREIGN_KEY_CHECKS = 1;
