import { useSyncExternalStore } from "react";

type Prefs = {
  layout: "grid" | "list";
  cols: 2 | 3 | 4;
  theme: "auto" | "light" | "dark";
  density: "comfortable" | "compact";
  sidebar: boolean;
  sidebarWidth: number;
  folded: string[];
};
const KEY = "markbase_prefs";
const DEFAULTS: Prefs = {
  layout: "grid",
  cols: 4,
  theme: "auto",
  density: "comfortable",
  sidebar: true,
  sidebarWidth: 260,
  folded: [],
};
const read = (): Prefs => {
  try {
    return {
      ...DEFAULTS,
      ...JSON.parse(localStorage.getItem(KEY) || "{}"),
    };
  } catch {
    return DEFAULTS;
  }
};
let cache = read();
const subs = new Set<() => void>();
const dark = window.matchMedia("(prefers-color-scheme: dark)");

const apply = () => {
  const root = document.documentElement;
  const light =
    cache.theme === "light" || (cache.theme === "auto" && !dark.matches);
  root.classList.toggle("dark", !light);
  root.dataset.density = cache.density;
};
apply();
dark.addEventListener("change", apply);

export const setPrefs = (p: Partial<Prefs>) => {
  cache = { ...cache, ...p };
  localStorage.setItem(KEY, JSON.stringify(cache));
  apply();
  subs.forEach((f) => f());
};
export const toggleFolded = (name: string) =>
  setPrefs({
    folded: cache.folded.includes(name)
      ? cache.folded.filter((n) => n !== name)
      : [...cache.folded, name],
  });
export const usePrefs = () =>
  useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => cache,
  );

export const GRID: Record<number, string> = {
  2: "grid-cols-1 sm:grid-cols-2",
  3: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3",
  4: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4",
};
