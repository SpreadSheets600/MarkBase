import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { api, type Note } from "@/lib/api";
import { useStore } from "@/lib/store";
import { mdToHtml } from "@/lib/markdown";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Empty, PageToolbar } from "./Header";

const day = (t: number) =>
  new Date(t).toLocaleDateString(undefined, { month: "short", day: "numeric" });

export function Notes() {
  const { notes, loadNotes } = useStore();
  const [sel, setSel] = useState<string | null>(null);
  const [draft, setDraft] = useState<Note | null>(null);
  const timer = useRef(0);

  useEffect(() => {
    loadNotes().then(() => {
      const id = sessionStorage.getItem("mb_note");
      if (!id) return;
      sessionStorage.removeItem("mb_note");
      setSel(id);
    });
  }, [loadNotes]);
  useEffect(() => {
    setDraft(notes.find((n) => n.id === sel) ?? null);
  }, [sel, notes]);

  const create = async () => {
    const { id } = await api.saveNote({ title: "", body: "" });
    await loadNotes();
    setSel(id);
  };
  const edit = (patch: Partial<Note>) => {
    if (!draft) return;
    const next = { ...draft, ...patch };
    setDraft(next);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(async () => {
      await api.saveNote(next);
      loadNotes();
    }, 700);
  };

  return (
    <>
      <PageToolbar subtitle="Notes sync everywhere and show up in search. [[Title]] links to another note.">
        <Button variant="outline" size="sm" onClick={create}>
          <Plus />
          New note
        </Button>
      </PageToolbar>
      {notes.length === 0 && !draft ? (
        <Empty title="No notes yet" body="Jot something down, or share text from your phone.">
          <Button onClick={create}>
            <Plus />
            Write a note
          </Button>
        </Empty>
      ) : (
        <div className="grid gap-4 md:grid-cols-[280px_1fr]">
          <div className={cn("space-y-2", draft && "hidden md:block")}>
            {notes.map((n) => (
              <button key={n.id} onClick={() => setSel(n.id)} className="block w-full text-left">
                <Card
                  className={cn(
                    "gap-1 p-3 transition-colors hover:border-input",
                    sel === n.id && "border-primary/50 bg-accent",
                  )}
                >
                  <p className="truncate text-sm font-medium">{n.title || "Untitled"}</p>
                  <p className="line-clamp-2 text-xs text-muted-foreground">{n.body || "Empty note"}</p>
                  <p className="text-[11px] text-muted-foreground">{day(n.updated_at)}</p>
                </Card>
              </button>
            ))}
          </div>
          {draft ? (
            <Card className="gap-3 p-4">
              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="md:hidden"
                  aria-label="Back"
                  onClick={() => setSel(null)}
                >
                  <ArrowLeft />
                </Button>
                <Input
                  value={draft.title}
                  onChange={(e) => edit({ title: e.target.value })}
                  placeholder="Title"
                  className="border-none bg-transparent text-lg font-medium shadow-none focus-visible:ring-0 dark:bg-transparent"
                />
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Delete note"
                  onClick={async () => {
                    await api.deleteNote(draft.id);
                    setSel(null);
                    loadNotes();
                  }}
                >
                  <Trash2 />
                </Button>
              </div>
              <Textarea
                value={draft.body}
                onChange={(e) => edit({ body: e.target.value })}
                placeholder="Start writing…"
                className="min-h-[50vh] resize-none border-none bg-transparent font-mono shadow-none focus-visible:ring-0 dark:bg-transparent"
              />
              {/!\[|\[\[/.test(draft.body) && (
                <div
                  className="reader border-t pt-3 text-sm leading-relaxed"
                  onClick={(e) => {
                    const title = (e.target as HTMLElement).dataset.note;
                    if (!title) return;
                    e.preventDefault();
                    const hit = notes.find((n) => n.title.toLowerCase() === title.toLowerCase());
                    if (hit) setSel(hit.id);
                    else toast(`No note called "${title}"`);
                  }}
                  dangerouslySetInnerHTML={{ __html: mdToHtml(draft.body) }}
                />
              )}
            </Card>
          ) : (
            <Card className="hidden place-items-center border-dashed text-sm text-muted-foreground shadow-none md:grid">
              Select a note
            </Card>
          )}
        </div>
      )}
    </>
  );
}
