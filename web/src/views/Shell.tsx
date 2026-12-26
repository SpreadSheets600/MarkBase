import { useEffect, useState, type ComponentProps, type ReactNode } from "react";
import {
  Bookmark,
  FileText,
  Folder,
  FolderOpen,
  History,
  Inbox,
  LogOut,
  Pencil,
  Plus,
  Search,
  Settings,
  Trash2,
} from "lucide-react";
import { DashboardShell } from "@/components/block/dashboard-shell";
import { useCapture } from "@/lib/capture";
import { parse, useRoute, href, type Route } from "@/lib/route";
import { useStore } from "@/lib/store";
import { folderParent, folderShort } from "@/lib/api";
import { cn } from "@/lib/utils";
import { setPrefs, usePrefs } from "@/lib/prefs";
import { SelectionProvider, useDropTarget } from "@/lib/select";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { Logo } from "@/components/Logo";
import { Palette } from "@/components/Palette";
import { SelectionBar } from "@/components/SelectionBar";
import { AddDialog } from "@/components/AddDialog";
import { useFolderActions } from "@/components/FolderActions";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { Bookmarks } from "./Bookmarks";
import { Collections } from "./Collections";
import { Notes } from "./Notes";
import { Trash } from "./Trash";
import { History as HistoryView } from "./History";
import { Settings as SettingsView } from "./Settings";

const idOf = (r: Route) => (r.k === "folder" ? `folder:${r.name}` : r.k);

function DropLink({ href: to, className, ...p }: ComponentProps<"a">) {
  const { move, trash } = useStore();
  const target = parse(to ?? "");
  const folder = target.k === "folder" ? target.name : "";
  const actions = useFolderActions(folder);
  const drop = useDropTarget((ids) =>
    folder ? move(ids, folder) : trash(ids),
  );
  const droppable = folder || target.k === "trash";
  const link = (
    <a
      href={to}
      {...p}
      {...(droppable ? drop.props : {})}
      className={cn(className, drop.over && "bg-primary/15 ring-1 ring-primary")}
    />
  );
  if (!folder || !actions.editable) return link;
  return (
    <>
      <ContextMenu modal={false}>
        <ContextMenuTrigger asChild>{link}</ContextMenuTrigger>
        <ContextMenuContent>
          <ContextMenuItem onSelect={actions.rename}>
            <Pencil />
            Rename
          </ContextMenuItem>
          <ContextMenuItem variant="destructive" onSelect={actions.remove}>
            <Trash2 />
            Delete
          </ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>
      {actions.dialogs}
    </>
  );
}

export function Shell() {
  return (
    <SelectionProvider>
      <ShellInner />
    </SelectionProvider>
  );
}

function ShellInner() {
  const prefs = usePrefs();
  const { session, bookmarks, folders, inbox, logout } = useStore();
  const [route, go] = useRoute();
  const [palette, setPalette] = useState(false);
  const [adding, setAdding] = useState(false);
  useCapture();

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPalette((p) => !p);
        return;
      }
      const el = e.target as HTMLElement;
      const typing =
        el.isContentEditable ||
        ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName);
      if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "/") {
        e.preventDefault();
        setPalette(true);
      } else if (e.key === "n") {
        e.preventDefault();
        setAdding(true);
      } else if (e.key === "j" || e.key === "k") {
        const items = [...document.querySelectorAll<HTMLElement>("[data-nav]")];
        const at = items.indexOf(el.closest<HTMLElement>("[data-nav]")!);
        const next =
          items[at + (e.key === "j" ? 1 : -1)] ?? items[Math.max(at, 0)];
        next?.focus();
        next?.scrollIntoView({ block: "nearest" });
      } else if (e.key === "Enter" && el.hasAttribute("data-nav")) {
        el.querySelector<HTMLAnchorElement>("a[href]")?.click();
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  const nav = (
    r: Route,
    label: string,
    icon: typeof Bookmark,
    count?: number,
  ) => ({ id: idOf(r), label, icon, count, href: href(r) });
  const parents = new Set(folders.map((f) => folderParent(f.name)));
  const toggle = (name: string) =>
    setPrefs({
      folded: prefs.folded.includes(name)
        ? prefs.folded.filter((n) => n !== name)
        : [...prefs.folded, name],
    });
  const tree = folders
    .filter((f) => !prefs.folded.some((n) => f.name.startsWith(n + " / ")))
    .map((f) => ({
      ...nav({ k: "folder" as const, name: f.name }, f.short, FolderOpen, f.count),
      depth: f.name.split(" / ").length - 1,
      ...(parents.has(f.name) && {
        icon: undefined,
        color: "transparent",
        toggle: { open: !prefs.folded.includes(f.name), onToggle: () => toggle(f.name) },
      }),
    }));
  const add = () => setAdding(true);

  let title = "All bookmarks";
  let page: ReactNode = <Bookmarks go={go} onAdd={add} />;
  switch (route.k) {
    case "collections":
      [title, page] = ["Collections", <Collections go={go} />];
      break;
    case "folder":
      title = route.name === inbox ? "Inbox" : folderShort(route.name);
      page = <Bookmarks key={route.name} folder={route.name} go={go} onAdd={add} />;
      break;
    case "notes":
      [title, page] = ["Notes", <Notes />];
      break;
    case "history":
      [title, page] = ["History", <HistoryView />];
      break;
    case "trash":
      [title, page] = ["Trash", <Trash />];
      break;
    case "settings":
      [title, page] = ["Settings", <SettingsView />];
      break;
  }

  return (
    <>
      <DashboardShell
        className="h-dvh"
        sidebarWidth={prefs.sidebarWidth}
        onSidebarWidthChange={(sidebarWidth) => setPrefs({ sidebarWidth })}
        sidebarCollapsed={!prefs.sidebar}
        onSidebarCollapsedChange={(collapsed) => setPrefs({ sidebar: !collapsed })}
        brand={{
          name: "MarkBase",
          description: session?.email || "Your library",
          logo: <Logo size={20} />,
        }}
        navigation={[
          {
            id: "main",
            items: [
              nav({ k: "all" }, "All bookmarks", Bookmark, bookmarks?.length),
              nav(
                { k: "folder", name: inbox },
                "Inbox",
                Inbox,
                bookmarks?.filter((b) => b.folder_path === inbox).length,
              ),
              nav({ k: "collections" }, "Collections", Folder, folders.length),
              nav({ k: "notes" }, "Notes", FileText),
              nav({ k: "history" }, "History", History),
              nav({ k: "trash" }, "Trash", Trash2),
            ],
          },
          {
            id: "folders",
            title: "Folders",
            items: tree,
          },
        ]}
        secondaryNavigation={[nav({ k: "settings" }, "Settings", Settings)]}
        sidebarFooter={
          <div className="flex items-center gap-2.5 px-2 py-1.5">
            {session?.picture ? (
              <img
                src={session.picture}
                alt=""
                referrerPolicy="no-referrer"
                className="size-7 rounded-full"
              />
            ) : (
              <span className="grid size-7 place-items-center rounded-full bg-muted text-xs">
                {(session?.name || "M")[0]}
              </span>
            )}
            <span className="min-w-0 flex-1 truncate text-sm">
              {session?.name || "Signed in"}
            </span>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Log out"
              onClick={logout}
            >
              <LogOut />
            </Button>
          </div>
        }
        activeItemId={idOf(route)}
        title={title}
        headerActions={
          <>
            <Button
              variant="outline"
              size="sm"
              className="w-36 justify-start text-muted-foreground sm:w-64"
              onClick={() => setPalette(true)}
            >
              <Search />
              Search
              <Kbd className="ml-auto hidden sm:inline-flex">Ctrl K</Kbd>
            </Button>
            <Button size="sm" onClick={add} aria-label="New bookmark">
              <Plus />
              <span className="hidden sm:inline">New bookmark</span>
            </Button>
          </>
        }
        linkComponent={DropLink}
      >
        <div className="mx-auto max-w-[1400px] px-4 pb-24 pt-2 md:px-6">
          {page}
        </div>
      </DashboardShell>
      <SelectionBar />
      <Palette open={palette} onOpenChange={setPalette} go={go} onAdd={add} />
      <AddDialog
        open={adding}
        onOpenChange={setAdding}
        folder={route.k === "folder" ? route.name : inbox}
      />
    </>
  );
}
