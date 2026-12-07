import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { FolderInput, Trash2, X } from "lucide-react";
import { useSelection } from "@/lib/select";
import { useStore } from "@/lib/store";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FolderPicker } from "./FolderPicker";

export function SelectionBar() {
  const sel = useSelection();
  const { move, trash, folders, inbox } = useStore();
  const [picking, setPicking] = useState(false);
  const ids = [...sel.ids];
  const n = ids.length;

  return (
    <>
      <AnimatePresence>
        {n > 0 && (
          <motion.div
            initial={{ y: 30, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 30, opacity: 0 }}
            transition={{ type: "spring", stiffness: 420, damping: 34 }}
            className="fixed inset-x-0 bottom-5 z-30 flex justify-center px-4"
          >
            <div
              role="toolbar"
              aria-label="Selection actions"
              className="flex items-center gap-1.5 rounded-xl border bg-popover p-1.5 pl-4 shadow-lg"
            >
              <span className="mr-2 text-sm">
                <b className="font-medium">{n}</b>{" "}
                <span className="text-muted-foreground">selected</span>
              </span>
              <Button variant="outline" size="sm" onClick={() => setPicking(true)}>
                <FolderInput />
                Move to…
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  sel.clear();
                  trash(ids);
                }}
              >
                <Trash2 />
                Trash
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Clear selection"
                onClick={sel.clear}
              >
                <X />
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <Dialog open={picking} onOpenChange={setPicking}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Move {n} bookmark{n === 1 ? "" : "s"}
            </DialogTitle>
            <DialogDescription>
              Pick a collection, or type a name to create one.
            </DialogDescription>
          </DialogHeader>
          <FolderPicker
            folders={folders.map((f) => f.name)}
            inbox={inbox}
            onPick={(folder) => {
              setPicking(false);
              sel.clear();
              move(ids, folder);
            }}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}
