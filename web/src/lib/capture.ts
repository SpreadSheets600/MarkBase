import { useEffect } from "react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { useStore } from "@/lib/store";

const INBOX = "Other bookmarks / Inbox";
const MAX_FILE = 10_000_000;
const URL_ONLY = /^https?:\/\/\S+$/;

const typing = (el: EventTarget | null) =>
  el instanceof HTMLElement &&
  (el.isContentEditable ||
    ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName));

export function useCapture() {
  const { reload, loadNotes } = useStore();

  useEffect(() => {
    const saveFile = async (file: File) => {
      if (file.size > MAX_FILE) return toast.error("File is over 10 MB");
      const { url } = await api.upload(file);
      const name = file.name || "pasted image";
      const body = file.type.startsWith("image/")
        ? `![${name}](${url})`
        : `[${name}](${location.origin}${url})`;
      await api.saveNote({ title: name, body });
      await loadNotes();
      toast.success("Saved as a note");
    };

    const capture = async (data: DataTransfer | null) => {
      if (!data) return false;
      const files = [...data.files];
      if (files.length) {
        await Promise.all(files.map(saveFile));
        return true;
      }
      const text = (
        data.getData("text/uri-list") || data.getData("text/plain")
      ).trim();
      if (!text) return false;
      if (URL_ONLY.test(text)) {
        await api.add(text, "", INBOX);
        await reload();
        toast.success("Saved to Inbox");
        return true;
      }
      await api.saveNote({ title: text.slice(0, 60), body: text });
      await loadNotes();
      toast.success("Saved as a note");
      return true;
    };

    const onPaste = (e: ClipboardEvent) => {
      if (typing(e.target)) return;
      if (
        e.clipboardData &&
        (e.clipboardData.files.length || e.clipboardData.getData("text/plain"))
      ) {
        e.preventDefault();
        capture(e.clipboardData).catch(() => toast.error("Couldn't save that"));
      }
    };
    const onDragOver = (e: DragEvent) => {
      if (e.dataTransfer?.types.includes("Files")) e.preventDefault();
    };
    const onDrop = (e: DragEvent) => {
      if (!e.dataTransfer?.files.length) return;
      e.preventDefault();
      capture(e.dataTransfer).catch(() => toast.error("Couldn't save that"));
    };

    window.addEventListener("paste", onPaste);
    window.addEventListener("dragover", onDragOver);
    window.addEventListener("drop", onDrop);
    return () => {
      window.removeEventListener("paste", onPaste);
      window.removeEventListener("dragover", onDragOver);
      window.removeEventListener("drop", onDrop);
    };
  }, [reload, loadNotes]);
}
