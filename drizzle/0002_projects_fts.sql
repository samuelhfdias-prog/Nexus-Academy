CREATE VIRTUAL TABLE IF NOT EXISTS projects_fts USING fts5(
  title,
  description,
  tags,
  content='projects',
  content_rowid='id',
  tokenize='unicode61 remove_diacritics 2'
);
--> statement-breakpoint
CREATE TRIGGER IF NOT EXISTS projects_fts_ai AFTER INSERT ON projects BEGIN
  INSERT INTO projects_fts(rowid, title, description, tags)
  VALUES (new.id, new.title, new.description, coalesce(new.tags, ''));
END;
--> statement-breakpoint
CREATE TRIGGER IF NOT EXISTS projects_fts_ad AFTER DELETE ON projects BEGIN
  INSERT INTO projects_fts(projects_fts, rowid, title, description, tags)
  VALUES('delete', old.id, old.title, old.description, coalesce(old.tags, ''));
END;
--> statement-breakpoint
CREATE TRIGGER IF NOT EXISTS projects_fts_au AFTER UPDATE ON projects BEGIN
  INSERT INTO projects_fts(projects_fts, rowid, title, description, tags)
  VALUES('delete', old.id, old.title, old.description, coalesce(old.tags, ''));
  INSERT INTO projects_fts(rowid, title, description, tags)
  VALUES (new.id, new.title, new.description, coalesce(new.tags, ''));
END;
--> statement-breakpoint
INSERT INTO projects_fts(projects_fts) VALUES('rebuild');
