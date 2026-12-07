import { useEffect, useMemo } from "react";
import { CheckSquare, Pencil, Trash2 } from "lucide-react";
import { useStore } from "@/lib/store";
import { GRID, usePrefs } from "@/lib/prefs";
import { useSelection } from "@/lib/select";
import { BookmarkCard, BookmarkRow } from "@/components/BookmarkCard";
import { useFolderActions } from "@/components/FolderActions";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Empty, LayoutToggle, PageToolbar, SkeletonGrid } from "./Header";

function FolderActions({ folder }: { folder: string }) {
  const actions = useFolderActions(folder);
  if (!actions.editable) return null;
  return (
    <>
      <Button variant="outline" size="sm" onClick={actions.rename}>
        <Pencil />
        Rename
      </Button>
      <Button variant="outline" size="sm" onClick={actions.remove}>
        <Trash2 />
        Delete
      </Button>
      {actions.dialogs}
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
