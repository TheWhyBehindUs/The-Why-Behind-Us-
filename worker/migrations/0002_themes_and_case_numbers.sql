-- Run once against the twbu-publications D1 database before deploying the updated Worker.
ALTER TABLE publications ADD COLUMN themes TEXT NOT NULL DEFAULT '[]';
ALTER TABLE publications ADD COLUMN case_number INTEGER;
UPDATE publications
SET case_number = (
  SELECT COUNT(*) FROM publications AS earlier
  WHERE earlier.created_at < publications.created_at
     OR (earlier.created_at = publications.created_at AND earlier.id <= publications.id)
);
