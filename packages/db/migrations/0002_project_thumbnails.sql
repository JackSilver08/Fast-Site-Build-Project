CREATE TABLE IF NOT EXISTS project_thumbnails (
  project_id uuid PRIMARY KEY REFERENCES projects(id) ON DELETE CASCADE,
  version text NOT NULL,
  image bytea NOT NULL
);
