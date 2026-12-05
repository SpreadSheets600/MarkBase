CREATE TABLE IF NOT EXISTS visits (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    url        TEXT    NOT NULL,
    device     TEXT    NOT NULL DEFAULT '',
    visited_at INTEGER NOT NULL,
    dwell_sec  INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_visits_url ON visits (url, device);
CREATE INDEX IF NOT EXISTS idx_visits_time ON visits (visited_at);

INSERT INTO visits (url, device, visited_at, dwell_sec)
SELECT url, '', visited_at, dwell_sec FROM pages;

CREATE VIRTUAL TABLE IF NOT EXISTS bookmarks_fts USING fts5(
    title, url, description, content, tags, content = 'bookmarks', content_rowid = 'rowid'
);
CREATE VIRTUAL TABLE IF NOT EXISTS notes_fts USING fts5(
    title, body, content = 'notes', content_rowid = 'rowid'
);
CREATE VIRTUAL TABLE IF NOT EXISTS pages_fts USING fts5(
    title, url, description, content, content = 'pages', content_rowid = 'rowid'
);

CREATE TRIGGER IF NOT EXISTS bookmarks_ai AFTER INSERT ON bookmarks BEGIN
    INSERT INTO bookmarks_fts (rowid, title, url, description, content, tags)
    VALUES (new.rowid, new.title, new.url, new.description, new.content, new.tags);
END;
CREATE TRIGGER IF NOT EXISTS bookmarks_ad AFTER DELETE ON bookmarks BEGIN
    INSERT INTO bookmarks_fts (bookmarks_fts, rowid, title, url, description, content, tags)
    VALUES ('delete', old.rowid, old.title, old.url, old.description, old.content, old.tags);
END;
CREATE TRIGGER IF NOT EXISTS bookmarks_au AFTER UPDATE OF title, url, description, content, tags ON bookmarks BEGIN
    INSERT INTO bookmarks_fts (bookmarks_fts, rowid, title, url, description, content, tags)
    VALUES ('delete', old.rowid, old.title, old.url, old.description, old.content, old.tags);
    INSERT INTO bookmarks_fts (rowid, title, url, description, content, tags)
    VALUES (new.rowid, new.title, new.url, new.description, new.content, new.tags);
END;

CREATE TRIGGER IF NOT EXISTS notes_ai AFTER INSERT ON notes BEGIN
    INSERT INTO notes_fts (rowid, title, body) VALUES (new.rowid, new.title, new.body);
END;
CREATE TRIGGER IF NOT EXISTS notes_ad AFTER DELETE ON notes BEGIN
    INSERT INTO notes_fts (notes_fts, rowid, title, body)
    VALUES ('delete', old.rowid, old.title, old.body);
END;
CREATE TRIGGER IF NOT EXISTS notes_au AFTER UPDATE OF title, body ON notes BEGIN
    INSERT INTO notes_fts (notes_fts, rowid, title, body)
    VALUES ('delete', old.rowid, old.title, old.body);
    INSERT INTO notes_fts (rowid, title, body) VALUES (new.rowid, new.title, new.body);
END;

CREATE TRIGGER IF NOT EXISTS pages_ai AFTER INSERT ON pages BEGIN
    INSERT INTO pages_fts (rowid, title, url, description, content)
    VALUES (new.rowid, new.title, new.url, new.description, new.content);
END;
CREATE TRIGGER IF NOT EXISTS pages_ad AFTER DELETE ON pages BEGIN
    INSERT INTO pages_fts (pages_fts, rowid, title, url, description, content)
    VALUES ('delete', old.rowid, old.title, old.url, old.description, old.content);
END;
CREATE TRIGGER IF NOT EXISTS pages_au AFTER UPDATE OF title, url, description, content ON pages BEGIN
    INSERT INTO pages_fts (pages_fts, rowid, title, url, description, content)
    VALUES ('delete', old.rowid, old.title, old.url, old.description, old.content);
    INSERT INTO pages_fts (rowid, title, url, description, content)
    VALUES (new.rowid, new.title, new.url, new.description, new.content);
END;

INSERT INTO bookmarks_fts (bookmarks_fts) VALUES ('rebuild');
INSERT INTO notes_fts (notes_fts) VALUES ('rebuild');
INSERT INTO pages_fts (pages_fts) VALUES ('rebuild');
