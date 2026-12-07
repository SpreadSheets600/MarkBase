import hmac
import json
import re
import secrets
import time
from urllib.parse import parse_qs, urlparse

import js
import sync
from pyodide.ffi import to_js
from workers import Response, WorkerEntrypoint

MAX_FILE = 10_000_000
FILE_TYPES = ("image/png", "image/jpeg", "image/webp", "image/gif", "application/pdf")
FILE_ID = re.compile(r"^/v1/files/([0-9a-f]{32})$")

CORS_HEADERS = {
    "access-control-allow-origin": "*",
    "access-control-allow-methods": "GET, POST, DELETE, OPTIONS",
    "access-control-allow-headers": "content-type, authorization",
    "access-control-max-age": "86400",
}


def authenticate(request, token):
    header = request.headers.get("authorization") or ""
    if not header.startswith("Bearer "):
        return False
    return hmac.compare_digest(header.removeprefix("Bearer ").strip(), token)


def json_response(payload, status=200):
    headers = {"content-type": "application/json; charset=utf-8", **CORS_HEADERS}
    return Response(json.dumps(payload), status=status, headers=headers)


def reply(result):
    payload, status = result if isinstance(result, tuple) else (result, 200)
    return json_response(payload, status)


def parse_json(text):
    try:
        return json.loads(text or "{}")
    except json.JSONDecodeError:
        return None


class Default(WorkerEntrypoint):
    async def fetch(self, request):
        path = urlparse(request.url).path.rstrip("/") or "/"
        method = request.method

        if method == "OPTIONS":
            return Response("", status=204, headers=CORS_HEADERS)

        if path in ("/health", "/v1/health") and method == "GET":
            health = {
                "ok": True,
                "service": "markbase",
                "time": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
            }
            return json_response(health)
        if path == "/v1/favicon" and method in ("GET", "HEAD"):
            return await self.handle_favicon(request)
        if path == "/v1/auth/google" and method == "POST":
            return await self.handle_google_auth(request)
        if path == "/v1/auth/me" and method == "GET":
            return await self.handle_me(request)

        if method == "GET" and FILE_ID.match(path):
            return await self.get_file(FILE_ID.match(path).group(1))
        if not path.startswith("/v1"):
            return await self.serve_asset(request, path)

        token = self.env.SYNC_TOKEN
        if not token:
            return json_response({"error": "SYNC_TOKEN secret is not set"}, 500)
        if not authenticate(request, token):
            return json_response({"error": "unauthorized"}, 401)

        if (method, path) == ("POST", "/v1/files"):
            return await self.put_file(request)

        data = parse_json(await request.text()) if method == "POST" else {}
        if data is None:
            return json_response({"error": "invalid JSON body"}, 400)
        query = parse_qs(urlparse(request.url).query)

        def arg(name, default=""):
            return (query.get(name) or [default])[0]

        db = self.env.DB
        route = (method, path)

        if route == ("POST", "/v1/changes"):
            return reply(await sync.changes(db, data))
        if route == ("GET", "/v1/bookmarks"):
            return reply(await sync.list_bookmarks(db, trash=arg("trash") == "1"))
        if route == ("POST", "/v1/bookmarks"):
            return reply(await sync.add_bookmark(db, data))
        if route == ("POST", "/v1/bookmarks/trash"):
            return reply(await sync.set_state(db, data.get("ids"), 1))
        if route == ("POST", "/v1/bookmarks/restore"):
            return reply(await sync.set_state(db, data.get("ids"), 0))
        if route == ("POST", "/v1/bookmarks/purge"):
            return reply(await sync.purge(db, data.get("ids")))
        if route == ("POST", "/v1/bookmarks/read"):
            return reply(
                await sync.set_read(db, data.get("ids"), data.get("read", True))
            )
        if route == ("GET", "/v1/today"):
            return reply(await sync.today(db))
        if route == ("POST", "/v1/bookmarks/update"):
            return reply(await sync.update_bookmark(db, data))
        if route == ("POST", "/v1/bookmarks/move"):
            return reply(await sync.move(db, data.get("ids"), data.get("folder_path")))
        if route == ("POST", "/v1/folders/rename"):
            return reply(await sync.rename_folder(db, data.get("from"), data.get("to")))
        if route == ("POST", "/v1/folders/delete"):
            return reply(await sync.delete_folder(db, data.get("path")))
        if route == ("GET", "/v1/settings"):
            return reply(await sync.get_settings(db))
        if route == ("POST", "/v1/settings"):
            return reply(await sync.set_settings(db, data))
        if route == ("GET", "/v1/notes"):
            return reply(await sync.list_notes(db))
        if route == ("POST", "/v1/notes"):
            return reply(await sync.save_note(db, data))
        if route == ("DELETE", "/v1/notes"):
            return reply(await sync.delete_note(db, arg("id")))
        if route == ("GET", "/v1/search"):
            return reply(await sync.search(db, arg("q")))
        if route == ("POST", "/v1/clip"):
            return reply(await sync.clip_pages(db, data))
        if route == ("GET", "/v1/page"):
            return reply(await sync.page_info(db, arg("url")))
        if route == ("GET", "/v1/pages"):
            return reply(
                await sync.list_pages(db, arg("before"), arg("device"), arg("limit"))
            )
        if route == ("DELETE", "/v1/pages"):
            return reply(await sync.forget_page(db, arg("url")))
        if route == ("GET", "/v1/history/settings"):
            return reply(await sync.get_history_settings(db))
        if route == ("POST", "/v1/history/settings"):
            return reply(await sync.set_history_settings(db, data))
        if route == ("POST", "/v1/enrich"):
            return reply(await sync.enrich(db, sync.to_int(data.get("limit"), 8)))

        if path in ("/v1/bookmarks", "/v1/notes", "/v1/pages"):
            return json_response({"error": "method not allowed"}, 405)
        return json_response({"error": "not found", "path": path}, 404)

    async def put_file(self, request):
        kind = (request.headers.get("content-type") or "").split(";")[0].strip()
        if kind not in FILE_TYPES:
            return json_response({"error": "unsupported file type"}, 415)
        body = await request.js_object.arrayBuffer()
        if body.byteLength > MAX_FILE:
            return json_response({"error": "file too large"}, 413)
        file_id = secrets.token_hex(16)
        options = to_js(
            {"metadata": {"type": kind}}, dict_converter=js.Object.fromEntries
        )
        await self.env.FILES.put(file_id, body, options)
        return json_response({"ok": True, "id": file_id, "url": f"/v1/files/{file_id}"})

    async def get_file(self, file_id):
        found = await self.env.FILES.getWithMetadata(file_id, "arrayBuffer")
        if found.value is None:
            return json_response({"error": "not found"}, 404)
        headers = {
            "content-type": found.metadata.type,
            "cache-control": "public, max-age=31536000, immutable",
            "x-content-type-options": "nosniff",
            "access-control-allow-origin": "*",
        }
        return Response(found.value, status=200, headers=headers)

    async def serve_asset(self, request, path):
        if path in ("/app", "/app/"):
            return await self.env.ASSETS.fetch("/app/main")
        res = await self.env.ASSETS.fetch(request)
        if res.status == 404 and "." not in path:
            return await self.env.ASSETS.fetch("/index.html")
        return res

    async def handle_google_auth(self, request):
        body = parse_json(await request.text())
        if body is None:
            return json_response({"error": "invalid JSON"}, 400)

        id_token = (body.get("id_token") or "").strip()
        access_token = (body.get("access_token") or "").strip()
        if not id_token and not access_token:
            return json_response({"error": "id_token or access_token required"}, 400)

        param = f"id_token={id_token}" if id_token else f"access_token={access_token}"
        resp = await js.fetch(f"https://oauth2.googleapis.com/tokeninfo?{param}")
        if not resp.ok:
            return json_response({"error": "Google rejected the token"}, 401)
        info = json.loads(await resp.text())

        client_id = str(getattr(self.env, "GOOGLE_CLIENT_ID", "") or "").strip()
        audience = str(info.get("aud") or info.get("issued_to") or "").strip()
        if not client_id or audience != client_id:
            return json_response({"error": "token audience mismatch"}, 401)

        allowed = {
            e.strip().lower()
            for e in str(getattr(self.env, "ALLOWED_EMAILS", "") or "").split(",")
            if e.strip()
        }
        email = str(info.get("email") or "").lower()
        verified = str(info.get("email_verified") or info.get("verified_email"))
        if email not in allowed or verified.lower() != "true":
            return json_response({"error": "this account is not allowed"}, 403)

        user = {
            "name": body.get("name") or info.get("name") or email.split("@")[0],
            "email": email,
            "picture": body.get("picture") or info.get("picture", ""),
            "sub": info.get("sub") or info.get("user_id", ""),
        }
        token = str(self.env.SYNC_TOKEN or "").strip()
        return json_response({"ok": True, "token": token, "user": user})

    async def handle_me(self, request):
        token = self.env.SYNC_TOKEN
        if not token or not authenticate(request, token):
            return json_response({"error": "unauthorized"}, 401)
        return json_response({"ok": True, "authenticated": True})

    async def handle_favicon(self, request):
        query = parse_qs(urlparse(request.url).query)
        domain = (query.get("domain") or [""])[0].strip().lower()
        valid = all(c.isalnum() or c in ".-_" for c in domain)
        if not domain or len(domain) > 253 or not valid:
            return Response("bad domain", status=400)
        upstream = await js.fetch(
            f"https://www.google.com/s2/favicons?sz=64&domain={domain}"
        )
        if not upstream.ok:
            return Response("upstream error", status=502)
        headers = {
            "content-type": upstream.headers.get("content-type") or "image/png",
            "cache-control": "public, max-age=86400",
            "access-control-allow-origin": "*",
        }
        return Response(await upstream.arrayBuffer(), status=200, headers=headers)
