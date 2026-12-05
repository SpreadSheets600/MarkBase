import sqlite3
import sys
import types
from pathlib import Path

sys.modules["js"] = types.ModuleType("js")
ffi = types.ModuleType("pyodide.ffi")
ffi.to_js = lambda v, **_: v
sys.modules["pyodide"] = types.ModuleType("pyodide")
sys.modules["pyodide.ffi"] = ffi
sys.path.insert(0, "api/src")

from sync import FILTER, day_ms, fts_match, is_excluded

API = Path("api")


def test_fts_match_quotes_words_and_prefixes_the_last():
    assert fts_match('react "hoo') == '"react" "hoo"*'
    assert fts_match("  !! ") == ""


def test_filters_are_extracted():
    q = 'rust in:history device:"Chrome on Linux" after:2026-01-01'
    found = {k: quoted or bare for k, quoted, bare in FILTER.findall(q)}
    assert found == {
        "in": "history",
        "device": "Chrome on Linux",
        "after": "2026-01-01",
    }
    assert FILTER.sub(" ", q).split() == ["rust"]


def test_day_ms_ignores_bad_dates():
    assert day_ms("2026-01-01") == 1767225600000
    assert day_ms("2026-13-45") == 0
    assert day_ms(None) == 0


def test_excluded_domains_match_subdomains_only():
    assert is_excluded("https://mail.bank.com/x", ["bank.com"])
    assert not is_excluded("https://notbank.com/x", ["bank.com"])


def test_migration_indexes_existing_rows_and_follows_updates():
    db = sqlite3.connect(":memory:")
    db.executescript((API / "schema.sql").read_text())
    db.executescript((API / "migrations/002_two_way_sync.sql").read_text())
    db.execute(
        "INSERT INTO bookmarks (id, title, url) VALUES ('a', 'Rust book', 'https://x.dev')"
    )
    db.execute(
        "INSERT INTO pages (url, title, visited_at) VALUES ('https://y.dev', 'Zig notes', 5)"
    )
    db.executescript((API / "migrations/003_search_and_visits.sql").read_text())

    hit = "SELECT count(*) FROM bookmarks_fts WHERE bookmarks_fts MATCH ?"
    assert db.execute(hit, ('"rust"*',)).fetchone()[0] == 1
    assert db.execute("SELECT count(*) FROM visits").fetchone()[0] == 1

    db.execute("UPDATE bookmarks SET title = 'Go book' WHERE id = 'a'")
    assert db.execute(hit, ('"rust"*',)).fetchone()[0] == 0
    assert db.execute(hit, ('"go"*',)).fetchone()[0] == 1

    db.execute("DELETE FROM pages")
    assert (
        db.execute(
            "SELECT count(*) FROM pages_fts WHERE pages_fts MATCH 'zig'"
        ).fetchone()[0]
        == 0
    )
