import { FolderOpen } from "lucide-react";
import { useDropTarget } from "@/lib/select";
import { cn } from "@/lib/utils";
import { useStore } from "@/lib/store";
import type { Folder } from "@/lib/api";
import type { Route } from "@/lib/route";
import { Card } from "@/components/ui/card";
import { Empty, PageToolbar } from "./Header";

function Tile({ f, go }: { f: Folder; go: (r: Route) => void }) {
  const { move } = useStore();
  const drop = useDropTarget((ids) => move(ids, f.name));
  const parent = f.name.split(" / ").slice(0, -1).join(" / ");
  return (
    <button
      {...drop.props}
      onClick={() => go({ k: "folder", name: f.name })}
      className="text-left"
    >
      <Card
        className={cn(
          "gap-3 p-4 transition-colors hover:border-input",
          drop.over && "border-primary bg-primary/10",
        )}
      >
        <FolderOpen className="size-6 text-primary" />
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{f.short}</p>
          <p className="truncate text-xs text-muted-foreground">
            {f.count} · {parent || "Top level"}
          </p>
        </div>
      </Card>
    </button>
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
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {folders.map((f) => (
            <Tile key={f.name} f={f} go={go} />
          ))}
        </div>
      )}
    </>
  );
}
