-- Databases created before the M7 branch have publication_year >= 1860.
ALTER TABLE documents DROP CONSTRAINT IF EXISTS chk_documents_publication_year;
ALTER TABLE documents ADD CONSTRAINT chk_documents_publication_year CHECK (
    publication_year IS NULL
    OR (publication_year >= 0 AND publication_year <= EXTRACT(YEAR FROM now()))
);
