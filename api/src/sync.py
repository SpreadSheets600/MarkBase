import asyncio
import hashlib
import html as htmllib
import json
import re
import time
import uuid
from collections import Counter
from datetime import UTC, datetime
from html.parser import HTMLParser
from urllib.parse import parse_qsl, urlencode, urljoin, urlparse, urlunparse

import js
from pyodide.ffi import to_js

LIST_COLS = "id, title, url, folder_path, sort_index, date_added, updated_at, description, image, tags, read_at, deleted"
MAX_CONTENT = 60_000
INBOX = "Other bookmarks / Inbox"
MAX_CHANGES = 5000
DEVICES_SQL = "(SELECT group_concat(DISTINCT v.device) FROM visits v WHERE v.url = p.url AND v.device != '')"


def now_ms():
    return int(time.time() * 1000)


def key_of(folder, url):
    return hashlib.sha1(f"{folder}\n{url}".encode()).hexdigest()


def py(value):
    return value.to_py() if hasattr(value, "to_py") else value


def to_int(value, default=0):
    try:
        return int(value)
    except (TypeError, ValueError):
        return default


def clip(value, n):
    return str(value or "")[:n]


X_HOSTS = ("x.com", "twitter.com", "mobile.twitter.com")
TRACKING = re.compile(r"^(utm_.*|fbclid|gclid|igshid|igsh|si|ref_src|ref_url)$")


def normal(url):
    u = urlparse(url.strip())
    try:
        port = u.port
    except ValueError:
        return url.strip()
    if u.scheme.lower() not in ("http", "https") or not u.hostname:
        return url.strip()
    scheme = u.scheme.lower()
    host = f"[{u.hostname}]" if ":" in u.hostname else u.hostname
    if port and port != {"http": 80, "https": 443}[scheme]:
        host += f":{port}"
    return urlunparse(u._replace(scheme=scheme, netloc=host, path=u.path or "/"))


def canonical(url):
    u = urlparse(url)
    if (u.hostname or "").removeprefix("www.") in X_HOSTS:
        return normal(urlunparse(u._replace(query="", fragment="")))
    query = [(k, v) for k, v in parse_qsl(u.query) if not TRACKING.match(k)]
    return normal(urlunparse(u._replace(query=urlencode(query), fragment="")))


async def rows(db, sql, *args):
    stmt = db.prepare(sql)
    if args:
        stmt = stmt.bind(*args)
    res = await stmt.all()
    return py(res.results) or []


async def run_batch(db, statements):
    for i in range(0, len(statements), 90):
        await db.batch(to_js(statements[i : i + 90]))


async def migrate_ids(db):
    if await rows(db, "SELECT value FROM meta WHERE key = 'ids_v3'"):
        return
    taken = {r["id"] for r in await rows(db, "SELECT id FROM bookmarks")}
    stmts = []
    for r in await rows(db, "SELECT id, folder_path, url FROM bookmarks"):
        url = normal(r["url"] or "")
        new_id = key_of(r["folder_path"] or "", url)
        if (new_id, url) == (r["id"], r["url"]):
            continue
        if new_id in taken and new_id != r["id"]:
            stmts.append(db.prepare("DELETE FROM bookmarks WHERE id = ?").bind(r["id"]))
            continue
        taken.add(new_id)
        stmts.append(
            db.prepare("UPDATE bookmarks SET id = ?, url = ? WHERE id = ?").bind(
                new_id, url, r["id"]
            )
        )
    stmts.append(
        db.prepare("INSERT OR REPLACE INTO meta (key, value) VALUES ('ids_v3', '1')")
    )
    await run_batch(db, stmts)


UPSERT = """
INSERT INTO bookmarks (id, parent_id, title, url, folder_path, sort_index, date_added, synced_at, updated_at, deleted)
VALUES (?, '', ?, ?, ?, ?, ?, ?, ?, 0)
ON CONFLICT(id) DO UPDATE SET
    title = excluded.title, sort_index = excluded.sort_index,
    synced_at = excluded.synced_at, updated_at = excluded.updated_at, deleted = 0
WHERE bookmarks.updated_at <= ?
"""


async def changes(db, data):
    await migrate_ids(db)
    now = now_ms()
    cursor = to_int(data.get("cursor"))
    upserts = (data.get("upserts") or [])[:MAX_CHANGES]
    moved = {normal(clip(i.get("url"), 2048)) for i in upserts}
    stmts = []
    for item in upserts:
        url = normal(clip(item.get("url"), 2048))
        if not url:
            continue
        folder = clip(item.get("folder_path"), 512)
        stmts.append(
            db.prepare(UPSERT).bind(
                key_of(folder, url),
                clip(item.get("title"), 512),
                url,
                folder,
                to_int(item.get("sort_index")),
                to_int(item.get("date_added")),
                now,
                now,
                cursor,
            )
        )
    for item in (data.get("deletes") or [])[:MAX_CHANGES]:
        url = normal(clip(item.get("url"), 2048))
        if not url:
            continue
        stmts.append(
            db.prepare(
                "UPDATE bookmarks SET deleted = ?, updated_at = ? WHERE id = ? AND deleted = 0 AND updated_at <= ?"
            ).bind(
                3 if url in moved else 1,
                now,
                key_of(clip(item.get("folder_path"), 512), url),
                cursor,
            )
        )
    await run_batch(db, stmts)

    out = await rows(
        db,
        "SELECT id, title, url, folder_path, sort_index, date_added, (deleted > 0) AS deleted, updated_at "
        "FROM bookmarks WHERE updated_at > ? AND deleted != 2 ORDER BY updated_at",
        cursor,
    )
    return {"ok": True, "cursor": now, "changes": out}


def in_folder(path):
    return "(folder_path = ? OR substr(folder_path, 1, ?) = ?)", (
        path,
        len(path) + 3,
        path + " / ",
    )


async def rename_folder(db, old, new):
    old, new = clip(old, 512).strip(), clip(new, 512).strip()
    if not old or not new:
        return {"error": "both folder paths are required"}, 400
    cond, args = in_folder(old)
    found = await rows(
        db, f"SELECT id, folder_path FROM bookmarks WHERE deleted = 0 AND {cond}", *args
    )
    by_target = {}
    for r in found:
        by_target.setdefault(new + r["folder_path"][len(old) :], []).append(r["id"])
    for folder, ids in by_target.items():
        await move(db, ids, folder)
    return {"ok": True, "count": len(found)}, 200


async def delete_folder(db, path):
    path = clip(path, 512).strip()
    if not path:
        return {"error": "folder path is required"}, 400
    cond, args = in_folder(path)
    found = await rows(
        db, f"SELECT id FROM bookmarks WHERE deleted = 0 AND {cond}", *args
    )
    ids = [r["id"] for r in found]
    for i in range(0, len(ids), 500):
        await set_state(db, ids[i : i + 500], 1)
    return {"ok": True, "count": len(ids)}, 200


async def list_bookmarks(db, trash=False):
    await migrate_ids(db)
    cond = "deleted = 1" if trash else "deleted = 0"
    return {
        "ok": True,
        "bookmarks": await rows(
            db,
            f"SELECT {LIST_COLS} FROM bookmarks WHERE {cond} ORDER BY folder_path, sort_index, title",
        ),
    }


async def add_bookmark(db, data):
    url = clip(data.get("url"), 2048).strip()
    if not re.match(r"^https?://", url):
        return {"error": "a valid http(s) url is required"}, 400
    url = canonical(url)
    folder = clip(data.get("folder_path"), 512) or (await get_settings(db))["inbox"]
    title = clip(data.get("title"), 512) or url
    now = now_ms()
    await (
        db.prepare(UPSERT)
        .bind(
            key_of(folder, url),
            title,
            url,
            folder,
            0,
            now,
            now,
            now,
            now,
        )
        .run()
    )
    row_id = key_of(folder, url)
    await enrich_one(db, {"id": row_id, "url": url, "title": title})
    found = await rows(db, "SELECT title FROM bookmarks WHERE id = ?", row_id)
    return {
        "ok": True,
        "id": row_id,
        "title": found[0]["title"] if found else title,
    }, 200


async def set_state(db, ids, deleted):
    now = now_ms()
    ids = [clip(i, 64) for i in (ids or [])][:500]
    await run_batch(
        db,
        [
            db.prepare(
                "UPDATE bookmarks SET deleted = ?, updated_at = ? WHERE id = ?"
            ).bind(deleted, now, i)
            for i in ids
        ],
    )
    return {"ok": True, "count": len(ids)}


async def move(db, ids, folder):
    folder = clip(folder, 512)
    now = now_ms()
    stmts = []
    for i in [clip(x, 64) for x in (ids or [])][:500]:
        got = await rows(
            db,
            "SELECT title, url, sort_index, date_added, content, description, image, tags, enriched_at FROM bookmarks WHERE id = ?",
            i,
        )
        if not got:
            continue
        b = got[0]
        new_id = key_of(folder, b["url"])
        if new_id == i:
            stmts.append(
                db.prepare(
                    "UPDATE bookmarks SET deleted = 0, updated_at = ? WHERE id = ? AND deleted = 1"
                ).bind(now, i)
            )
            continue
        stmts.append(
            db.prepare(
                "UPDATE bookmarks SET deleted = 3, updated_at = ? WHERE id = ?"
            ).bind(now, i)
        )
        stmts.append(
            db.prepare(
                "INSERT INTO bookmarks (id, parent_id, title, url, folder_path, sort_index, date_added, synced_at, updated_at, deleted, content, description, image, tags, enriched_at) "
                "VALUES (?, '', ?, ?, ?, 0, ?, ?, ?, 0, ?, ?, ?, ?, ?) "
                "ON CONFLICT(id) DO UPDATE SET deleted = 0, updated_at = excluded.updated_at"
            ).bind(
                new_id,
                b["title"],
                b["url"],
                folder,
                b["date_added"],
                now,
                now,
                b["content"],
                b["description"],
                b["image"],
                b["tags"],
                b["enriched_at"],
            )
        )
    await run_batch(db, stmts)
    return {"ok": True}


async def update_bookmark(db, data):
    old_id = clip(data.get("id"), 64)
    got = await rows(
        db,
        "SELECT title, url, folder_path, date_added, content, description, image, tags, enriched_at FROM bookmarks WHERE id = ? AND deleted = 0",
        old_id,
    )
    if not got:
        return {"error": "bookmark not found"}, 404
    b = got[0]
    url = clip(data.get("url", b["url"]), 2048).strip()
    if not re.match(r"^https?://", url):
        return {"error": "a valid http(s) url is required"}, 400
    url = canonical(url)
    folder = clip(data.get("folder_path", b["folder_path"]), 512)
    title = clip(data.get("title", b["title"]), 512).strip() or url
    new_id = key_of(folder, url)
    url_changed = url != b["url"]
    now = now_ms()
    stmts = []
    if new_id != old_id:
        stmts.append(
            db.prepare(
                "UPDATE bookmarks SET deleted = 3, updated_at = ? WHERE id = ?"
            ).bind(now, old_id)
        )
    keep = not url_changed
    stmts.append(
        db.prepare(
            "INSERT INTO bookmarks (id, parent_id, title, url, folder_path, sort_index, date_added, synced_at, updated_at, deleted, content, description, image, tags, enriched_at) "
            "VALUES (?, '', ?, ?, ?, 0, ?, ?, ?, 0, ?, ?, ?, ?, ?) "
            "ON CONFLICT(id) DO UPDATE SET title = excluded.title, deleted = 0, updated_at = excluded.updated_at"
        ).bind(
            new_id,
            title,
            url,
            folder,
            b["date_added"],
            now,
            now,
            b["content"] if keep else "",
            b["description"] if keep else "",
            b["image"] if keep else "",
            b["tags"],
            b["enriched_at"] if keep else 0,
        )
    )
    await run_batch(db, stmts)
    if url_changed:
        await enrich_one(db, {"id": new_id, "url": url, "title": title})
    return {"ok": True, "id": new_id}, 200


async def set_read(db, ids, read):
    ids = [clip(i, 64) for i in (ids or [])][:500]
    stamp = now_ms() if read else 0
    await run_batch(
        db,
        [
            db.prepare("UPDATE bookmarks SET read_at = ? WHERE id = ?").bind(stamp, i)
            for i in ids
        ],
    )
    return {"ok": True, "count": len(ids)}


async def get_settings(db):
    saved = await rows(db, "SELECT value FROM meta WHERE key = 'settings'")
    stored = json.loads(saved[0]["value"]) if saved else {}
    return {"ok": True, "inbox": stored.get("inbox") or INBOX}


async def set_settings(db, data):
    inbox = clip(data.get("inbox"), 512).strip() or INBOX
    await (
        db.prepare("INSERT OR REPLACE INTO meta (key, value) VALUES ('settings', ?)")
        .bind(json.dumps({"inbox": inbox}))
        .run()
    )
    return {"ok": True, "inbox": inbox}


async def today(db):
    now = now_ms()
    inbox = (await get_settings(db))["inbox"]
    week = now - 7 * DAY_MS
    words = "((length(content) - length(replace(content, ' ', '')) + 1) / 200 + 1)"
    queue = await rows(
        db,
        f"SELECT {LIST_COLS}, {words} AS minutes FROM bookmarks "
        "WHERE deleted = 0 AND read_at = 0 AND folder_path = ? ORDER BY date_added DESC LIMIT 20",
        inbox,
    )
    resurface = await rows(
        db,
        f"SELECT {LIST_COLS} FROM bookmarks WHERE deleted = 0 AND read_at = 0 "
        "AND folder_path != ? AND date_added > 0 AND date_added < ? ORDER BY random() LIMIT 6",
        inbox,
        now - 30 * DAY_MS,
    )
    recent = await rows(
        db,
        f"SELECT p.url, p.title, p.description, p.image, p.dwell_sec, p.visited_at, {DEVICES_SQL} AS devices "
        "FROM pages p ORDER BY p.visited_at DESC LIMIT 8",
    )
    split_devices(recent)
    by_device = await rows(
        db,
        "SELECT device, COUNT(*) AS visits, SUM(dwell_sec) AS dwell_sec FROM visits "
        "WHERE visited_at > ? GROUP BY device ORDER BY visits DESC",
        week,
    )
    urls = await rows(
        db,
        "SELECT url FROM visits WHERE visited_at > ? ORDER BY visited_at DESC LIMIT 3000",
        week,
    )
    hosts = Counter(
        (urlparse(u["url"]).hostname or "").removeprefix("www.") for u in urls
    )
    duplicates = await rows(
        db,
        "SELECT url, COUNT(*) AS copies FROM bookmarks WHERE deleted = 0 AND url != '' "
        "GROUP BY url HAVING copies > 1 ORDER BY copies DESC LIMIT 20",
    )
    return {
        "ok": True,
        "queue": queue,
        "resurface": resurface,
        "recent": recent,
        "week": {
            "visits": sum(d["visits"] for d in by_device),
            "by_device": by_device,
            "top_hosts": [{"host": h, "visits": n} for h, n in hosts.most_common(5)],
        },
        "duplicates": duplicates,
    }


async def purge(db, ids):
    ids = [clip(i, 64) for i in (ids or [])][:500]
    await run_batch(
        db,
        [
            db.prepare(
                "UPDATE bookmarks SET deleted = 2, content = '', description = '', image = '', updated_at = ? WHERE id = ?"
            ).bind(now_ms(), i)
            for i in ids
        ],
    )
    return {"ok": True, "count": len(ids)}


async def list_notes(db):
    return {
        "ok": True,
        "notes": await rows(
            db,
            "SELECT id, title, body, folder_path, created_at, updated_at FROM notes WHERE deleted = 0 ORDER BY updated_at DESC",
        ),
    }


async def save_note(db, data):
    now = now_ms()
    note_id = clip(data.get("id"), 64) or uuid.uuid4().hex
    await (
        db.prepare(
            "INSERT INTO notes (id, title, body, folder_path, created_at, updated_at, deleted) VALUES (?, ?, ?, ?, ?, ?, 0) "
            "ON CONFLICT(id) DO UPDATE SET title = excluded.title, body = excluded.body, folder_path = excluded.folder_path, updated_at = excluded.updated_at, deleted = 0"
        )
        .bind(
            note_id,
            clip(data.get("title"), 300),
            clip(data.get("body"), 200_000),
            clip(data.get("folder_path"), 512),
            now,
            now,
        )
        .run()
    )
    return {"ok": True, "id": note_id}


async def delete_note(db, note_id):
    await (
        db.prepare("UPDATE notes SET deleted = 1, updated_at = ? WHERE id = ?")
        .bind(now_ms(), clip(note_id, 64))
        .run()
    )
    return {"ok": True}


BOOKMARK_COLS = ", ".join("b." + c.strip() for c in LIST_COLS.split(","))
FILTER = re.compile(r'\b(in|device|tag|before|after):(?:"([^"]+)"|(\S+))')
HISTORY_DEFAULTS = {"days": 365, "paused": False, "exclude": []}
DAY_MS = 86_400_000


def fts_match(text):
    words = re.findall(r"\w+", text)
    if not words:
        return ""
    quoted = [f'"{w}"' for w in words]
    quoted[-1] += "*"
    return " ".join(quoted)


def day_ms(value):
    if not value:
        return 0
    try:
        day = datetime.strptime(value, "%Y-%m-%d").replace(tzinfo=UTC)
    except ValueError:
        return 0
    return int(day.timestamp() * 1000)


def date_clause(column, after, before):
    sql, args = "", []
    if after:
        sql += f" AND {column} >= ?"
        args.append(after)
    if before:
        sql += f" AND {column} < ?"
        args.append(before)
    return sql, args


async def search(db, q):
    filters = {k: quoted or bare for k, quoted, bare in FILTER.findall(q or "")}
    match = fts_match(FILTER.sub(" ", q or ""))
    out = {"ok": True, "bookmarks": [], "notes": [], "pages": []}
    if not match:
        return out

    scope = filters.get("in", "")
    device, tag = clip(filters.get("device"), 64), clip(filters.get("tag"), 64)
    after, before = day_ms(filters.get("after")), day_ms(filters.get("before"))

    if scope in ("", "bookmarks") and not device:
        extra, args = date_clause("b.updated_at", after, before)
        if tag:
            extra += " AND b.tags LIKE ?"
            args.append(f"%{tag}%")
        out["bookmarks"] = await rows(
            db,
            f"SELECT {BOOKMARK_COLS}, snippet(bookmarks_fts, -1, '', '', '…', 24) AS snippet "
            "FROM bookmarks_fts JOIN bookmarks b ON b.rowid = bookmarks_fts.rowid "
            f"WHERE bookmarks_fts MATCH ? AND b.deleted = 0{extra} "
            "ORDER BY bm25(bookmarks_fts, 8, 2, 3, 1, 3) LIMIT 60",
            match,
            *args,
        )

    if scope in ("", "notes") and not device and not tag:
        extra, args = date_clause("n.updated_at", after, before)
        out["notes"] = await rows(
            db,
            "SELECT n.id, n.title, n.updated_at, snippet(notes_fts, -1, '', '', '…', 24) AS snippet "
            "FROM notes_fts JOIN notes n ON n.rowid = notes_fts.rowid "
            f"WHERE notes_fts MATCH ? AND n.deleted = 0{extra} "
            "ORDER BY bm25(notes_fts, 8, 1) LIMIT 30",
            match,
            *args,
        )

    if scope in ("", "history") and not tag:
        extra, args = date_clause("p.visited_at", after, before)
        if device:
            extra += " AND EXISTS (SELECT 1 FROM visits v WHERE v.url = p.url AND v.device = ?)"
            args.append(device)
        out["pages"] = await rows(
            db,
            f"SELECT p.url, p.title, p.description, p.image, p.visited_at, {DEVICES_SQL} AS devices, "
            "snippet(pages_fts, -1, '', '', '…', 24) AS snippet "
            "FROM pages_fts JOIN pages p ON p.rowid = pages_fts.rowid "
            f"WHERE pages_fts MATCH ?{extra} "
            "ORDER BY bm25(pages_fts, 8, 2, 3, 1) LIMIT 30",
            match,
            *args,
        )
        split_devices(out["pages"])
    return out


async def get_history_settings(db):
    saved = await rows(db, "SELECT value FROM meta WHERE key = 'history'")
    stored = json.loads(saved[0]["value"]) if saved else {}
    return {"ok": True, **HISTORY_DEFAULTS, **stored}


async def set_history_settings(db, data):
    current = await get_history_settings(db)
    days = min(to_int(data.get("days", current["days"])), 3650)
    exclude = data.get("exclude", current["exclude"])
    settings = {
        "days": max(days, 0),
        "paused": bool(data.get("paused", current["paused"])),
        "exclude": [
            clip(d, 253).strip().lower().removeprefix("www.")
            for d in exclude[:200]
            if str(d).strip()
        ],
    }
    await (
        db.prepare("INSERT OR REPLACE INTO meta (key, value) VALUES ('history', ?)")
        .bind(json.dumps(settings))
        .run()
    )
    return {"ok": True, **settings}


def is_excluded(url, exclude):
    host = (urlparse(url).hostname or "").removeprefix("www.")
    return any(host == d or host.endswith("." + d) for d in exclude)


async def clip_page(db, data, settings):
    url = clip(data.get("url"), 2048)
    if not re.match(r"^https?://", url):
        return {"error": "bad url"}, 400
    content = clip(data.get("content"), MAX_CONTENT)
    desc, image, title = (
        clip(data.get("description"), 600),
        clip(data.get("image"), 2048),
        clip(data.get("title"), 512),
    )
    now = now_ms()
    dwell = to_int(data.get("dwell_sec"))

    await (
        db.prepare(
            "UPDATE bookmarks SET content = ?, description = CASE WHEN ? != '' THEN ? ELSE description END, "
            "image = CASE WHEN ? != '' THEN ? ELSE image END, enriched_at = ? WHERE url = ? AND deleted = 0"
        )
        .bind(content, desc, desc, image, image, now, url)
        .run()
    )
    remembered = (
        data.get("history")
        and not settings["paused"]
        and not is_excluded(url, settings["exclude"])
    )
    if not remembered:
        return {"ok": True}, 200

    await db.batch(
        to_js(
            [
                db.prepare(
                    "INSERT INTO pages (url, title, description, image, content, dwell_sec, visited_at) VALUES (?, ?, ?, ?, ?, ?, ?) "
                    "ON CONFLICT(url) DO UPDATE SET title = excluded.title, description = excluded.description, image = excluded.image, "
                    "content = excluded.content, dwell_sec = pages.dwell_sec + excluded.dwell_sec, visited_at = excluded.visited_at"
                ).bind(url, title, desc, image, content, dwell, now),
                db.prepare(
                    "INSERT INTO visits (url, device, visited_at, dwell_sec) VALUES (?, ?, ?, ?)"
                ).bind(url, clip(data.get("device"), 64), now, dwell),
            ]
        )
    )
    return {"ok": True}, 200


async def clip_pages(db, data):
    settings = await get_history_settings(db)
    pages = data.get("pages")
    if not isinstance(pages, list):
        return await clip_page(db, data, settings)
    saved = 0
    for page in pages[:100]:
        _, status = await clip_page(db, page, settings)
        saved += 1 if status == 200 else 0
    if settings["days"]:
        cutoff = now_ms() - settings["days"] * DAY_MS
        await run_batch(
            db,
            [
                db.prepare("DELETE FROM pages WHERE visited_at < ?").bind(cutoff),
                db.prepare("DELETE FROM visits WHERE visited_at < ?").bind(cutoff),
            ],
        )
    return {"ok": True, "saved": saved}, 200


async def page_info(db, url):
    url = clip(url, 2048)
    bms = await rows(
        db,
        "SELECT id, title, folder_path, description, image, content, enriched_at FROM bookmarks WHERE url = ? AND deleted = 0",
        url,
    )
    pg = await rows(
        db,
        f"SELECT title, description, image, content, dwell_sec, visited_at, {DEVICES_SQL} AS devices FROM pages p WHERE url = ?",
        url,
    )
    pg = pg[0] if pg else None
    best = max(
        [b["content"] for b in bms] + ([pg["content"]] if pg else []) + [""], key=len
    )
    settings = await get_history_settings(db)
    history = None
    if pg:
        history = {
            "dwell_sec": pg["dwell_sec"],
            "visited_at": pg["visited_at"],
            "devices": (pg["devices"] or "").split(",") if pg["devices"] else [],
        }
    return {
        "ok": True,
        "bookmarked": bool(bms),
        "folders": [b["folder_path"] for b in bms],
        "history": history,
        "title": (pg or {}).get("title") or (bms[0]["title"] if bms else ""),
        "description": (pg or {}).get("description")
        or (bms[0]["description"] if bms else ""),
        "image": (pg or {}).get("image") or (bms[0]["image"] if bms else ""),
        "content": best,
        "words": len(best.split()) if best else 0,
        "retention_days": settings["days"],
    }


async def forget_page(db, url):
    if not url or url == "all":
        await run_batch(
            db, [db.prepare("DELETE FROM pages"), db.prepare("DELETE FROM visits")]
        )
        return {"ok": True}
    url = clip(url, 2048)
    await run_batch(
        db,
        [
            db.prepare("DELETE FROM pages WHERE url = ?").bind(url),
            db.prepare("DELETE FROM visits WHERE url = ?").bind(url),
        ],
    )
    return {"ok": True}


def split_devices(pages):
    for p in pages:
        p["devices"] = p["devices"].split(",") if p["devices"] else []


async def list_pages(db, before="", device="", limit=""):
    limit = max(1, min(to_int(limit, 100), 200))
    where, args = "p.visited_at < ?", [to_int(before) or now_ms() + DAY_MS]
    if device:
        where += (
            " AND EXISTS (SELECT 1 FROM visits v WHERE v.url = p.url AND v.device = ?)"
        )
        args.append(clip(device, 64))
    pages = await rows(
        db,
        f"SELECT p.url, p.title, p.description, p.image, p.dwell_sec, p.visited_at, {DEVICES_SQL} AS devices "
        f"FROM pages p WHERE {where} ORDER BY p.visited_at DESC LIMIT ?",
        *args,
        limit,
    )
    split_devices(pages)
    known = await rows(
        db, "SELECT DISTINCT device FROM visits WHERE device != '' ORDER BY device"
    )
    return {
        "ok": True,
        "pages": pages,
        "next": pages[-1]["visited_at"] if len(pages) == limit else None,
        "devices": [d["device"] for d in known],
    }


class _Page(HTMLParser):
    SKIP = {
        "script",
        "style",
        "noscript",
        "svg",
        "nav",
        "footer",
        "header",
        "aside",
        "form",
        "iframe",
    }

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.meta, self.title, self.text, self._skip, self._in_title = (
            {},
            "",
            [],
            0,
            False,
        )

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "meta":
            k = (a.get("property") or a.get("name") or "").lower()
            if k and a.get("content") and k not in self.meta:
                self.meta[k] = a["content"]
        elif tag == "title":
            self._in_title = True
        elif tag in self.SKIP:
            self._skip += 1

    def handle_endtag(self, tag):
        if tag == "title":
            self._in_title = False
        elif tag in self.SKIP and self._skip:
            self._skip -= 1

    def handle_data(self, data):
        if self._in_title:
            self.title += data
        elif not self._skip:
            s = data.strip()
            if len(s) > 2:
                self.text.append(s)


YOUTUBE_HOSTS = ("youtube.com", "m.youtube.com", "youtu.be")


async def oembed(endpoint, url):
    resp = await js.fetch(
        endpoint + js.encodeURIComponent(url),
        to_js(
            {"signal": js.AbortSignal.timeout(6000)},
            dict_converter=js.Object.fromEntries,
        ),
    )
    if not resp.ok:
        return {}
    return py(await resp.json())


async def enrich_one(db, row):
    url = row["url"]
    title = image = desc = content = ""
    try:
        host = (urlparse(url).hostname or "").removeprefix("www.")
        if host in X_HOSTS:
            data = await oembed(
                "https://publish.twitter.com/oembed?omit_script=1&url=", url
            )
            text = " ".join(
                htmllib.unescape(re.sub(r"<[^>]+>", " ", data.get("html", ""))).split()
            )
            author = data.get("author_name", "")
            if text:
                title = f"{author}: {text}"[:120] if author else text[:120]
                desc, content = text[:600], text
        elif host in YOUTUBE_HOSTS:
            data = await oembed("https://www.youtube.com/oembed?format=json&url=", url)
            title = data.get("title", "")[:512]
            image = data.get("thumbnail_url", "")
            desc = f"{data.get('author_name', '')} on YouTube".strip()[:600]
            content = f"{title}\n{data.get('author_name', '')}"
        elif urlparse(url).scheme in ("http", "https"):
            opts = to_js(
                {
                    "headers": {
                        "user-agent": "Mozilla/5.0 (compatible; MarkBaseBot/2.1)",
                        "accept": "text/html",
                    },
                    "redirect": "follow",
                    "signal": js.AbortSignal.timeout(6000),
                },
                dict_converter=js.Object.fromEntries,
            )
            resp = await js.fetch(url, opts)
            ctype = (resp.headers.get("content-type") or "").lower()
            if getattr(resp, "ok", False) and "html" in ctype:
                html = (await resp.text())[:400_000]
                p = _Page()
                p.feed(html)
                m = p.meta
                title = (m.get("og:title") or p.title or "").strip()[:512]
                image = (
                    m.get("og:image")
                    or m.get("twitter:image")
                    or m.get("og:image:url")
                    or ""
                )
                if image:
                    image = urljoin(url, image)[:2048]
                desc = (
                    m.get("og:description")
                    or m.get("description")
                    or m.get("twitter:description")
                    or ""
                )[:600]
                content = " ".join(p.text)[:20_000]
    except Exception:
        pass
    await (
        db.prepare(
            "UPDATE bookmarks SET image = ?, description = ?, content = CASE WHEN content = '' THEN ? ELSE content END, "
            "title = CASE WHEN ? != '' AND (title = '' OR title = url) THEN ? ELSE title END, enriched_at = ? WHERE id = ?"
        )
        .bind(image, desc, content, title, title, now_ms(), row["id"])
        .run()
    )


async def enrich(db, limit=8):
    todo = await rows(
        db,
        f"SELECT id, url FROM bookmarks WHERE deleted = 0 AND enriched_at = 0 LIMIT {max(1, min(int(limit), 10))}",
    )
    await asyncio.gather(*[enrich_one(db, r) for r in todo])
    left = await rows(
        db, "SELECT COUNT(*) AS n FROM bookmarks WHERE deleted = 0 AND enriched_at = 0"
    )
    return {
        "ok": True,
        "done": len(todo),
        "remaining": int(left[0]["n"]) if left else 0,
    }
