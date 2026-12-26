const DEFAULT_ENDPOINT = "https://markbase-api.spreadsheets600.workers.dev";
const DEFAULT_SYNC_MIN = 15;
const RETRY_SCHEDULE_MIN = [1, 4, 15];
const MAX_PAYLOAD = 5000;
const MIN_WORDS = 80;

let retryAttempt = 0;
let running = false;
let rerun = false;

async function armAlarm() {
  const { syncMinutes } = await chrome.storage.local.get(["syncMinutes"]);
  const period = [15, 30, 60].includes(syncMinutes)
    ? syncMinutes
    : DEFAULT_SYNC_MIN;
  await chrome.alarms.create("markbase-periodic", {
    periodInMinutes: period,
    delayInMinutes: period,
  });
}

const MAX_MENU_FOLDERS = 40;
const DEFAULT_INBOX = "Other bookmarks / Inbox";

chrome.runtime.onInstalled.addListener(async ({ reason }) => {
  if (reason === "update") await chrome.storage.local.remove("known");
  armAlarm();
  syncNow("install");
  buildMenus();
});

async function buildMenus() {
  const { libCache = [] } = await chrome.storage.local.get("libCache");
  const { inboxFolder } = await getConfig();
  const paths = libCache.flatMap((b) => {
    const parts = (b.folder_path || "").split(" / ");
    return parts.map((_, i) => parts.slice(0, i + 1).join(" / "));
  });
  const folders = [...new Set(paths.filter(Boolean))]
    .filter((f) => f !== inboxFolder)
    .sort()
    .slice(0, MAX_MENU_FOLDERS);
  const menu = (id, title, contexts, parentId) =>
    chrome.contextMenus.create({ id, title, contexts, parentId });
  await chrome.contextMenus.removeAll();
  for (const [kind, title, ctx] of [
    ["link", "Save link to MarkBase", "link"],
    ["page", "Save page to MarkBase", "page"],
  ]) {
    menu(`save-${kind}`, title, [ctx]);
    menu(`save-${kind}::`, `Inbox (${inboxFolder})`, [ctx], `save-${kind}`);
    for (const f of folders) menu(`save-${kind}::${f}`, f, [ctx], `save-${kind}`);
  }
  menu("save-selection", "Save selection as note", ["selection"]);
}

async function quickSave(kind, url, selection, pageTitle, folder) {
  const { endpoint, token, inboxFolder } = await getConfig();
  const flash = (text, color) => {
    chrome.action.setBadgeBackgroundColor({ color });
    chrome.action.setBadgeText({ text });
    setTimeout(() => chrome.action.setBadgeText({ text: "" }), 2500);
  };
  if (!token) return flash("!", "#f43f5e");
  const body =
    kind === "note"
      ? { title: (pageTitle || url).slice(0, 120), body: `${selection}\n\nSource: ${url}` }
      : { url, folder_path: folder || inboxFolder };
  const res = await fetch(`${endpoint}/v1/${kind === "note" ? "notes" : "bookmarks"}`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify(body),
  }).catch(() => null);
  if (!res || !res.ok) return flash("!", "#f43f5e");
  flash("OK", "#8b5cf6");
  if (kind !== "note") syncNow("manual");
}

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === "save-selection")
    return quickSave("note", info.pageUrl, info.selectionText, tab?.title);
  const folder = String(info.menuItemId).split("::").slice(1).join("::");
  quickSave("bookmark", info.linkUrl || info.pageUrl, null, null, folder);
});

chrome.commands.onCommand.addListener(async (cmd) => {
  if (cmd !== "save-page") return;
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab?.url) quickSave("bookmark", tab.url);
});
chrome.runtime.onStartup.addListener(() => {
  buildMenus();
  armAlarm();
  syncNow("startup");
});
chrome.storage.onChanged.addListener((ch) => {
  if (ch.syncMinutes) armAlarm();
  if (ch.libCache || ch.inboxFolder) buildMenus();
});

let bookmarkTimer = null;
let applyingRemote = false;

function scheduleBookmarkSync(delay = 400) {
  if (applyingRemote) return;
  clearTimeout(bookmarkTimer);
  bookmarkTimer = setTimeout(() => {
    syncNow("instant-bookmark");
  }, delay);
}

chrome.bookmarks.onCreated.addListener((_id, node) => {
  if (applyingRemote) return;
  if (node && node.url) captureBookmarkedTab(node.url);
  scheduleBookmarkSync(350);
});
chrome.bookmarks.onRemoved.addListener(() => scheduleBookmarkSync(350));
chrome.bookmarks.onChanged.addListener(() => scheduleBookmarkSync(350));
chrome.bookmarks.onMoved.addListener(() => scheduleBookmarkSync(350));
chrome.bookmarks.onChildrenReordered.addListener(() =>
  scheduleBookmarkSync(350),
);

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === "markbase-periodic") syncNow("periodic");
  if (alarm.name === "markbase-retry") syncNow("retry");
});

async function getConfig() {
  const c = await chrome.storage.local.get([
    "endpoint",
    "token",
    "ignoredFolders",
    "autosync",
    "inboxFolder",
  ]);
  return {
    endpoint: (c.endpoint || DEFAULT_ENDPOINT).trim().replace(/\/+$/, ""),
    token: (c.token || "").trim(),
    ignoredFolders: Array.isArray(c.ignoredFolders) ? c.ignoredFolders : [],
    autosync: c.autosync !== false,
    inboxFolder: (c.inboxFolder || "").trim() || DEFAULT_INBOX,
  };
}

async function setStatus(patch) {
  const { status = {} } = await chrome.storage.local.get(["status"]);
  await chrome.storage.local.set({ status: { ...status, ...patch } });
  if (patch.phase === "ok") {
    chrome.action.setBadgeText({ text: "" });
  } else if (patch.phase === "error") {
    chrome.action.setBadgeBackgroundColor({ color: "#ef4444" });
    chrome.action.setBadgeText({ text: "!" });
  }
}

function rootName(node) {
  const t = (node.title || "").toLowerCase();
  if (node.id === "1" || node.id === "toolbar_____" || /(bar|toolbar)$/.test(t))
    return "Bookmarks bar";
  if (node.id === "2" || node.id === "unfiled_____" || /^other/.test(t))
    return "Other bookmarks";
  if (node.id === "menu________") return "Bookmarks menu";
  if (node.id === "3" || node.id === "mobile______" || /mobile/.test(t))
    return "Mobile bookmarks";
  return (node.title || "Bookmarks").trim();
}

const keyOf = (folder, url) => `${folder}\n${url}`;

async function snapshot() {
  const { ignoredFolders } = await getConfig();
  const [tree] = await chrome.bookmarks.getTree();
  const out = new Map();
  const walk = (node, parts) => {
    if (node.url) {
      if (!/^https?:/i.test(node.url)) return;
      const folder = parts.join(" / ");
      if (
        ignoredFolders.some(
          (ig) => folder === ig || folder.startsWith(ig + " / "),
        )
      )
        return;
      out.set(keyOf(folder, node.url), {
        id: node.id,
        title: node.title || "",
        url: node.url,
        folder_path: folder,
        sort_index: typeof node.index === "number" ? node.index : 0,
        date_added: Math.round(node.dateAdded || 0),
      });
    } else {
      for (const c of node.children || [])
        walk(c, [...parts, (node.title || "").trim()]);
    }
  };
  for (const root of tree.children || []) {
    for (const c of root.children || []) {
      if (c.url) walk(c, [rootName(root)]);
      else walk(c, [rootName(root)]);
    }
  }
  return out;
}

async function rootByName(name) {
  const [tree] = await chrome.bookmarks.getTree();
  const roots = tree.children || [];
  return (
    roots.find((r) => rootName(r) === name) ||
    roots.find((r) => rootName(r) === "Other bookmarks") ||
    roots[0]
  );
}

async function ensureFolder(path) {
  const parts = (path || "")
    .split(" / ")
    .map((s) => s.trim())
    .filter(Boolean);
  if (!parts.length) parts.push("Other bookmarks");
  let node = await rootByName(parts[0]);
  for (const name of parts.slice(1)) {
    const kids = await chrome.bookmarks.getChildren(node.id);
    let next = kids.find((k) => !k.url && (k.title || "").trim() === name);
    if (!next)
      next = await chrome.bookmarks.create({ parentId: node.id, title: name });
    node = next;
  }
  return node.id;
}

async function removeEmptyFolders(ids) {
  const [tree] = await chrome.bookmarks.getTree();
  const roots = new Set([tree.id, ...(tree.children || []).map((r) => r.id)]);
  for (let id of ids) {
    while (id && !roots.has(id)) {
      const [node] = await chrome.bookmarks.getSubTree(id).catch(() => []);
      if (!node || node.children?.length) break;
      await chrome.bookmarks.remove(id);
      id = node.parentId;
    }
  }
}

async function syncNow(reason = "manual") {
  if (running) {
    rerun = true;
    return;
  }
  running = true;
  try {
    await doSync(reason);
  } finally {
    running = false;
    if (rerun) {
      rerun = false;
      setTimeout(() => syncNow("queued"), 600);
    }
  }
}

async function cacheLibrary(endpoint, token) {
  const res = await fetch(`${endpoint}/v1/bookmarks`, {
    headers: { authorization: `Bearer ${token}` },
  }).catch(() => null);
  if (!res?.ok) return;
  const { bookmarks = [] } = await res.json();
  await chrome.storage.local.set({ libCache: bookmarks });
}

async function pullSettings(endpoint, token) {
  const res = await fetch(`${endpoint}/v1/settings`, {
    headers: { authorization: `Bearer ${token}` },
  });
  if (!res.ok) return;
  const { inbox } = await res.json();
  await chrome.storage.local.set({ inboxFolder: inbox });
}

async function doSync(reason) {
  const { endpoint, token, autosync } = await getConfig();
  if (!token) {
    await setStatus({
      phase: "unconfigured",
      reason,
      error: "Sign in on the MarkBase dashboard to connect this browser.",
    });
    return;
  }
  if (!autosync && reason !== "manual") {
    await setStatus({ phase: "paused", reason });
    return;
  }

  try {
    await setStatus({ phase: "syncing", reason });
    const local = await snapshot();
    const { cursor = 0, known = null } = await chrome.storage.local.get([
      "cursor",
      "known",
    ]);

    const upserts = [];
    const deletes = [];
    for (const [k, b] of local) {
      if (!known || known[k] === undefined || known[k] !== b.title) {
        upserts.push({
          url: b.url,
          title: b.title,
          folder_path: b.folder_path,
          sort_index: b.sort_index,
          date_added: b.date_added,
        });
      }
    }
    if (known) {
      for (const k of Object.keys(known)) {
        if (!local.has(k)) {
          const [folder_path, url] = k.split("\n");
          deletes.push({ folder_path, url });
        }
      }
    }

    const res = await fetch(`${endpoint}/v1/changes`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        cursor,
        upserts: upserts.slice(0, MAX_PAYLOAD),
        deletes: deletes.slice(0, MAX_PAYLOAD),
      }),
    });
    if (res.status === 401)
      throw new Error("Session expired - sign in again on the dashboard.");
    if (!res.ok)
      throw new Error(
        `HTTP ${res.status} ${(await res.text().catch(() => "")).slice(0, 160)}`,
      );
    const body = await res.json();

    let applied = 0;
    const emptied = new Set();
    applyingRemote = true;
    try {
      for (const c of body.changes || []) {
        if (c.updated_at === body.cursor) continue;
        const k = keyOf(c.folder_path || "", URL.canParse(c.url) ? new URL(c.url).href : c.url);
        const mine = local.get(k);
        if (c.deleted) {
          if (!mine) continue;
          const [node] = await chrome.bookmarks.get(mine.id);
          await chrome.bookmarks.remove(mine.id);
          emptied.add(node.parentId);
        } else if (!mine) {
          const parentId = await ensureFolder(c.folder_path);
          await chrome.bookmarks.create({ parentId, title: c.title || c.url, url: c.url });
        } else if (mine.title !== c.title) {
          await chrome.bookmarks.update(mine.id, { title: c.title });
        } else continue;
        applied++;
      }
      await removeEmptyFolders(emptied);
    } finally {
      applyingRemote = false;
    }

    const after = applied ? await snapshot() : local;
    const nextKnown = {};
    for (const [k, b] of after) nextKnown[k] = b.title;
    for (const u of upserts.slice(MAX_PAYLOAD)) delete nextKnown[keyOf(u.folder_path, u.url)];
    for (const d of deletes.slice(MAX_PAYLOAD)) nextKnown[keyOf(d.folder_path, d.url)] = known[keyOf(d.folder_path, d.url)];
    await chrome.storage.local.set({ cursor: body.cursor, known: nextKnown });
    if (upserts.length > MAX_PAYLOAD || deletes.length > MAX_PAYLOAD) scheduleBookmarkSync(1000);

    retryAttempt = 0;
    await chrome.alarms.clear("markbase-retry");
    await setStatus({
      phase: "ok",
      reason,
      count: after.size,
      pushed: upserts.length + deletes.length,
      pulled: applied,
      lastSyncTs: Date.now(),
      error: null,
    });

    await cacheLibrary(endpoint, token);
    await pullSettings(endpoint, token);
    await flushClips(endpoint, token);

    if (upserts.length)
      fetch(`${endpoint}/v1/enrich`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ limit: 8 }),
      }).catch(() => {});
  } catch (err) {
    const attempt = Math.min(retryAttempt, RETRY_SCHEDULE_MIN.length - 1);
    retryAttempt = attempt + 1;
    chrome.alarms.create("markbase-retry", {
      delayInMinutes: RETRY_SCHEDULE_MIN[attempt],
    });
    await setStatus({
      phase: "error",
      reason,
      error: String((err && err.message) || err),
    });
    console.error("[markbase] sync failed:", err);
  }
}

const BLOCKED_HOSTS =
  /(^|\.)(accounts\.google\.com|mail\.google\.com|outlook\.(live|office)\.com|paypal\.com|1password\.com|bitwarden\.com|lastpass\.com|web\.whatsapp\.com)$|bank|login|signin|auth\./i;

async function settings() {
  const s = await chrome.storage.local.get([
    "captureBookmarks",
    "smartHistory",
    "historyExclude",
    "dwellSeconds",
  ]);
  return {
    captureBookmarks: s.captureBookmarks !== false,
    smartHistory: s.smartHistory !== false,
    dwellSeconds: [10, 30, 60].includes(s.dwellSeconds) ? s.dwellSeconds : 10,
    exclude: s.historyExclude || [],
  };
}

const pendingDwell = new Map();

async function injectCapture(tabId) {
  try {
    await chrome.scripting.executeScript({
      target: { tabId },
      files: ["capture.js"],
    });
    return true;
  } catch {
    return false;
  }
}

async function captureBookmarkedTab(url) {
  const { captureBookmarks } = await settings();
  if (!captureBookmarks) return;
  const base = url.split("#")[0];
  const tabs = await chrome.tabs.query({});
  const tab = tabs.find((t) => t.url && t.url.split("#")[0] === base);
  if (tab) injectCapture(tab.id);
}

let historyFlushTimer = null;
function scheduleHistoryFlush(delayMs = 20000) {
  clearTimeout(historyFlushTimer);
  historyFlushTimer = setTimeout(async () => {
    const { endpoint, token } = await getConfig();
    if (token) await flushClips(endpoint, token);
  }, delayMs);
}

async function queueClip(page, dwell) {
  const { pendingClips = [] } = await chrome.storage.local.get([
    "pendingClips",
  ]);
  const next = pendingClips.filter((c) => c.url !== page.url);
  const prev = pendingClips.find((c) => c.url === page.url);
  next.push({
    ...page,
    content: (page.content || "").slice(0, 40000),
    history: dwell > 0 || !!(prev && prev.history),
    dwell_sec: (dwell || 0) + ((prev && prev.dwell_sec) || 0),
  });
  await chrome.storage.local.set({ pendingClips: next.slice(-60) });
  scheduleHistoryFlush(20000);
}

async function deviceName() {
  const { deviceName: saved } = await chrome.storage.local.get("deviceName");
  if (saved) return saved;
  const ua = navigator.userAgent;
  const browser = /Firefox/.test(ua) ? "Firefox" : /Edg\//.test(ua) ? "Edge" : "Chrome";
  const os = /Windows/.test(ua) ? "Windows" : /Android/.test(ua) ? "Android" : /Mac/.test(ua) ? "Mac" : "Linux";
  const name = `${browser} on ${os}`;
  await chrome.storage.local.set({ deviceName: name });
  return name;
}

async function flushClips(endpoint, token) {
  const { pendingClips = [] } = await chrome.storage.local.get([
    "pendingClips",
  ]);
  if (!pendingClips.length) return;
  const device = await deviceName();
  const res = await fetch(`${endpoint}/v1/clip`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      pages: pendingClips.map((c) => ({ ...c, device })),
    }),
  }).catch(() => null);
  if (res && res.ok) await chrome.storage.local.set({ pendingClips: [] });
}

async function postClipNow(page) {
  const { endpoint, token } = await getConfig();
  const res = await fetch(`${endpoint}/v1/clip`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      ...page,
      content: (page.content || "").slice(0, 40000),
      history: true,
      dwell_sec: 0,
      device: await deviceName(),
    }),
  }).catch(() => null);
  return !!(res && res.ok);
}

const immediate = new Map();

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg) return false;

  if (msg.type === "set-inbox") {
    (async () => {
      const { endpoint, token } = await getConfig();
      const res = await fetch(`${endpoint}/v1/settings`, {
        method: "POST",
        headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
        body: JSON.stringify({ inbox: msg.inbox }),
      });
      const { inbox } = await res.json();
      await chrome.storage.local.set({ inboxFolder: inbox });
      sendResponse({ ok: res.ok, inbox });
    })().catch((e) => sendResponse({ ok: false, error: String(e) }));
    return true;
  }

  if (msg.type === "sync-now") {
    retryAttempt = 0;
    syncNow("manual").then(() => sendResponse({ done: true }));
    return true;
  }

  if (msg.type === "flush-history") {
    (async () => {
      const { endpoint, token } = await getConfig();
      if (token) await flushClips(endpoint, token);
      sendResponse({ done: true });
    })();
    return true;
  }

  if (msg.type === "clear-history") {
    (async () => {
      await chrome.storage.local.set({ pendingClips: [] });
      const { endpoint, token } = await getConfig();
      if (token) {
        const res = await fetch(`${endpoint}/v1/pages?url=all`, {
          method: "DELETE",
          headers: { authorization: `Bearer ${token}` },
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
      }
      sendResponse({ done: true });
    })().catch((e) => sendResponse({ done: false, error: String(e) }));
    return true;
  }

  if (msg.type === "save-tab") {
    (async () => {
      const parentId = await ensureFolder(msg.folder || "Bookmarks bar");
      await chrome.bookmarks.create({
        parentId,
        title: msg.title || msg.url,
        url: msg.url,
      });
      sendResponse({ ok: true });
      syncNow("manual");
    })().catch((e) => sendResponse({ ok: false, error: String(e) }));
    return true;
  }

  if (msg.type === "dwell" && sender.tab) {
    settings().then(async ({ smartHistory, exclude, dwellSeconds }) => {
      let host = "";
      try {
        host = new URL(msg.url).hostname;
      } catch {
        return;
      }
      if (
        !smartHistory ||
        BLOCKED_HOSTS.test(host) ||
        exclude.some((d) => host === d || host.endsWith("." + d))
      )
        return;
      pendingDwell.set(sender.tab.id, msg.seconds || dwellSeconds || 10);
      injectCapture(sender.tab.id);
    });
    return false;
  }

  if (msg.type === "capture-now") {
    const tabId = msg.tabId;
    immediate.set(tabId, sendResponse);
    injectCapture(tabId).then((ok) => {
      if (!ok) {
        immediate.delete(tabId);
        sendResponse({ ok: false, error: "This page can't be captured." });
      }
    });
    setTimeout(() => {
      const r = immediate.get(tabId);
      if (r) {
        immediate.delete(tabId);
        r({ ok: false, error: "Timed out." });
      }
    }, 15000);
    return true;
  }

  if (msg.type === "page-captured") {
    const tabId = sender.tab && sender.tab.id;
    const dwell = tabId != null ? pendingDwell.get(tabId) || 0 : 0;
    if (tabId != null) pendingDwell.delete(tabId);
    const cb = tabId != null ? immediate.get(tabId) : null;
    const enough = msg.page && (msg.page.words || 0) >= MIN_WORDS;
    if (cb) {
      immediate.delete(tabId);
      if (!enough)
        cb({
          ok: false,
          error: msg.error || "Not enough readable text on this page.",
        });
      else
        postClipNow(msg.page).then((ok) => cb({ ok, words: msg.page.words }));
      return false;
    }
    if (enough) queueClip(msg.page, dwell);
    return false;
  }

  if (msg.type === "website-session" && msg.payload) {
    const { googleSession, token, endpoint } = msg.payload;
    const t = String(
      token || (googleSession && googleSession.token) || "",
    ).trim();
    const e = String(endpoint || "")
      .trim()
      .replace(/\/+$/, "");
    const patch = {};
    if (googleSession) {
      const u = googleSession.user || googleSession;
      patch.googleSession = {
        name: u.name || "User",
        email: u.email || "",
        picture: u.picture || "",
        token: t,
        user: {
          name: u.name || "User",
          email: u.email || "",
          picture: u.picture || "",
        },
      };
    }
    if (t) patch.token = t;
    if (e) patch.endpoint = e;
    chrome.storage.local.get(["token", "endpoint"]).then((prev) => {
      if ((t && t !== prev.token) || (e && e !== prev.endpoint)) {
        patch.cursor = 0;
        patch.known = null;
      }
      if (!Object.keys(patch).length) return;
      return chrome.storage.local.set(patch).then(() => {
        if (t) {
          retryAttempt = 0;
          syncNow("auth");
        }
      });
    });
    sendResponse({ done: true });
    return false;
  }

  return false;
});

self.addEventListener("install", () => self.skipWaiting());
