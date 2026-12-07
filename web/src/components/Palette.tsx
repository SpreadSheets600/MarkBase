import { useEffect, useState } from "react";
import {
  FileText,
  FolderOpen,
  Globe,
  History,
  Plus,
  Settings,
  Sun,
  Trash2,
} from "lucide-react";
import { api, type Bookmark, type Note, type Page } from "@/lib/api";
import { hostOf, faviconOf } from "@/lib/utils";
import { useStore } from "@/lib/store";
import type { Route } from "@/lib/route";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from "@/components/ui/command";

type Remote = { bookmarks: Bookmark[]; notes: Note[]; pages: Page[] };
const NONE: Remote = { bookmarks: [], notes: [], pages: [] };

function Two({ title, sub }: { title: string; sub?: string }) {
  return (
    <span className="min-w-0">
      <span className="block truncate">{title}</span>
      {sub && <span className="block truncate text-xs text-muted-foreground">{sub}</span>}
    </span>
  );
}

export function Palette({
  open,
  onOpenChange,
  go,
  onAdd,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  go: (r: Route) => void;
  onAdd: () => void;
}) {
  const { bookmarks, folders } = useStore();
  const [q, setQ] = useState("");
  const [remote, setRemote] = useState<Remote>(NONE);
  const needle = q.trim().toLowerCase();

  useEffect(() => {
    if (needle.length < 2) return setRemote(NONE);
    const t = setTimeout(() => api.search(q.trim()).then(setRemote), 220);
    return () => clearTimeout(t);
  }, [q]);

  const done = (fn: () => void) => {
    onOpenChange(false);
    setQ("");
    fn();
  };
  const openUrl = (url: string) => done(() => window.open(url, "_blank", "noopener"));
  const local = (bookmarks ?? [])
    .filter((b) => !needle || `${b.title} ${b.url} ${b.folder_path}`.toLowerCase().includes(needle))
    .slice(0, needle ? 8 : 5);
  const localIds = new Set(local.map((b) => b.id));
  const inContent = remote.bookmarks.filter((b) => !localIds.has(b.id)).slice(0, 8);
  const matchingFolders = needle ? folders.filter((f) => f.name.toLowerCase().includes(needle)) : [];

  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      shouldFilter={false}
      title="Search"
      description="Search bookmarks, notes and history"
      className="sm:max-w-2xl"
    >
      <CommandInput
        value={q}
        onValueChange={setQ}
        placeholder="Search everything. Try in:history device:phone after:2026-01-01"
      />
      <CommandList className="max-h-[420px]">
        <CommandEmpty>Nothing found.</CommandEmpty>
        {!needle && (
          <CommandGroup heading="Go to">
            <CommandItem onSelect={() => done(onAdd)}>
              <Plus />
              New bookmark
              <CommandShortcut>N</CommandShortcut>
            </CommandItem>
            {(
              [
                ["today", "Today", Sun],
                ["collections", "Collections", FolderOpen],
                ["notes", "Notes", FileText],
                ["history", "History", History],
                ["trash", "Trash", Trash2],
                ["settings", "Settings", Settings],
              ] as const
            ).map(([k, label, I]) => (
              <CommandItem key={k} onSelect={() => done(() => go({ k }))}>
                <I />
                {label}
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {matchingFolders.length > 0 && (
          <CommandGroup heading="Collections">
            {matchingFolders.map((f) => (
              <CommandItem
                key={f.name}
                value={"f" + f.name}
                onSelect={() => done(() => go({ k: "folder", name: f.name }))}
              >
                <FolderOpen />
                <Two title={f.short} sub={f.name} />
                <CommandShortcut>{f.count}</CommandShortcut>
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {local.length > 0 && (
          <CommandGroup heading={needle ? "Bookmarks" : "Recent"}>
            {local.map((b) => (
              <CommandItem key={b.id} value={b.id} onSelect={() => openUrl(b.url)}>
                <img src={faviconOf(b.url)} alt="" className="size-4 shrink-0 rounded-sm" />
                <Two title={b.title || b.url} sub={hostOf(b.url)} />
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {inContent.length > 0 && (
          <CommandGroup heading="Found in page content">
            {inContent.map((b) => (
              <CommandItem key={b.id} value={"c" + b.id} onSelect={() => openUrl(b.url)}>
                <img src={faviconOf(b.url)} alt="" className="size-4 shrink-0 rounded-sm" />
                <Two title={b.title || b.url} sub={b.snippet} />
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {remote.notes.length > 0 && (
          <CommandGroup heading="Notes">
            {remote.notes.map((n) => (
              <CommandItem
                key={n.id}
                value={"n" + n.id}
                onSelect={() =>
                  done(() => {
                    sessionStorage.setItem("mb_note", n.id);
                    go({ k: "notes" });
                  })
                }
              >
                <FileText />
                <Two title={n.title || "Untitled"} sub={n.snippet} />
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {remote.pages.length > 0 && (
          <CommandGroup heading="Visited pages">
            {remote.pages.map((p) => (
              <CommandItem key={p.url} value={"p" + p.url} onSelect={() => openUrl(p.url)}>
                <Globe />
                <Two title={p.title || p.url} sub={p.snippet || hostOf(p.url)} />
              </CommandItem>
            ))}
          </CommandGroup>
        )}
      </CommandList>
    </CommandDialog>
  );
}
