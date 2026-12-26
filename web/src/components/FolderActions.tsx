import { useState } from "react";
import { useStore } from "@/lib/store";
import { href, parse } from "@/lib/route";
import { folderParent, folderShort, isBrowserRoot } from "@/lib/api";
import { Button } from "@/components/ui/button";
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
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export function useFolderActions(folder: string) {
  const { renameFolder, deleteFolder, inbox } = useStore();
  const [renaming, setRenaming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [name, setName] = useState(folder);
  // the part of the open folder below this one, or null when it is elsewhere
  const viewing = () => {
    const r = parse(location.hash);
    if (r.k !== "folder") return null;
    if (r.name !== folder && !r.name.startsWith(folder + " / ")) return null;
    return r.name.slice(folder.length);
  };
  const intoItself = name.trim().startsWith(folder + " / ");

  const dialogs = (
    <>
      <Dialog open={renaming} onOpenChange={setRenaming}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rename collection</DialogTitle>
            <DialogDescription>
              Edit the path to move it, such as Other bookmarks / Work / Dev.
            </DialogDescription>
          </DialogHeader>
          <form
            className="grid gap-4"
            onSubmit={async (e) => {
              e.preventDefault();
              const next = name.trim();
              setRenaming(false);
              if (!next || next === folder) return;
              const below = viewing();
              await renameFolder(folder, next);
              if (below !== null) location.hash = href({ k: "folder", name: next + below });
            }}
          >
            <Input autoFocus value={name} onChange={(e) => setName(e.target.value)} />
            {intoItself && (
              <p role="alert" className="text-sm text-destructive">
                A folder cannot be moved inside itself.
              </p>
            )}
            <DialogFooter>
              <Button type="submit" disabled={intoItself}>Rename</Button>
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
                const here = viewing() !== null;
                const parent = folderParent(folder);
                await deleteFolder(folder);
                if (here)
                  location.hash = href(
                    parent ? { k: "folder", name: parent } : { k: "collections" },
                  );
              }}
            >
              Move to trash
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );

  return {
    editable: folder !== inbox && !isBrowserRoot(folder),
    rename: () => {
      setName(folder);
      setRenaming(true);
    },
    remove: () => setDeleting(true),
    dialogs,
  };
}
