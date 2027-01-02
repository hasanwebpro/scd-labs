-- MySQL FULLTEXT indexes used by product search: one to find matches, one to rank title hits higher.
-- MATCH() needs an index on exactly the columns it names.
CREATE FULLTEXT INDEX `products_search_ft` ON `products` (`title`, `description`, `search_tags`);
--> statement-breakpoint
CREATE FULLTEXT INDEX `products_title_ft` ON `products` (`title`);
