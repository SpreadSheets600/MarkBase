import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { useStore } from "@/lib/store";
import type { Bookmark } from "@/lib/api";
import { FolderPicker } from "./FolderPicker";

const withScheme = (u: string) =>
  /^[a-z][a-z\d+.-]*:\/\//i.test(u) ? u : `https://${u}`;

export function AddDialog({
  open,
  onOpenChange,
  folder = "",
  bookmark,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  folder?: string;
  bookmark?: Bookmark;
}) {
  const { add, edit, inbox, folders } = useStore();
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [col, setCol] = useState(folder || inbox);
  const [busy, setBusy] = useState(false);
  const href = withScheme(url.trim());
  const valid = /^https?:\/\/[^\s/]+\.\S+/.test(href);

  useEffect(() => {
    if (!open) return;
    setCol(bookmark?.folder_path || folder || inbox);
    setUrl(bookmark?.url ?? "");
    setTitle(bookmark && bookmark.title !== bookmark.url ? bookmark.title : "");
    if (bookmark) return;
    navigator.clipboard
      ?.readText()
      .then((t) => /^https?:\/\/\S+$/.test(t.trim()) && setUrl(t.trim()))
      .catch(() => {});
  }, [open, folder, bookmark, inbox]);

  const submit = async () => {
    setBusy(true);
    const ok = bookmark
      ? await edit(bookmark.id, { title: title.trim(), url: href, folder_path: col })
      : await add(href, title.trim(), col);
    setBusy(false);
    if (ok) onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{bookmark ? "Edit bookmark" : "New bookmark"}</DialogTitle>
          <DialogDescription>
            {bookmark
              ? "Changes sync to all your devices."
              : "Saved to your library and synced everywhere."}
          </DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (valid) submit();
          }}
        >
          <div className="grid gap-2">
            <Label htmlFor="bm-url">Link</Label>
            <Input
              id="bm-url"
              autoFocus
              placeholder="example.com/article"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="bm-title">Title</Label>
            <Input
              id="bm-title"
              placeholder="Optional, filled in from the page"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <div className="grid gap-2">
            <Label>Collection</Label>
            <FolderPicker folders={folders.map((f) => f.name)} inbox={inbox} value={col} onPick={setCol} />
          </div>
          <DialogFooter>
            <Button type="submit" disabled={!valid || busy}>
              {busy && <Loader2 className="animate-spin" />}
              {bookmark ? "Save changes" : "Save bookmark"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
