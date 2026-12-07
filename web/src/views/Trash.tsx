import { useEffect, useState } from "react";
import { RotateCcw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { api, folderShort, type Bookmark } from "@/lib/api";
import { useStore } from "@/lib/store";
import { hostOf } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Thumb } from "@/components/BookmarkCard";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Empty, ListSkeleton, PageToolbar } from "./Header";

export function Trash() {
  const { reload } = useStore();
  const [items, setItems] = useState<Bookmark[] | null>(null);
  const load = () => api.trash().then(setItems);
  useEffect(() => {
    load();
  }, []);
  const act = async (
    fn: (ids: string[]) => Promise<unknown>,
    ids: string[],
    msg: string,
  ) => {
    await fn(ids);
    await Promise.all([load(), reload()]);
    toast(msg);
  };

  return (
    <>
      <PageToolbar subtitle="Removed bookmarks stay here until you delete them for good.">
        {!!items?.length && (
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="outline" size="sm">
                Empty trash
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Empty trash?</AlertDialogTitle>
                <AlertDialogDescription>
                  {items.length} bookmark{items.length === 1 ? "" : "s"} will be
                  deleted for good.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  variant="destructive"
                  onClick={() => act(api.purge, items.map((i) => i.id), "Trash emptied")}
                >
                  Delete forever
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}
      </PageToolbar>
      {items === null ? (
        <ListSkeleton />
      ) : items.length === 0 ? (
        <Empty
          title="Trash is empty"
          body="Bookmarks you remove land here first, so nothing is lost by accident."
        />
      ) : (
        <Card className="gap-0 divide-y overflow-hidden py-0">
          {items.map((b) => (
            <div key={b.id} className="flex items-center gap-3 p-3">
              <Thumb b={b} className="hidden h-12 w-20 shrink-0 rounded-md sm:block" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm">{b.title || hostOf(b.url)}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {hostOf(b.url)} · {folderShort(b.folder_path)}
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => act(api.restore, [b.id], "Restored")}
              >
                <RotateCcw />
                Restore
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Delete forever"
                onClick={() => act(api.purge, [b.id], "Deleted forever")}
              >
                <Trash2 />
              </Button>
            </div>
          ))}
        </Card>
      )}
    </>
  );
}
