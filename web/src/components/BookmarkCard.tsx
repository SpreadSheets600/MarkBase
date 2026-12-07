import { useState, type MouseEvent } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  FolderInput,
  MoreHorizontal,
  Pencil,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { folderShort, type Bookmark } from "@/lib/api";
import { faviconOf, hostOf, cn } from "@/lib/utils";
import { useStore } from "@/lib/store";
import { startDrag, useSelection } from "@/lib/select";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { AddDialog } from "./AddDialog";

export function Thumb({ b, className }: { b: Bookmark; className?: string }) {
  const [bad, setBad] = useState(false);
  return (
    <div className={cn("relative overflow-hidden bg-muted", className)}>
      {b.image && !bad ? (
        <img
          src={b.image}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setBad(true)}
          className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
        />
      ) : (
        <div className="grid size-full place-items-center">
          <img src={faviconOf(b.url)} alt="" className="size-8 rounded-md" />
        </div>
      )}
    </div>
  );
}

export function CardMenu({ b }: { b: Bookmark }) {
  const { folders, trash, move } = useStore();
  const [editing, setEditing] = useState(false);
  return (
    <>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon-sm" aria-label="Bookmark actions">
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          <DropdownMenuItem onSelect={() => window.open(b.url, "_blank", "noopener")}>
            <ExternalLink />
            Open in new tab
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setEditing(true)}>
            <Pencil />
            Edit
          </DropdownMenuItem>
          <DropdownMenuItem
            onSelect={() => {
              navigator.clipboard.writeText(b.url);
              toast.success("Link copied");
            }}
          >
            <Copy />
            Copy link
          </DropdownMenuItem>
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>
              <FolderInput />
              Move to collection
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent className="max-h-72 overflow-y-auto">
              {folders.map((f) => (
                <DropdownMenuItem
                  key={f.name}
                  disabled={f.name === b.folder_path}
                  onSelect={() => move([b.id], f.name)}
                >
                  {f.name}
                </DropdownMenuItem>
              ))}
            </DropdownMenuSubContent>
          </DropdownMenuSub>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onSelect={() => trash([b.id])}>
            <Trash2 />
            Move to trash
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <AddDialog open={editing} onOpenChange={setEditing} bookmark={b} />
    </>
  );
}

function SelectBox({
  on,
  onClick,
  className,
}: {
  on: boolean;
  onClick: (e: MouseEvent) => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-label={on ? "Deselect bookmark" : "Select bookmark"}
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "grid size-5 shrink-0 place-items-center rounded-md border transition-colors",
        on
          ? "border-primary bg-primary text-primary-foreground"
          : "border-input bg-background/80 text-transparent backdrop-blur",
        className,
      )}
    >
      <Check className="size-3" strokeWidth={3} />
    </button>
  );
}

function useActivate(b: Bookmark, order: string[]) {
  const sel = useSelection();
  const picked = sel.ids.has(b.id);
  const toggle = (e: MouseEvent) => {
    e.preventDefault();
    sel.toggle(b.id, order, e.shiftKey);
  };
  const activate = (e: MouseEvent) => sel.on && toggle(e);
  const drag = {
    draggable: true,
    onDragStart: (e: React.DragEvent) =>
      startDrag(e, sel.dragIds(b.id), b.title || hostOf(b.url)),
  };
  return { sel, picked, toggle, activate, drag };
}

export function BookmarkCard({ b, order }: { b: Bookmark; order: string[] }) {
  const { sel, picked, toggle, activate, drag } = useActivate(b, order);
  const host = hostOf(b.url);
  return (
    <Card
      data-nav
      tabIndex={0}
      {...drag}
      className={cn(
        "group gap-0 overflow-hidden py-0 transition-colors hover:border-input",
        picked && "border-primary ring-2 ring-primary/30",
      )}
    >
      <div className="relative">
        <SelectBox
          on={picked}
          onClick={toggle}
          className={cn(
            "absolute left-2 top-2 z-10",
            !sel.on && !picked && "opacity-0 group-hover:opacity-100 focus-visible:opacity-100",
          )}
        />
        <a href={b.url} target="_blank" rel="noopener noreferrer" draggable={false} onClick={activate}>
          <Thumb b={b} className="aspect-[16/10]" />
        </a>
      </div>
      <div className="flex items-start gap-2 p-3">
        <a
          href={b.url}
          target="_blank"
          rel="noopener noreferrer"
          draggable={false}
          onClick={activate}
          className="min-w-0 flex-1"
          title={b.title}
        >
          <p className="truncate text-sm font-medium">{b.title || host}</p>
          <p className="truncate text-xs text-muted-foreground">
            {host}
            {b.folder_path && ` · ${folderShort(b.folder_path)}`}
          </p>
        </a>
        <CardMenu b={b} />
      </div>
    </Card>
  );
}

export function BookmarkRow({ b, order }: { b: Bookmark; order: string[] }) {
  const { sel, picked, toggle, activate, drag } = useActivate(b, order);
  const host = hostOf(b.url);
  return (
    <div
      data-nav
      tabIndex={0}
      {...drag}
      className={cn(
        "group flex items-center gap-3 px-3 py-[var(--row-py)] transition-colors hover:bg-accent/50",
        picked && "bg-primary/10",
      )}
    >
      {sel.on && <SelectBox on={picked} onClick={toggle} />}
      <img src={faviconOf(b.url)} alt="" className="size-5 rounded" draggable={false} />
      <a
        href={b.url}
        target="_blank"
        rel="noopener noreferrer"
        draggable={false}
        onClick={activate}
        className="min-w-0 flex-1"
      >
        <p className="truncate text-sm">{b.title || host}</p>
        {b.description && (
          <p className="truncate text-xs text-muted-foreground">{b.description}</p>
        )}
      </a>
      <span className="hidden truncate text-xs text-muted-foreground sm:block sm:max-w-[180px]">
        {host}
      </span>
      {b.folder_path && (
        <Badge variant="outline" className="hidden md:inline-flex">
          {folderShort(b.folder_path)}
        </Badge>
      )}
      <CardMenu b={b} />
    </div>
  );
}
