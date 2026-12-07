import { useEffect, useMemo, useState } from "react";
import {
  BookmarkCheck,
  BookmarkPlus,
  ExternalLink,
  FileText,
  FolderInput,
  LayoutDashboard,
  Loader2,
  LogOut,
  MoreHorizontal,
  RefreshCw,
  ScanText,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Logo } from "@/components/Logo";
import { FolderPicker } from "@/components/FolderPicker";
import { Toaster } from "@/components/ui/sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { faviconOf, hostOf } from "@/lib/utils";
import type { Bookmark } from "@/lib/api";

type Status = { phase?: string; count?: number; lastSyncTs?: number; error?: string | null };
type Store = {
  endpoint: string;
  token: string;
  autosync: boolean;
  smartHistory: boolean;
  dwellSeconds: number;
  inboxFolder: string;
  status: Status;
  libCache: Bookmark[];
  googleSession: { name?: string; email?: string; picture?: string } | null;
};

const DEFAULTS: Store = {
  endpoint: "https://markbase-api.spreadsheets600.workers.dev",
  token: "",
  autosync: true,
  smartHistory: true,
  dwellSeconds: 10,
  inboxFolder: "Other bookmarks / Inbox",
  status: {},
  libCache: [],
  googleSession: null,
};

const send = <T,>(msg: object) => chrome.runtime.sendMessage<object, T>(msg);

function useExtensionStore() {
  const [s, setS] = useState<Store>(DEFAULTS);
  useEffect(() => {
    const load = () =>
      chrome.storage.local
        .get(Object.keys(DEFAULTS))
        .then((r) => setS({ ...DEFAULTS, ...(r as Partial<Store>) }));
    load();
    chrome.storage.onChanged.addListener(load);
    return () => chrome.storage.onChanged.removeListener(load);
  }, []);
  const set = (patch: Partial<Store>) => chrome.storage.local.set(patch);
  return [s, set] as const;
}

export function PopupApp() {
  const [s, set] = useExtensionStore();
  const [syncing, setSyncing] = useState(false);
  const api = async (path: string, body?: object) => {
    const res = await fetch(`${s.endpoint}${path}`, {
      method: body ? "POST" : "GET",
      headers: { authorization: `Bearer ${s.token}`, "content-type": "application/json" },
      body: body && JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  };
  const sync = async () => {
    setSyncing(true);
    await send({ type: "sync-now" });
    setSyncing(false);
  };
  const folders = useMemo(
    () => [...new Set(s.libCache.map((b) => b.folder_path).filter(Boolean))].sort(),
    [s.libCache],
  );
  const dashboard = () => chrome.tabs.create({ url: s.endpoint });

  if (!s.token)
    return (
      <div className="grid h-[540px] w-[380px] place-items-center p-6 text-center">
        <div className="grid max-w-72 justify-items-center gap-3">
          <Logo size={32} />
          <p className="text-lg font-medium">Connect this browser</p>
          <p className="mb-2 text-sm text-muted-foreground">
            Sign in on the MarkBase dashboard and this browser starts syncing.
          </p>
          <Button className="w-full" onClick={() => chrome.tabs.create({ url: `${s.endpoint}/?auth=google` })}>
            Sign in with Google
          </Button>
        </div>
      </div>
    );

  return (
    <div className="flex h-[540px] w-[380px] flex-col gap-3 p-3">
      <header className="flex items-center gap-2">
        <Logo size={20} />
        <div className="min-w-0 flex-1 leading-tight">
          <p className="text-sm font-medium">MarkBase</p>
          <p className="truncate text-xs text-muted-foreground">
            {s.status.phase === "error"
              ? s.status.error
              : s.status.lastSyncTs
                ? `${s.status.count ?? 0} synced · ${new Date(s.status.lastSyncTs).toLocaleTimeString()}`
                : "Not synced yet"}
          </p>
        </div>
        <Button variant="ghost" size="icon-sm" aria-label="Sync now" onClick={sync} disabled={syncing}>
          <RefreshCw className={syncing ? "animate-spin" : ""} />
        </Button>
        <Button variant="ghost" size="icon-sm" aria-label="Open dashboard" onClick={dashboard}>
          <LayoutDashboard />
        </Button>
      </header>
      <Tabs defaultValue="save" className="min-h-0 flex-1">
        <TabsList className="w-full">
          <TabsTrigger value="save">Save</TabsTrigger>
          <TabsTrigger value="library">Library</TabsTrigger>
          <TabsTrigger value="settings">Settings</TabsTrigger>
        </TabsList>
        <TabsContent value="save" className="space-y-3 overflow-y-auto">
          <SaveTab inbox={s.inboxFolder} folders={folders} library={s.libCache} api={api} />
        </TabsContent>
        <TabsContent value="library" className="min-h-0 overflow-y-auto">
          <LibraryTab library={s.libCache} folders={folders} inbox={s.inboxFolder} api={api} onChange={sync} />
        </TabsContent>
        <TabsContent value="settings" className="space-y-3 overflow-y-auto">
          <SettingsTab s={s} set={set} />
        </TabsContent>
      </Tabs>
      <Toaster position="bottom-center" />
    </div>
  );
}

type Api = (path: string, body?: object) => Promise<unknown>;

function SaveTab({
  inbox,
  folders,
  library,
  api,
}: {
  inbox: string;
  folders: string[];
  library: Bookmark[];
  api: Api;
}) {
  const [tab, setTab] = useState<chrome.tabs.Tab | null>(null);
  const [folder, setFolder] = useState(inbox);
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState("");
  useEffect(() => {
    chrome.tabs.query({ active: true, currentWindow: true }).then(([t]) => setTab(t ?? null));
  }, []);
  useEffect(() => setFolder(inbox), [inbox]);
  const url = tab?.url ?? "";
  const saved = library.filter((b) => b.url === url);
  const web = /^https?:/.test(url);

  const run = async (key: string, fn: () => Promise<unknown>, ok: string) => {
    setBusy(key);
    try {
      await fn();
      toast.success(ok);
    } catch (e) {
      toast.error(String(e instanceof Error ? e.message : e));
    }
    setBusy("");
  };

  return (
    <>
      <Card className="gap-3 py-3">
        <CardContent className="space-y-3 px-3">
          <div className="flex items-center gap-2.5">
            {web && <img src={faviconOf(url)} alt="" className="size-5 rounded" />}
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{tab?.title || "This tab"}</p>
              <p className="truncate text-xs text-muted-foreground">{web ? hostOf(url) : "This page can't be saved"}</p>
            </div>
          </div>
          {saved.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {saved.map((b) => (
                <Badge key={b.id} variant="secondary">
                  <BookmarkCheck />
                  {b.folder_path.split(" / ").pop()}
                </Badge>
              ))}
            </div>
          )}
          <FolderPicker folders={folders} inbox={inbox} value={folder} onPick={setFolder} className="[&_[cmdk-list]]:max-h-32" />
          <div className="flex gap-2">
            <Button
              className="flex-1"
              disabled={!web || !!busy}
              onClick={() =>
                run(
                  "save",
                  async () => {
                    const r = await send<{ ok: boolean; error?: string }>({
                      type: "save-tab",
                      url,
                      title: tab?.title || url,
                      folder,
                    });
                    if (!r.ok) throw new Error(r.error);
                  },
                  `Saved to ${folder.split(" / ").pop()}`,
                )
              }
            >
              {busy === "save" ? <Loader2 className="animate-spin" /> : <BookmarkPlus />}
              Save
            </Button>
            <Button
              variant="outline"
              disabled={!web || !!busy}
              onClick={() =>
                run(
                  "capture",
                  async () => {
                    const r = await send<{ ok: boolean; error?: string }>({ type: "capture-now", tabId: tab?.id });
                    if (!r.ok) throw new Error(r.error);
                  },
                  "Page text saved",
                )
              }
            >
              {busy === "capture" ? <Loader2 className="animate-spin" /> : <ScanText />}
              Keep text
            </Button>
          </div>
        </CardContent>
      </Card>
      <Card className="gap-2 py-3">
        <CardContent className="space-y-2 px-3">
          <Label htmlFor="quick-note">Quick note</Label>
          <Textarea
            id="quick-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={web ? "A thought about this page…" : "Write something…"}
            className="min-h-16"
          />
          <Button
            variant="outline"
            size="sm"
            className="w-full"
            disabled={!note.trim() || !!busy}
            onClick={() =>
              run(
                "note",
                async () => {
                  await api("/v1/notes", {
                    title: note.trim().split("\n")[0].slice(0, 80),
                    body: web ? `${note.trim()}\n\nSource: ${url}` : note.trim(),
                  });
                  setNote("");
                },
                "Note saved",
              )
            }
          >
            <FileText />
            Save note
          </Button>
        </CardContent>
      </Card>
    </>
  );
}

function LibraryTab({
  library,
  folders,
  inbox,
  api,
  onChange,
}: {
  library: Bookmark[];
  folders: string[];
  inbox: string;
  api: Api;
  onChange: () => void;
}) {
  const [q, setQ] = useState("");
  const needle = q.trim().toLowerCase();
  const shown = library
    .filter((b) => !needle || `${b.title} ${b.url} ${b.folder_path}`.toLowerCase().includes(needle))
    .slice(0, 100);
  const act = async (path: string, body: object, ok: string) => {
    await api(path, body);
    toast.success(ok);
    onChange();
  };
  return (
    <div className="space-y-2">
      <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search ${library.length} bookmarks`} />
      {shown.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">Nothing found.</p>}
      {shown.map((b) => (
        <div key={b.id} className="flex items-center gap-2 rounded-md px-1 py-1.5 hover:bg-accent/50">
          <img src={faviconOf(b.url)} alt="" className="size-4 rounded" />
          <a href={b.url} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1">
            <p className="truncate text-sm">{b.title || hostOf(b.url)}</p>
            <p className="truncate text-xs text-muted-foreground">{b.folder_path}</p>
          </a>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon-sm" aria-label="Bookmark actions">
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => chrome.tabs.create({ url: b.url })}>
                <ExternalLink />
                Open
              </DropdownMenuItem>
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>
                  <FolderInput />
                  Move to
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent className="max-h-64 overflow-y-auto">
                  {[inbox, ...folders.filter((f) => f !== inbox)].map((f) => (
                    <DropdownMenuItem
                      key={f}
                      disabled={f === b.folder_path}
                      onSelect={() => act("/v1/bookmarks/move", { ids: [b.id], folder_path: f }, "Moved")}
                    >
                      {f}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuSubContent>
              </DropdownMenuSub>
              <DropdownMenuItem
                variant="destructive"
                onSelect={() => act("/v1/bookmarks/trash", { ids: [b.id] }, "Moved to trash")}
              >
                <Trash2 />
                Move to trash
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      ))}
    </div>
  );
}

function SettingsTab({ s, set }: { s: Store; set: (p: Partial<Store>) => Promise<void> }) {
  const row = "flex items-center justify-between gap-3";
  return (
    <>
      <Card className="py-3">
        <CardContent className="space-y-3 px-3">
          <div className={row}>
            <Label htmlFor="autosync">Sync bookmark changes instantly</Label>
            <Switch id="autosync" checked={s.autosync} onCheckedChange={(autosync) => set({ autosync })} />
          </div>
          <div className={row}>
            <Label htmlFor="smart">Remember pages I read</Label>
            <Switch id="smart" checked={s.smartHistory} onCheckedChange={(smartHistory) => set({ smartHistory })} />
          </div>
          <div className={row}>
            <Label>Count a page as read after</Label>
            <Tabs value={String(s.dwellSeconds)} onValueChange={(v) => set({ dwellSeconds: Number(v) })}>
              <TabsList>
                {[10, 30, 60].map((n) => (
                  <TabsTrigger key={n} value={String(n)}>
                    {n}s
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="inbox">Inbox folder</Label>
            <Input
              id="inbox"
              key={s.inboxFolder}
              defaultValue={s.inboxFolder}
              onBlur={(e) => {
                const inbox = e.target.value.trim();
                if (inbox && inbox !== s.inboxFolder)
                  send({ type: "set-inbox", inbox }).then(() => toast.success("Inbox folder saved"));
              }}
            />
          </div>
        </CardContent>
      </Card>
      <Card className="py-3">
        <CardContent className={`${row} px-3`}>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{s.googleSession?.name || "Signed in"}</p>
            <p className="truncate text-xs text-muted-foreground">{s.googleSession?.email}</p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => chrome.storage.local.remove(["googleSession", "token", "status", "cursor", "known"])}
          >
            <LogOut />
            Sign out
          </Button>
        </CardContent>
      </Card>
    </>
  );
}
