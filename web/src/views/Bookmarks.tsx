import { useEffect, useMemo, useState } from "react";
import { CheckSquare, Pencil, Trash2 } from "lucide-react";
import { useStore } from "@/lib/store";
import { GRID, usePrefs } from "@/lib/prefs";
import { href } from "@/lib/route";
import { folderShort } from "@/lib/api";
import { useSelection } from "@/lib/select";
import { BookmarkCard, BookmarkRow } from "@/components/BookmarkCard";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Empty, LayoutToggle, PageToolbar, SkeletonGrid } from "./Header";

function FolderActions({ folder }: { folder: string }) {
  const { renameFolder, deleteFolder, inbox } = useStore();
  const [renaming, setRenaming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [name, setName] = useState(folder);
  if (folder === inbox) return null;
  return (
    <>
      <Button
        variant="outline"
        size="sm"
        onClick={() => {
          setName(folder);
          setRenaming(true);
        }}
      >
        <Pencil />
        Rename
      </Button>
      <Button variant="outline" size="sm" onClick={() => setDeleting(true)}>
        <Trash2 />
        Delete
      </Button>
      <Dialog open={renaming} onOpenChange={setRenaming}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rename collection</DialogTitle>
          </DialogHeader>
          <form
            className="grid gap-4"
            onSubmit={async (e) => {
              e.preventDefault();
              const next = name.trim();
              setRenaming(false);
              if (!next || next === folder) return;
              await renameFolder(folder, next);
              location.hash = href({ k: "folder", name: next });
            }}
          >
            <Input autoFocus value={name} onChange={(e) => setName(e.target.value)} />
            <DialogFooter>
              <Button type="submit">Rename</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <AlertDialog open={deleting} onOpenChange={setDeleting}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “{folderShort(folder)}”?</AlertDialogTitle>
            <AlertDialogDescription>
              Everything in it, including subfolders, moves to Trash and is
              removed from your browsers. You can restore it from Trash.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={async () => {
                await deleteFolder(folder);
                location.hash = href({ k: "collections" });
              }}
            >
              Move to trash
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

export function Bookmarks({
  folder,
  onAdd,
}: {
  folder?: string;
  onAdd: () => void;
}) {
  const { bookmarks, error } = useStore();
  const prefs = usePrefs();
  const sel = useSelection();
  const list = useMemo(
    () =>
      (bookmarks ?? [])
        .filter((b) => !folder || b.folder_path === folder)
        .sort((a, b) => (b.date_added || 0) - (a.date_added || 0)),
    [bookmarks, folder],
  );
  const order = useMemo(() => list.map((b) => b.id), [list]);

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const typing =
        e.target instanceof HTMLElement &&
        /^(INPUT|TEXTAREA)$/.test(e.target.tagName);
      if (typing) return;
      if (e.key === "Escape" && sel.on) sel.clear();
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "a" && sel.on) {
        e.preventDefault();
        sel.selectAll(order);
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [sel, order]);

  useEffect(() => () => sel.clear(), [folder]);

  return (
    <>
      <PageToolbar
        subtitle={
          bookmarks
            ? `${list.length} bookmark${list.length === 1 ? "" : "s"}`
            : "Loading…"
        }
      >
        {folder && <FolderActions folder={folder} />}
        <Button
          variant={sel.on ? "secondary" : "outline"}
          size="sm"
          onClick={() => (sel.on ? sel.clear() : sel.setOn(true))}
        >
          <CheckSquare />
          {sel.on ? "Done" : "Select"}
        </Button>
        <LayoutToggle />
      </PageToolbar>
      {error && (
        <p
          role="alert"
          className="mb-5 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {error}
        </p>
      )}
      {bookmarks === null ? (
        <SkeletonGrid />
      ) : list.length === 0 ? (
        <Empty
          title="Nothing here yet"
          body="Bookmarks you save in any browser or share from your phone appear here."
        >
          <Button onClick={onAdd}>New bookmark</Button>
        </Empty>
      ) : prefs.layout === "grid" ? (
        <div className={`grid gap-[var(--gap-cards)] ${GRID[prefs.cols]}`}>
          {list.map((b) => (
            <BookmarkCard key={b.id} b={b} order={order} />
          ))}
        </div>
      ) : (
        <Card className="gap-0 divide-y overflow-hidden py-0">
          {list.map((b) => (
            <BookmarkRow key={b.id} b={b} order={order} />
          ))}
        </Card>
      )}
    </>
  );
}
