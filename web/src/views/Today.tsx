import { useEffect, useState } from "react";
import { Check, Sun } from "lucide-react";
import { api, type Bookmark, type Today as TodayData } from "@/lib/api";
import { faviconOf, hostOf } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Empty, ListSkeleton, PageHeader } from "./Header";

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mb-6">
      <h2 className="mb-2 text-xs font-medium text-subtle">{title}</h2>
      <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
        {children}
      </div>
    </section>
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
  action?: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <img src={faviconOf(url)} alt="" className="size-5 rounded" />
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="min-w-0 flex-1"
      >
        <p className="truncate text-sm">{title || url}</p>
        <p className="truncate text-xs text-subtle">{meta}</p>
      </a>
      {action}
    </div>
  );
}

export function Today() {
  const [data, setData] = useState<TodayData | null>(null);
  const load = () =>
    api
      .today()
      .then(setData)
      .catch(() => null);
  useEffect(() => {
    load();
  }, []);

  const done = async (b: Bookmark) => {
    await api.markRead([b.id]);
    load();
  };
  const empty =
    data && !data.queue.length && !data.resurface.length && !data.recent.length;

  return (
    <>
      <PageHeader
        title="Today"
        subtitle="What to read next, what you forgot you saved, and what you read this week."
        icon={<Sun className="size-5 text-muted" />}
      />
      {!data && <ListSkeleton rows={4} />}
      {empty && (
        <Empty
          title="Nothing here yet"
          body="Save links to your Inbox and they will queue up here, with a reading time."
        />
      )}
      {data && data.queue.length > 0 && (
        <Section title="Reading queue">
          {data.queue.map((b) => (
            <Row
              key={b.id}
              url={b.url}
              title={b.title}
              meta={`${hostOf(b.url)} · ${b.minutes ?? 1} min read`}
              action={
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Mark as read"
                  onClick={() => done(b)}
                >
                  <Check />
                </Button>
              }
            />
          ))}
        </Section>
      )}
      {data && data.resurface.length > 0 && (
        <Section title="Saved a while ago">
          {data.resurface.map((b) => (
            <Row
              key={b.id}
              url={b.url}
              title={b.title}
              meta={`${hostOf(b.url)} · ${b.folder_path.split(" / ").pop()}`}
              action={
                <Button variant="ghost" size="sm" onClick={() => done(b)}>
                  Done
                </Button>
              }
            />
          ))}
        </Section>
      )}
      {data && data.recent.length > 0 && (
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
      {data && data.week.visits > 0 && (
        <Section title="This week">
          <div className="grid gap-4 p-4 text-sm sm:grid-cols-2">
            <div>
              <p className="mb-1 text-xs text-subtle">By device</p>
              {data.week.by_device.map((d) => (
                <p key={d.device} className="flex justify-between">
                  <span>{d.device || "Unknown device"}</span>
                  <span className="text-muted">{d.visits} pages</span>
                </p>
              ))}
            </div>
            <div>
              <p className="mb-1 text-xs text-subtle">Top sites</p>
              {data.week.top_hosts.map((h) => (
                <p key={h.host} className="flex justify-between">
                  <span>{h.host}</span>
                  <span className="text-muted">{h.visits}</span>
                </p>
              ))}
            </div>
          </div>
        </Section>
      )}
      {data && data.duplicates.length > 0 && (
        <p className="text-xs text-subtle">
          {data.duplicates.length} links are saved more than once, for example{" "}
          {hostOf(data.duplicates[0].url)}.
        </p>
      )}
    </>
  );
}
