/**
 * Ordered schema migrations. Index + 1 is the schema version stored in PRAGMA user_version.
 * Never edit a released migration; append a new one instead. No destructive migrations.
 */
export const MIGRATIONS: string[] = [
  // v1 — initial schema
  `
  CREATE TABLE app_meta (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE categories (
    id           TEXT PRIMARY KEY,
    section_kind TEXT NOT NULL CHECK (section_kind IN ('regular', 'one_time')),
    name         TEXT NOT NULL CHECK (length(trim(name)) > 0),
    name_key     TEXT NOT NULL CHECK (length(name_key) > 0),
    sort_order   INTEGER NOT NULL,
    created_at   TEXT NOT NULL,
    UNIQUE (section_kind, name_key),
    UNIQUE (id, section_kind)
  );

  CREATE TABLE tasks (
    id           TEXT PRIMARY KEY,
    section_kind TEXT NOT NULL CHECK (section_kind IN ('regular', 'one_time')),
    category_id  TEXT,
    name         TEXT NOT NULL CHECK (length(trim(name)) > 0),
    name_key     TEXT NOT NULL CHECK (length(name_key) > 0),
    created_on   TEXT NOT NULL CHECK (date(created_on) = created_on),
    sort_order   INTEGER NOT NULL,
    completed_on TEXT CHECK (completed_on IS NULL OR date(completed_on) = completed_on),
    CHECK (section_kind = 'one_time' OR completed_on IS NULL),
    FOREIGN KEY (category_id, section_kind)
      REFERENCES categories (id, section_kind) ON DELETE RESTRICT
  );

  CREATE UNIQUE INDEX idx_tasks_group_name
    ON tasks (section_kind, COALESCE(category_id, ''), name_key);

  CREATE INDEX idx_tasks_category ON tasks (category_id);

  CREATE TABLE activity (
    task_id       TEXT NOT NULL REFERENCES tasks (id) ON DELETE CASCADE,
    activity_date TEXT NOT NULL CHECK (date(activity_date) = activity_date),
    created_at    TEXT NOT NULL,
    PRIMARY KEY (task_id, activity_date)
  );

  CREATE INDEX idx_activity_date ON activity (activity_date);

  CREATE TRIGGER activity_insert_guard
  BEFORE INSERT ON activity
  WHEN (SELECT section_kind FROM tasks WHERE id = NEW.task_id) <> 'regular'
    OR NEW.activity_date < (SELECT created_on FROM tasks WHERE id = NEW.task_id)
  BEGIN
    SELECT RAISE(ABORT, 'activity must be a regular task and on/after its creation date');
  END;

  CREATE TRIGGER activity_update_guard
  BEFORE UPDATE ON activity
  WHEN (SELECT section_kind FROM tasks WHERE id = NEW.task_id) <> 'regular'
    OR NEW.activity_date < (SELECT created_on FROM tasks WHERE id = NEW.task_id)
  BEGIN
    SELECT RAISE(ABORT, 'activity must be a regular task and on/after its creation date');
  END;
  `,
];

export const SCHEMA_VERSION = MIGRATIONS.length;
