import { getToken } from "./auth";

export type Bookmark = {
  id: string;
  url: string;
  title: string;
  folder_path: string;
  date_added: number;
  updated_at: number;
  description: string;
  image: string;
  tags: string;
  read_at?: number;
  minutes?: number;
  deleted?: number;
  snippet?: string;
};
export type Note = {
  id: string;
  title: string;
  body: string;
  folder_path: string;
  created_at: number;
  updated_at: number;
  snippet?: string;
};
export type Page = {
  url: string;
  title: string;
  description: string;
  image: string;
  dwell_sec: number;
  visited_at: number;
  devices?: string[];
  snippet?: string;
};
export type HistorySettings = {
  days: number;
  paused: boolean;
  exclude: string[];
};
export type PageInfo = {
  bookmarked: boolean;
  folders: string[];
  history: { dwell_sec: number; visited_at: number; devices: string[] } | null;
  title: string;
  content: string;
  words: number;
  retention_days: number;
};
export type Folder = { name: string; short: string; count: number };

export class AuthError extends Error {}

async function call<T>(
  path: string,
  init?: RequestInit & { json?: unknown },
): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: {
      authorization: `Bearer ${getToken()}`,
      ...(init?.json ? { "content-type": "application/json" } : {}),
    },
    body: init?.json ? JSON.stringify(init.json) : init?.body,
  });
  if (res.status === 401) throw new AuthError("Token rejected");
  if (!res.ok) throw new Error(`API responded ${res.status}`);
  return res.json();
}

export const api = {
  bookmarks: async (t?: string) => {
    const res = await fetch("/v1/bookmarks", {
      headers: { authorization: `Bearer ${t ?? getToken()}` },
    });
    if (res.status === 401) throw new AuthError("Token rejected");
    if (!res.ok) throw new Error(`API responded ${res.status}`);
    return ((await res.json()).bookmarks ?? []) as Bookmark[];
  },
  trash: () =>
    call<{ bookmarks: Bookmark[] }>("/v1/bookmarks?trash=1").then(
      (r) => r.bookmarks,
    ),
  add: (url: string, title: string, folder_path: string) =>
    call("/v1/bookmarks", {
      method: "POST",
      json: { url, title, folder_path },
    }),
  update: (
    id: string,
    patch: { title: string; url: string; folder_path: string },
  ) => call("/v1/bookmarks/update", { method: "POST", json: { id, ...patch } }),
  toTrash: (ids: string[]) =>
    call("/v1/bookmarks/trash", { method: "POST", json: { ids } }),
  restore: (ids: string[]) =>
    call("/v1/bookmarks/restore", { method: "POST", json: { ids } }),
  purge: (ids: string[]) =>
    call("/v1/bookmarks/purge", { method: "POST", json: { ids } }),
  move: (ids: string[], folder_path: string) =>
    call("/v1/bookmarks/move", { method: "POST", json: { ids, folder_path } }),
  renameFolder: (from: string, to: string) =>
    call("/v1/folders/rename", { method: "POST", json: { from, to } }),
  deleteFolder: (path: string) =>
    call("/v1/folders/delete", { method: "POST", json: { path } }),
  settings: () => call<{ inbox: string }>("/v1/settings"),
  saveSettings: (s: { inbox: string }) =>
    call<{ inbox: string }>("/v1/settings", { method: "POST", json: s }),
  notes: () => call<{ notes: Note[] }>("/v1/notes").then((r) => r.notes),
  saveNote: (n: Partial<Note>) =>
    call<{ id: string }>("/v1/notes", { method: "POST", json: n }),
  deleteNote: (id: string) =>
    call("/v1/notes?id=" + encodeURIComponent(id), { method: "DELETE" }),
  pages: (before?: number, device?: string) =>
    call<{ pages: Page[]; next: number | null; devices: string[] }>(
      "/v1/pages?" +
        new URLSearchParams({
          ...(before ? { before: String(before) } : {}),
          ...(device ? { device } : {}),
        }),
    ),
  historySettings: () => call<HistorySettings>("/v1/history/settings"),
  saveHistorySettings: (s: Partial<HistorySettings>) =>
    call<HistorySettings>("/v1/history/settings", { method: "POST", json: s }),
  pageInfo: (url: string) =>
    call<PageInfo>("/v1/page?url=" + encodeURIComponent(url)),
  forgetPage: (url: string) =>
    call("/v1/pages?url=" + encodeURIComponent(url), { method: "DELETE" }),
  search: (q: string) =>
    call<{ bookmarks: Bookmark[]; notes: Note[]; pages: Page[] }>(
      "/v1/search?q=" + encodeURIComponent(q),
    ),
  upload: async (file: File) => {
    const res = await fetch("/v1/files", {
      method: "POST",
      headers: {
        authorization: `Bearer ${getToken()}`,
        "content-type": file.type,
      },
      body: file,
    });
    if (!res.ok) throw new Error(`Upload failed (${res.status})`);
    return (await res.json()) as { id: string; url: string };
  },
  enrich: () =>
    call<{ done: number; remaining: number }>("/v1/enrich", {
      method: "POST",
      json: { limit: 8 },
    }),
  importMany: (
    items: {
      url: string;
      title: string;
      folder_path: string;
      date_added: number;
    }[],
  ) =>
    call("/v1/changes", {
      method: "POST",
      json: { cursor: 0, upserts: items },
    }),
};

export const folderShort = (n: string) => n.split(" / ").pop() || "Root";

export const folderParent = (n: string) => n.split(" / ").slice(0, -1).join(" / ");

export const isBrowserRoot = (n: string) =>
  ["Bookmarks bar", "Other bookmarks", "Bookmarks menu", "Mobile bookmarks"].includes(n);

const byTree = (a: Folder, b: Folder) => {
  const x = a.name.split(" / ");
  const y = b.name.split(" / ");
  for (let i = 0; i < Math.min(x.length, y.length); i++) {
    const order = x[i].localeCompare(y[i]);
    if (order) return order;
  }
  return x.length - y.length;
};

/** Every folder and ancestor in tree order; counts include subfolders. */
export function foldersOf(list: Bookmark[]): Folder[] {
  const m = new Map<string, Folder>();
  for (const b of list) {
    for (let k = b.folder_path || ""; k; k = folderParent(k)) {
      const f = m.get(k) ?? { name: k, short: folderShort(k), count: 0 };
      f.count++;
      m.set(k, f);
    }
  }
  return [...m.values()].sort(byTree);
}

type Tree = { links: Bookmark[]; dirs: Map<string, Tree> };

export function exportHtml(list: Bookmark[]) {
  const esc = (s: string) =>
    s.replace(
      /[&<>"]/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!,
    );
  const root: Tree = { links: [], dirs: new Map() };
  for (const b of list) {
    let node = root;
    for (const part of b.folder_path.split(" / ").filter(Boolean)) {
      if (!node.dirs.has(part)) node.dirs.set(part, { links: [], dirs: new Map() });
      node = node.dirs.get(part)!;
    }
    node.links.push(b);
  }
  const render = (t: Tree, pad: string): string =>
    [
      ...[...t.dirs].map(
        ([name, sub]) =>
          `${pad}<DT><H3>${esc(name)}</H3>\n${pad}<DL><p>\n${render(sub, pad + "  ")}${pad}</DL><p>\n`,
      ),
      ...t.links.map(
        (b) =>
          `${pad}<DT><A HREF="${esc(b.url)}" ADD_DATE="${Math.floor((b.date_added || 0) / 1000)}">${esc(b.title || b.url)}</A>\n`,
      ),
    ].join("");
  const blob = new Blob(
    [`<!DOCTYPE NETSCAPE-Bookmark-file-1>\n<DL><p>\n${render(root, "  ")}</DL><p>\n`],
    { type: "text/html" },
  );
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "markbase-bookmarks.html";
  a.click();
}

export function parseBookmarksHtml(html: string) {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const out: {
    url: string;
    title: string;
    folder_path: string;
    date_added: number;
  }[] = [];
  const walk = (dl: Element, path: string[]) => {
    let label = "";
    for (const el of Array.from(dl.children)) {
      if (el.tagName === "DT") {
        const h3 = el.querySelector(":scope > h3");
        const a = el.querySelector(":scope > a");
        if (h3) {
          label = h3.textContent?.trim() || "";
          const sub = el.querySelector(":scope > dl");
          if (sub) walk(sub, [...path, label]);
        } else if (a?.getAttribute("href")?.startsWith("http"))
          out.push({
            url: a.getAttribute("href")!,
            title: a.textContent?.trim() || "",
            folder_path: path.join(" / "),
            date_added: Number(a.getAttribute("add_date") || 0) * 1000,
          });
      }
    }
  };
  const root = doc.querySelector("dl");
  if (root) walk(root, []);
  return out;
}
