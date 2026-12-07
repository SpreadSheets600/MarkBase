import { useEffect, useState } from "react";
import { Copy, ExternalLink, Laptop, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { api, type Page, type PageInfo } from "@/lib/api";
import { mdToHtml } from "@/lib/markdown";
import { faviconOf, hostOf } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Empty, ListSkeleton, PageToolbar } from "./Header";

const ago = (t: number) => {
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  if (m < 1440) return `${Math.round(m / 60)} h ago`;
  return `${Math.round(m / 1440)} d ago`;
};
const dur = (s: number) => (s >= 60 ? `${Math.floor(s / 60)}m ${s % 60}s` : `${s}s`);

function Status({ label, value, on }: { label: string; value: string; on: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
      <span className="font-medium">{label}</span>
      <Badge variant={on ? "secondary" : "outline"}>{value}</Badge>
    </div>
  );
}

function Reader({
  page,
  onClose,
  onForgot,
}: {
  page: Page;
  onClose: () => void;
  onForgot: () => void;
}) {
  const [info, setInfo] = useState<PageInfo | null>(null);
  useEffect(() => {
    api.pageInfo(page.url).then(setInfo);
  }, [page.url]);
  const h = info?.history;
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="truncate">{page.title || hostOf(page.url)}</DialogTitle>
          <DialogDescription>{hostOf(page.url)}</DialogDescription>
        </DialogHeader>
        <Card className="gap-0 divide-y py-0">
          <Status label="Bookmark" value={info?.bookmarked ? "Saved" : "Not saved"} on={!!info?.bookmarked} />
          <Status
            label="Content"
            value={info?.words ? `${info.words.toLocaleString()} words` : "Not captured"}
            on={!!info?.words}
          />
          <Status
            label="History"
            value={
              h
                ? `${dur(h.dwell_sec)} · ${ago(h.visited_at)}${h.devices.length ? ` · ${h.devices.join(", ")}` : ""}`
                : "Not remembered"
            }
            on={!!h}
          />
        </Card>
        <div className="flex gap-2">
          <Button asChild className="flex-1">
            <a href={page.url} target="_blank" rel="noopener noreferrer">
              <ExternalLink />
              Open page
            </a>
          </Button>
          <Button
            variant="outline"
            className="flex-1"
            onClick={async () => {
              await api.forgetPage(page.url);
              toast("Removed from history");
              onForgot();
              onClose();
            }}
          >
            <Trash2 />
            Forget
          </Button>
        </div>
        {info?.content ? (
          <Card className="gap-0 overflow-hidden py-0">
            <div className="flex items-center justify-between border-b px-4 py-2.5 text-xs text-muted-foreground">
              <span>
                Extracted content ·{" "}
                {info.retention_days ? `kept ${info.retention_days} days` : "kept forever"}
              </span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  navigator.clipboard.writeText(info.content);
                  toast.success("Copied as markdown");
                }}
              >
                <Copy />
                Copy
              </Button>
            </div>
            <div
              className="reader max-h-[40vh] overflow-y-auto px-4 py-3 text-sm leading-relaxed"
              dangerouslySetInnerHTML={{ __html: mdToHtml(info.content) }}
            />
          </Card>
        ) : (
          info && (
            <p className="text-center text-sm text-muted-foreground">
              No text was extracted from this page.
            </p>
          )
        )}
      </DialogContent>
    </Dialog>
  );
}

export function History() {
  const [pages, setPages] = useState<Page[] | null>(null);
  const [open, setOpen] = useState<Page | null>(null);
  const [devices, setDevices] = useState<string[]>([]);
  const [device, setDevice] = useState("");
  const [next, setNext] = useState<number | null>(null);
  const load = (before?: number) =>
    api.pages(before, device).then((r) => {
      setPages((old) => (before && old ? [...old, ...r.pages] : r.pages));
      setNext(r.next);
      setDevices(r.devices);
    });
  useEffect(() => {
    load();
  }, [device]);

  return (
    <>
      <PageToolbar subtitle="Pages you spent time on, from every device. Searchable by content.">
        {devices.length > 0 && (
          <Tabs value={device} onValueChange={setDevice}>
            <TabsList>
              <TabsTrigger value="">All devices</TabsTrigger>
              {devices.map((d) => (
                <TabsTrigger key={d} value={d}>
                  {d}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        )}
      </PageToolbar>
      {pages === null ? (
        <ListSkeleton />
      ) : pages.length === 0 ? (
        <Empty
          title="Nothing remembered yet"
          body="Turn on Smart history in the browser extension. It saves readable content from pages you stay on, and skips quick visits and private sites."
        />
      ) : (
        <Card className="gap-0 divide-y overflow-hidden py-0">
          {pages.map((p) => (
            <button
              key={p.url}
              onClick={() => setOpen(p)}
              className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-accent/50"
            >
              <img src={faviconOf(p.url)} alt="" className="size-5 rounded" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm">{p.title || p.url}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {p.description || hostOf(p.url)}
                </p>
              </div>
              {!!p.devices?.length && (
                <span className="hidden shrink-0 items-center gap-1 text-xs text-muted-foreground sm:flex">
                  <Laptop className="size-3" />
                  {p.devices.join(", ")}
                </span>
              )}
              <span className="shrink-0 text-xs text-muted-foreground">{ago(p.visited_at)}</span>
            </button>
          ))}
        </Card>
      )}
      {next && (
        <Button variant="outline" className="mt-3 w-full" onClick={() => load(next)}>
          Load more
        </Button>
      )}
      {open && <Reader page={open} onClose={() => setOpen(null)} onForgot={() => load()} />}
    </>
  );
}
