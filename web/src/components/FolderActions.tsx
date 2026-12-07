import { useState } from "react";
import { useStore } from "@/lib/store";
import { href, parse } from "@/lib/route";
import { folderShort } from "@/lib/api";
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
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export function useFolderActions(folder: string) {
  const { renameFolder, deleteFolder, inbox } = useStore();
  const [renaming, setRenaming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [name, setName] = useState(folder);
  const viewing = () => {
    const r = parse(location.hash);
    return r.k === "folder" && r.name === folder;
  };

  const dialogs = (
    <>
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
              const here = viewing();
              await renameFolder(folder, next);
              if (here) location.hash = href({ k: "folder", name: next });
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
                const here = viewing();
                await deleteFolder(folder);
                if (here) location.hash = href({ k: "collections" });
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
    editable: folder !== inbox,
    rename: () => {
      setName(folder);
      setRenaming(true);
    },
    remove: () => setDeleting(true),
    dialogs,
  };
}
