import { useEffect, useRef, useState } from "react";
import { Download, LogOut, Settings as Icon, Upload } from "lucide-react";
import { toast } from "sonner";
import {
  api,
  exportHtml,
  parseBookmarksHtml,
  type HistorySettings,
} from "@/lib/api";
import { useStore } from "@/lib/store";
import { setPrefs, usePrefs } from "@/lib/prefs";
import { startGoogleSignIn } from "@/lib/auth";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { PageHeader } from "./Header";

const Card = ({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) => (
  <section className="mb-6">
    <h2 className="mb-2 text-xs font-medium text-subtle">{title}</h2>
    <div className="divide-y divide-line rounded-2xl border border-line bg-surface">
      {children}
    </div>
  </section>
);
const Row = ({
  title,
  body,
  children,
}: {
  title: string;
  body?: string;
  children?: React.ReactNode;
}) => (
  <div className="flex flex-wrap items-center justify-between gap-3 p-4">
    <div className="min-w-0">
      <p className="text-sm font-medium">{title}</p>
      {body && <p className="mt-0.5 text-xs text-muted">{body}</p>}
    </div>
    {children}
  </div>
);
const Seg = ({
  on,
  children,
  ...p
}: { on: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>) => (
  <button
    {...p}
    className={cn(
      "h-8 rounded-lg border border-line px-3 text-[13px] text-muted transition-colors hover:text-fg",
      on && "border-accent/50 bg-accent/15 text-fg",
    )}
  >
    {children}
  </button>
);

function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: [T, string][];
  onChange: (v: T) => void;
}) {
  return (
    <div className="flex gap-1.5">
      {options.map(([v, label]) => (
        <Button
          key={v}
          size="sm"
          variant={v === value ? "accent" : "outline"}
          onClick={() => onChange(v)}
        >
          {label}
        </Button>
      ))}
    </div>
  );
}

function AppearanceCard() {
  const p = usePrefs();
  return (
    <Card title="Appearance">
      <Row title="Theme" body="Auto follows your system setting.">
        <Segmented
          value={p.theme}
          options={[
            ["auto", "Auto"],
            ["light", "Light"],
            ["dark", "Dark"],
          ]}
          onChange={(theme) => setPrefs({ theme })}
        />
      </Row>
      <Row title="Density" body="Compact fits more bookmarks on screen.">
        <Segmented
          value={p.density}
          options={[
            ["comfortable", "Comfortable"],
            ["compact", "Compact"],
          ]}
          onChange={(density) => setPrefs({ density })}
        />
      </Row>
    </Card>
  );
}

function HistoryCard() {
  const [s, setS] = useState<HistorySettings | null>(null);
  useEffect(() => {
    api.historySettings().then(setS);
  }, []);
  if (!s) return null;
  const save = (patch: Partial<HistorySettings>) =>
    api.saveHistorySettings(patch).then((r) => {
      setS(r);
      toast.success("History settings saved");
    });
  return (
    <Card title="History">
      <Row
        title="Remember pages"
        body="Page capture runs in the browser extension. Pausing stops new pages from being stored on any device."
      >
        <Button
          variant={s.paused ? "accent" : "outline"}
          size="sm"
          onClick={() => save({ paused: !s.paused })}
        >
          {s.paused ? "Resume" : "Pause"}
        </Button>
      </Row>
      <Row
        title="Keep history for"
        body="Older pages are deleted automatically."
      >
        <select
          value={s.days}
          onChange={(e) => save({ days: Number(e.target.value) })}
          className="h-8 rounded-lg border border-line bg-bg px-2 text-sm"
        >
          <option value={30}>30 days</option>
          <option value={90}>90 days</option>
          <option value={365}>1 year</option>
          <option value={0}>Forever</option>
        </select>
      </Row>
      <Row
        title="Never remember"
        body="Comma-separated domains. Subdomains are included."
      >
        <input
          defaultValue={s.exclude.join(", ")}
          onBlur={(e) =>
            save({
              exclude: e.target.value
                .split(",")
                .map((d) => d.trim())
                .filter(Boolean),
            })
          }
          placeholder="bank.com, mail.example.com"
          className="h-8 w-56 rounded-lg border border-line bg-bg px-2 text-sm outline-none"
        />
      </Row>
    </Card>
  );
}

export function Settings() {
  const { session, bookmarks, logout, reload, inbox, setInbox } = useStore();
  const prefs = usePrefs();
  const file = useRef<HTMLInputElement>(null);
  const google = !!session?.email;

  const onFile = async (f?: File) => {
    if (!f) return;
    const items = parseBookmarksHtml(await f.text());
    if (!items.length) {
      toast.error("No bookmarks found in that file");
      return;
    }
    await api.importMany(items);
    await reload();
    toast.success(`Imported ${items.length} bookmarks`);
  };

  return (
    <div className="max-w-2xl">
      <PageHeader
        title="Settings"
        subtitle="Defaults for layout, data and your account."
        icon={<Icon className="size-5 text-muted" />}
      />
      <Card title="Bookmarks">
        <Row title="Default layout" body="Starting view for all lists.">
          <div className="flex gap-2">
            <Seg
              on={prefs.layout === "grid"}
              onClick={() => setPrefs({ layout: "grid" })}
            >
              Grid
            </Seg>
            <Seg
              on={prefs.layout === "list"}
              onClick={() => setPrefs({ layout: "list" })}
            >
              List
            </Seg>
          </div>
        </Row>
        <Row
          title="Grid columns"
          body="Used for the grid layout on large screens."
        >
          <div className="flex gap-2">
            {([2, 3, 4] as const).map((c) => (
              <Seg
                key={c}
                on={prefs.cols === c}
                onClick={() => setPrefs({ cols: c })}
              >
                {c}
              </Seg>
            ))}
          </div>
        </Row>
      </Card>
      <Card title="Data">
        <Row title="Inbox folder" body="Quick saves from every device land here.">
          <input
            key={inbox}
            defaultValue={inbox}
            onBlur={(e) => e.target.value.trim() !== inbox && setInbox(e.target.value.trim())}
            className="h-8 w-56 rounded-lg border border-line bg-transparent px-2.5 text-[13px]"
          />
        </Row>
        <Row
          title="Import bookmarks"
          body="Upload an HTML export from Chrome, Firefox, Safari or Edge."
        >
          <input
            ref={file}
            type="file"
            accept=".html,text/html"
            hidden
            onChange={(e) => onFile(e.target.files?.[0])}
          />
          <Button
            variant="outline"
            size="sm"
            onClick={() => file.current?.click()}
          >
            <Upload />
            Import
          </Button>
        </Row>
        <Row
          title="Export bookmarks"
          body="Download everything as a standard bookmarks file."
        >
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              bookmarks?.length
                ? exportHtml(bookmarks)
                : toast("Nothing to export")
            }
          >
            <Download />
            Export
          </Button>
        </Row>
      </Card>
      <HistoryCard />
      <AppearanceCard />
      <Card title="Account">
        {google ? (
          <Row
            title={session!.name}
            body={`Signed in with Google as ${session!.email}`}
          >
            <Button variant="outline" size="sm" onClick={logout}>
              <LogOut />
              Log out
            </Button>
          </Row>
        ) : (
          <Row
            title="Google Account"
            body="Connect your Google account to sync bookmarks across devices."
          >
            <Button
              variant="accent"
              size="sm"
              onClick={() => startGoogleSignIn()}
            >
              Sign in with Google
            </Button>
          </Row>
        )}
      </Card>
    </div>
  );
}
