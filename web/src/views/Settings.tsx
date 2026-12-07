import { useEffect, useRef, useState, type ReactNode } from "react";
import { Download, LogOut, Upload } from "lucide-react";
import { toast } from "sonner";
import { api, exportHtml, parseBookmarksHtml, type HistorySettings } from "@/lib/api";
import { useStore } from "@/lib/store";
import { setPrefs, usePrefs } from "@/lib/prefs";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card className="mb-5 gap-0 py-0">
      <CardHeader className="border-b py-3">
        <CardTitle className="text-sm">{title}</CardTitle>
      </CardHeader>
      <CardContent className="divide-y px-0">{children}</CardContent>
    </Card>
  );
}

function Row({ title, body, children }: { title: string; body?: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
      <div className="min-w-0">
        <p className="text-sm font-medium">{title}</p>
        {body && <p className="mt-0.5 text-xs text-muted-foreground">{body}</p>}
      </div>
      {children}
    </div>
  );
}

function Choice<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: [T, string][];
  onChange: (v: T) => void;
}) {
  return (
    <Tabs value={value} onValueChange={(v) => onChange(v as T)}>
      <TabsList>
        {options.map(([v, label]) => (
          <TabsTrigger key={v} value={v}>
            {label}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}

function HistorySection() {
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
    <Section title="History">
      <Row
        title="Remember pages"
        body="Captured by the browser extension. Turning this off stops new pages on every device."
      >
        <Switch checked={!s.paused} onCheckedChange={(on) => save({ paused: !on })} />
      </Row>
      <Row title="Keep history for" body="Older pages are deleted automatically.">
        <Choice
          value={String(s.days)}
          options={[
            ["30", "30 days"],
            ["90", "90 days"],
            ["365", "1 year"],
            ["0", "Forever"],
          ]}
          onChange={(d) => save({ days: Number(d) })}
        />
      </Row>
      <Row title="Never remember" body="Comma-separated domains. Subdomains are included.">
        <Input
          className="w-64"
          defaultValue={s.exclude.join(", ")}
          placeholder="bank.com, mail.example.com"
          onBlur={(e) =>
            save({
              exclude: e.target.value
                .split(",")
                .map((d) => d.trim())
                .filter(Boolean),
            })
          }
        />
      </Row>
    </Section>
  );
}

export function Settings() {
  const { session, bookmarks, logout, reload, inbox, setInbox } = useStore();
  const prefs = usePrefs();
  const file = useRef<HTMLInputElement>(null);

  const onFile = async (f?: File) => {
    if (!f) return;
    const items = parseBookmarksHtml(await f.text());
    if (!items.length) return toast.error("No bookmarks found in that file");
    await api.importMany(items);
    await reload();
    toast.success(`Imported ${items.length} bookmarks`);
  };

  return (
    <div className="max-w-3xl">
      <Section title="Library">
        <Row title="Inbox folder" body="Quick saves from every browser and your phone land here.">
          <Input
            key={inbox}
            className="w-64"
            defaultValue={inbox}
            onBlur={(e) => {
              const v = e.target.value.trim();
              if (v && v !== inbox) setInbox(v).then(() => toast.success("Inbox folder saved"));
            }}
          />
        </Row>
        <Row title="Import bookmarks" body="An HTML export from Chrome, Firefox, Safari or Edge.">
          <input
            ref={file}
            type="file"
            accept=".html,text/html"
            hidden
            onChange={(e) => onFile(e.target.files?.[0])}
          />
          <Button variant="outline" size="sm" onClick={() => file.current?.click()}>
            <Upload />
            Import
          </Button>
        </Row>
        <Row title="Export bookmarks" body="Download everything, with folders, as a standard bookmarks file.">
          <Button
            variant="outline"
            size="sm"
            onClick={() => (bookmarks?.length ? exportHtml(bookmarks) : toast("Nothing to export"))}
          >
            <Download />
            Export
          </Button>
        </Row>
      </Section>
      <HistorySection />
      <Section title="Appearance">
        <Row title="Theme" body="Auto follows your system setting.">
          <Choice
            value={prefs.theme}
            options={[
              ["auto", "Auto"],
              ["light", "Light"],
              ["dark", "Dark"],
            ]}
            onChange={(theme) => setPrefs({ theme })}
          />
        </Row>
        <Row title="Layout" body="Starting view for every list.">
          <Choice
            value={prefs.layout}
            options={[
              ["grid", "Grid"],
              ["list", "List"],
            ]}
            onChange={(layout) => setPrefs({ layout })}
          />
        </Row>
        <Row title="Density" body="Compact fits more bookmarks on screen.">
          <Choice
            value={prefs.density}
            options={[
              ["comfortable", "Comfortable"],
              ["compact", "Compact"],
            ]}
            onChange={(density) => setPrefs({ density })}
          />
        </Row>
      </Section>
      <Section title="Account">
        <Row title={session?.name || "Signed in"} body={session?.email}>
          <Button variant="outline" size="sm" onClick={logout}>
            <LogOut />
            Log out
          </Button>
        </Row>
      </Section>
    </div>
  );
}
