import { useState } from "react";
import { Check, FolderOpen, Plus } from "lucide-react";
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
  const names = [inbox, ...folders.filter((n) => n !== inbox)];
  if (value && !names.includes(value)) names.push(value);
  const typed = q.trim();
  const exists = names.some((n) => n.toLowerCase() === typed.toLowerCase());

  return (
    <Command className={cn("rounded-lg border", className)}>
      <CommandInput
        value={q}
        onValueChange={setQ}
        placeholder="Search, or type Parent / Child"
      />
      <CommandList className="max-h-56">
        <CommandEmpty>No collection matches.</CommandEmpty>
        <CommandGroup>
          {names.map((n) => (
            <CommandItem key={n} value={n} onSelect={() => onPick(n)}>
              <FolderOpen />
              <span className="truncate">{n}</span>
              {n === value && <Check className="ml-auto" />}
            </CommandItem>
          ))}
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
