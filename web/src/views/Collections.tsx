import { FolderOpen, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { useDropTarget } from "@/lib/select";
import { cn } from "@/lib/utils";
import { useStore } from "@/lib/store";
import { folderParent, type Folder } from "@/lib/api";
import type { Route } from "@/lib/route";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useFolderActions } from "@/components/FolderActions";
import { Empty, PageToolbar } from "./Header";

export function FolderGrid({ parent, go }: { parent: string; go: (r: Route) => void }) {
  const { folders } = useStore();
  const children = folders.filter((f) => folderParent(f.name) === parent);
  if (!children.length) return null;
  return (
    <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
      {children.map((f) => (
        <Tile key={f.name} f={f} go={go} />
      ))}
    </div>
  );
}

function Tile({ f, go }: { f: Folder; go: (r: Route) => void }) {
  const { move, folders } = useStore();
  const subfolders = folders.filter((s) => folderParent(s.name) === f.name).length;
  const drop = useDropTarget((ids) => move(ids, f.name));
  const actions = useFolderActions(f.name);
  const open = () => go({ k: "folder", name: f.name });
  const card = (
    <Card
      {...drop.props}
      role="link"
      tabIndex={0}
      onClick={open}
      onKeyDown={(e) => e.key === "Enter" && open()}
      className={cn(
        "relative cursor-pointer gap-3 p-4 transition-colors hover:border-input",
        drop.over && "border-primary bg-primary/10",
      )}
    >
      <FolderOpen className="size-6 text-primary" />
      <div className="min-w-0">
        <p className="truncate text-sm font-medium">{f.short}</p>
        <p className="truncate text-xs text-muted-foreground">
          {f.count} bookmark{f.count === 1 ? "" : "s"}
          {subfolders > 0 && ` · ${subfolders} folder${subfolders === 1 ? "" : "s"}`}
        </p>
      </div>
      {actions.editable && (
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Collection actions"
              className="absolute right-2 top-2"
              onClick={(e) => e.stopPropagation()}
            >
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
            <DropdownMenuItem onSelect={actions.rename}>
              <Pencil />
              Rename
            </DropdownMenuItem>
            <DropdownMenuItem variant="destructive" onSelect={actions.remove}>
              <Trash2 />
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </Card>
  );
  if (!actions.editable) return card;
  return (
    <>
      <ContextMenu modal={false}>
        <ContextMenuTrigger asChild>{card}</ContextMenuTrigger>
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

export function Collections({ go }: { go: (r: Route) => void }) {
  const { folders } = useStore();
  return (
    <>
      <PageToolbar
        subtitle={`${folders.length} collection${folders.length === 1 ? "" : "s"}. Drop bookmarks on one to move them.`}
      />
      {folders.length === 0 ? (
        <Empty
          title="No collections yet"
          body="Folders from your browser bookmarks show up here after the first sync."
        />
      ) : (
        <FolderGrid parent="" go={go} />
      )}
    </>
  );
}
