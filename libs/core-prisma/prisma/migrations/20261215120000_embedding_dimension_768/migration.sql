-- nomic-embed-text produces 768-dimensional vectors. Stored embeddings were never
-- written (no code path populated the column), so every existing value is NULL and
-- the type change is safe.
ALTER TABLE "TimeEntry" ALTER COLUMN "embedding" TYPE vector(768) USING NULL;
