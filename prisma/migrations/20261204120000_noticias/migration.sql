CREATE TABLE "news_items" (
    "url" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "sourceName" TEXT NOT NULL,
    "source_id" TEXT NOT NULL,
    "topic" TEXT NOT NULL,
    "published_at" DATETIME NOT NULL,
    "retrieval_date" DATETIME NOT NULL
);
CREATE INDEX "news_items_published_at_idx" ON "news_items"("published_at");
