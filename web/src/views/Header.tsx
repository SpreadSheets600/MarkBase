import { Grid2X2, Grid3X3, LayoutGrid, List } from "lucide-react";
import type { ReactNode } from "react";
import { setPrefs, usePrefs } from "@/lib/prefs";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

const LAYOUTS = [
  { v: "2", l: "2 columns", I: Grid2X2 },
  { v: "3", l: "3 columns", I: Grid3X3 },
  { v: "4", l: "4 columns", I: LayoutGrid },
  { v: "list", l: "List", I: List },
] as const;

export function LayoutToggle() {
  const p = usePrefs();
  return (
    <Tabs
      value={p.layout === "list" ? "list" : String(p.cols)}
      onValueChange={(v) =>
        setPrefs(
          v === "list"
            ? { layout: "list" }
            : { layout: "grid", cols: Number(v) as 2 | 3 | 4 },
        )
      }
      className="hidden sm:flex"
    >
      <TabsList aria-label="Layout">
        {LAYOUTS.map(({ v, l, I }) => (
          <TabsTrigger key={v} value={v} aria-label={l} title={l}>
            <I />
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}

export function PageToolbar({
  subtitle,
  children,
}: {
  subtitle?: string;
  children?: ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-muted-foreground">{subtitle}</p>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}

export function Empty({
  title,
  body,
  children,
}: {
  title: string;
  body: string;
  children?: ReactNode;
}) {
  return (
    <Card className="items-center border-dashed px-6 py-16 text-center shadow-none">
      <p className="font-medium">{title}</p>
      <p className="max-w-sm text-sm text-muted-foreground">{body}</p>
      {children}
    </Card>
  );
}

export function ListSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div aria-busy="true" className="space-y-2">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-14 w-full" />
      ))}
    </div>
  );
}

export const SkeletonGrid = () => (
  <div
    aria-busy="true"
    className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4"
  >
    {Array.from({ length: 8 }, (_, i) => (
      <Skeleton key={i} className="aspect-[16/12] rounded-xl" />
    ))}
  </div>
);
