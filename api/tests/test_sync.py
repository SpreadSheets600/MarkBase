import asyncio
import sqlite3
import sys
import types
from pathlib import Path

sys.modules.setdefault("js", types.ModuleType("js"))
ffi = types.ModuleType("pyodide.ffi")
ffi.to_js = lambda v, **_: v
sys.modules.setdefault("pyodide", types.ModuleType("pyodide"))
sys.modules.setdefault("pyodide.ffi", ffi)
sys.path.insert(0, "api/src")

import sync  # noqa: E402

API = Path("api")


class Stmt:
    def __init__(self, conn, sql, args=()):
        self.conn, self.sql, self.args = conn, sql, args

    def bind(self, *args):
        return Stmt(self.conn, self.sql, args)

    def execute(self):
        cur = self.conn.execute(self.sql, self.args)
        return [dict(r) for r in cur.fetchall()]

    async def all(self):
        return types.SimpleNamespace(results=self.execute())

    async def run(self):
        self.execute()


class D1:
    def __init__(self):
        self.conn = sqlite3.connect(":memory:")
        self.conn.row_factory = sqlite3.Row
        for f in [
            "schema.sql",
            "migrations/002_two_way_sync.sql",
            "migrations/003_search_and_visits.sql",
            "migrations/004_read_state.sql",
        ]:
            self.conn.executescript((API / f).read_text())

    def prepare(self, sql):
        return Stmt(self.conn, sql)

    async def batch(self, stmts):
        for s in stmts:
            s.execute()


def live(db):
    rows = asyncio.run(sync.list_bookmarks(db))["bookmarks"]
    return {(b["folder_path"], b["url"]): b["title"] for b in rows}


def trash(db):
    return asyncio.run(sync.list_bookmarks(db, trash=True))["bookmarks"]


def push(db, cursor, upserts=(), deletes=()):
    return asyncio.run(
        sync.changes(
            db, {"cursor": cursor, "upserts": list(upserts), "deletes": list(deletes)}
        )
    )


def bm(url, title, folder="Bar"):
    return {"url": url, "title": title, "folder_path": folder}


def test_fresh_client_does_not_overwrite_edits_or_resurrect_trash():
    db = D1()
    push(db, 0, [bm("https://a.dev", "A"), bm("https://b.dev", "B")])
    a, b = (sync.key_of("Bar", u) for u in ("https://a.dev/", "https://b.dev/"))
    asyncio.run(sync.update_bookmark(db, {"id": a, "title": "A edited"}))
    asyncio.run(sync.set_state(db, [b], 1))

    feed = push(db, 0, [bm("https://a.dev", "A"), bm("https://b.dev", "B")])

    assert live(db) == {("Bar", "https://a.dev/"): "A edited"}
    sent = {c["url"]: c for c in feed["changes"]}
    assert sent["https://a.dev/"]["title"] == "A edited"
    assert sent["https://b.dev/"]["deleted"] == 1


def test_browser_reuploads_a_bookmark_that_was_purged():
    db = D1()
    push(db, 0, [bm("https://a.dev", "A")])
    a = sync.key_of("Bar", "https://a.dev/")
    asyncio.run(sync.set_state(db, [a], 1))
    asyncio.run(sync.purge(db, [a]))

    push(db, 0, [bm("https://a.dev", "A again")])

    assert live(db) == {("Bar", "https://a.dev/"): "A again"}


def test_client_edit_lands_when_row_unchanged_since_its_cursor():
    db = D1()
    cursor = push(db, 0, [bm("https://a.dev", "A")])["cursor"]
    push(db, cursor, [bm("https://a.dev", "A2")])
    assert live(db) == {("Bar", "https://a.dev/"): "A2"}


def test_browser_move_does_not_leave_a_copy_in_trash():
    db = D1()
    cursor = push(db, 0, [bm("https://a.dev", "A")])["cursor"]
    push(db, cursor, [bm("https://a.dev", "A", "Tools")], [bm("https://a.dev", "A")])
    assert live(db) == {("Tools", "https://a.dev/"): "A"}
    assert trash(db) == []


def test_rename_and_delete_folder_cover_subfolders():
    db = D1()
    push(
        db,
        0,
        [
            bm("https://a.dev", "A", "Bar / Dev"),
            bm("https://b.dev", "B", "Bar / Dev / Js"),
        ],
    )
    push(db, 0, [bm("https://c.dev", "C", "Bar / Devops")])

    asyncio.run(sync.rename_folder(db, "Bar / Dev", "Bar / Code"))
    assert set(live(db)) == {
        ("Bar / Code", "https://a.dev/"),
        ("Bar / Code / Js", "https://b.dev/"),
        ("Bar / Devops", "https://c.dev/"),
    }

    asyncio.run(sync.delete_folder(db, "Bar / Code"))
    assert set(live(db)) == {("Bar / Devops", "https://c.dev/")}
    assert len(trash(db)) == 2


def test_folder_moves_keep_bookmarks_and_follow_the_inbox():
    db = D1()
    push(
        db,
        0,
        [bm("https://a.dev", "A", "Bar / X / X"), bm("https://a.dev", "A", "Bar / X")],
    )
    asyncio.run(sync.set_settings(db, {"inbox": "Bar / X / X"}))

    _, status = asyncio.run(sync.rename_folder(db, "Bar / X", "Bar / X / Y"))
    assert status == 400

    asyncio.run(sync.rename_folder(db, "Bar / X", "Bar"))
    assert set(live(db)) == {("Bar", "https://a.dev/"), ("Bar / X", "https://a.dev/")}
    assert asyncio.run(sync.get_settings(db))["inbox"] == "Bar / X"


def test_urls_are_stored_the_way_browsers_store_them():
    db = D1()
    db.conn.execute(
        "INSERT INTO bookmarks (id, title, url, folder_path, deleted, updated_at) VALUES (?, 'A', 'https://a.dev', 'Bar', 0, 1)",
        (sync.key_of("Bar", "https://a.dev"),),
    )
    assert live(db) == {("Bar", "https://a.dev/"): "A"}
    cursor = push(db, 0)["cursor"]
    push(db, cursor, [bm("https://a.dev/", "A2")])
    assert live(db) == {("Bar", "https://a.dev/"): "A2"}
