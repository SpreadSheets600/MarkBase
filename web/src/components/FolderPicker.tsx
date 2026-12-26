import { useState } from "react";
import { Check, ChevronDown, FolderOpen, Plus } from "lucide-react";
import { folderParent, folderShort } from "@/lib/api";
import { toggleFolded, usePrefs } from "@/lib/prefs";
import { cn } from "@/lib/utils";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";

export function FolderPicker({
  folders,
  inbox,
  value,
  onPick,
  className,
}: {
  folders: string[];
  inbox: string;
  value?: string;
  onPick: (folder: string) => void;
  className?: string;
}) {
  const [q, setQ] = useState("");
  const [active, setActive] = useState("");
  const { folded } = usePrefs();
  const names = [...new Set([inbox, ...folders, ...(value ? [value] : [])])];
  const typed = q.trim();
  const exists = names.some((n) => n.toLowerCase() === typed.toLowerCase());
  const parents = new Set(folders.map(folderParent));
  // searching shows full paths, so matches inside collapsed folders stay reachable
  // a value that is new, and not the pinned inbox, still needs a row
  const extra = value && value !== inbox && !folders.includes(value) ? [value] : [];
  const tree = [...folders, ...extra].filter(
    (n) => !folded.some((f) => n.startsWith(f + " / ")),
  );

  const item = (n: string, label: string, depth = 0) => {
    const branch = !typed && parents.has(n);
    const open = !folded.includes(n);
    return (
      <CommandItem
        key={n}
        value={n}
        onSelect={() => onPick(n)}
        aria-expanded={branch ? open : undefined}
        style={{ paddingLeft: 8 + depth * 14 }}
      >
        {branch ? (
          <button
            type="button"
            tabIndex={-1}
            aria-label={`${open ? "Collapse" : "Expand"} ${label}`}
            className="grid size-4 shrink-0 cursor-pointer place-items-center"
            onClick={(e) => {
              e.stopPropagation();
              toggleFolded(n);
            }}
          >
            <ChevronDown className={cn("transition-transform", !open && "-rotate-90")} />
          </button>
        ) : (
          <FolderOpen />
        )}
        <span className="truncate">{label}</span>
        {n === value && <Check className="ml-auto" />}
      </CommandItem>
    );
  };

  return (
    <Command
      className={cn("rounded-lg border", className)}
      value={active}
      onValueChange={setActive}
      onKeyDown={(e) => {
        if (q || !parents.has(active)) return;
        const open = !folded.includes(active);
        if (e.key === (open ? "ArrowLeft" : "ArrowRight")) toggleFolded(active);
      }}
    >
      <CommandInput
        value={q}
        onValueChange={setQ}
        placeholder="Search, or type Parent / Child"
      />
      <CommandList className="max-h-56">
        <CommandEmpty>No collection matches.</CommandEmpty>
        {/* remount between modes: cmdk reorders DOM nodes while searching */}
        <CommandGroup key={typed ? "search" : "tree"}>
          {typed ? (
            names.map((n) => item(n, n))
          ) : (
            <>
              <CommandItem value={`inbox ${inbox}`} onSelect={() => onPick(inbox)}>
                <FolderOpen />
                <span className="truncate">{inbox}</span>
                {inbox === value && <Check className="ml-auto" />}
              </CommandItem>
              {tree.map((n) => item(n, folderShort(n), n.split(" / ").length - 1))}
            </>
          )}
          {typed && !exists && (
            <CommandItem value={`create ${typed}`} onSelect={() => onPick(typed)}>
              <Plus />
              Create “{typed}”
            </CommandItem>
          )}
        </CommandGroup>
      </CommandList>
    </Command>
  );
}
