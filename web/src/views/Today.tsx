import { useEffect, useState, type ReactNode } from "react";
import { Check } from "lucide-react";
import { api, folderShort, type Bookmark, type Today as TodayData } from "@/lib/api";
import { faviconOf, hostOf } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Empty, ListSkeleton, PageToolbar } from "./Header";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card className="mb-5 gap-0 overflow-hidden py-0">
      <CardHeader className="border-b py-3">
        <CardTitle className="text-sm">{title}</CardTitle>
      </CardHeader>
      <CardContent className="divide-y px-0">{children}</CardContent>
    </Card>
  );
}

function Row({
  url,
  title,
  meta,
  action,
}: {
  url: string;
  title: string;
  meta: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <img src={faviconOf(url)} alt="" className="size-5 rounded" />
      <a href={url} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1">
        <p className="truncate text-sm">{title || url}</p>
        <p className="truncate text-xs text-muted-foreground">{meta}</p>
      </a>
      {action}
    </div>
  );
}

export function Today() {
  const [data, setData] = useState<TodayData | null>(null);
  const load = () => api.today().then(setData);
  useEffect(() => {
    load();
  }, []);

  const done = async (b: Bookmark) => {
    await api.markRead([b.id]);
    load();
  };
  const readButton = (b: Bookmark) => (
    <Button variant="ghost" size="sm" onClick={() => done(b)}>
      <Check />
      Read
    </Button>
  );
  const empty =
    data && !data.queue.length && !data.resurface.length && !data.recent.length;

  return (
    <>
      <PageToolbar subtitle="What to read next, what you forgot you saved, and what you read this week." />
      {!data && <ListSkeleton rows={4} />}
      {empty && (
        <Empty
          title="Nothing here yet"
          body="Save links to your Inbox and they queue up here with a reading time."
        />
      )}
      {!!data?.queue.length && (
        <Section title="Reading queue">
          {data.queue.map((b) => (
            <Row
              key={b.id}
              url={b.url}
              title={b.title}
              meta={`${hostOf(b.url)} · ${b.minutes ?? 1} min read`}
              action={readButton(b)}
            />
          ))}
        </Section>
      )}
      {!!data?.resurface.length && (
        <Section title="Saved a while ago">
          {data.resurface.map((b) => (
            <Row
              key={b.id}
              url={b.url}
              title={b.title}
              meta={`${hostOf(b.url)} · ${folderShort(b.folder_path)}`}
              action={readButton(b)}
            />
          ))}
        </Section>
      )}
      {!!data?.recent.length && (
        <Section title="Recently read">
          {data.recent.map((p) => (
            <Row
              key={p.url}
              url={p.url}
              title={p.title}
              meta={`${hostOf(p.url)}${p.devices?.length ? ` · ${p.devices.join(", ")}` : ""}`}
            />
          ))}
        </Section>
      )}
      {!!data?.week.visits && (
        <Section title="This week">
          <div className="grid gap-4 p-4 text-sm sm:grid-cols-2">
            <div>
              <p className="mb-1 text-xs text-muted-foreground">By device</p>
              {data.week.by_device.map((d) => (
                <p key={d.device} className="flex justify-between">
                  <span>{d.device || "Unknown device"}</span>
                  <span className="text-muted-foreground">{d.visits} pages</span>
                </p>
              ))}
            </div>
            <div>
              <p className="mb-1 text-xs text-muted-foreground">Top sites</p>
              {data.week.top_hosts.map((h) => (
                <p key={h.host} className="flex justify-between">
                  <span>{h.host}</span>
                  <span className="text-muted-foreground">{h.visits}</span>
                </p>
              ))}
            </div>
          </div>
        </Section>
      )}
      {!!data?.duplicates.length && (
        <p className="text-xs text-muted-foreground">
          {data.duplicates.length} links are saved more than once, for example{" "}
          {hostOf(data.duplicates[0].url)}.
        </p>
      )}
    </>
  );
}
