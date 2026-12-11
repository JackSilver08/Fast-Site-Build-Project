-- Projects remain recoverable until explicitly deleted from the trash.
ALTER TABLE projects ADD COLUMN IF NOT EXISTS deleted_at timestamptz;
