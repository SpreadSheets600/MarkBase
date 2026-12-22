const input = document.querySelector<HTMLInputElement>("#find")!;
const rows = document.querySelectorAll<HTMLElement>("#rows li");
const folders = document.querySelectorAll<HTMLButtonElement>("button[data-folder]");
const none = document.querySelector<HTMLElement>("#none")!;
let folder = "";

function snippet(row: HTMLElement, word: string) {
  const line = row.querySelector("small")!;
  const text = row.dataset.text!;
  const at = word ? text.toLowerCase().indexOf(word) : -1;
  if (at < 0) {
    line.textContent = row.dataset.host!;
    return;
  }
  const mark = document.createElement("mark");
  mark.textContent = text.slice(at, at + word.length);
  const start = Math.max(0, text.lastIndexOf(" ", Math.max(0, at - 18)));
  line.replaceChildren(start ? "…" : "", text.slice(start, at), mark, text.slice(at + word.length));
}

function search() {
  const parts = input.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const wants = (key: string) => parts.find((part) => part.startsWith(`${key}:`))?.slice(key.length + 1);
  const device = wants("device");
  const tag = wants("tag");
  const words = parts.filter((part) => !part.includes(":")).join(" ");
  let shown = 0;
  for (const row of rows) {
    const { folder: inFolder = "", device: from = "", text = "" } = row.dataset;
    const title = row.querySelector("b")!.textContent!.toLowerCase();
    const hit =
      (!folder || inFolder === folder) &&
      (!device || from.startsWith(device)) &&
      (!tag || inFolder.toLowerCase().startsWith(tag)) &&
      (!words || title.includes(words) || text.toLowerCase().includes(words));
    row.hidden = !hit;
    if (hit) {
      shown++;
      snippet(row, words);
    }
  }
  none.hidden = shown > 0;
}

input.addEventListener("input", search);
for (const button of folders) {
  button.addEventListener("click", () => {
    folder = button.dataset.folder!;
    folders.forEach((other) => other.setAttribute("aria-pressed", String(other === button)));
    search();
  });
}
for (const button of document.querySelectorAll<HTMLButtonElement>("[data-try]")) {
  button.addEventListener("click", () => {
    input.value = button.dataset.try!;
    folders[0].click();
  });
}

// Sync: a save travels to the Worker, then to every other device.
const links = ["How bridges are built", "Sourdough, day one", "A field guide to clouds", "Kyoto by train", "Notes on type"];
const nodes = document.querySelectorAll<HTMLElement>("[data-node]");
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
let next = 0;

const pulse = (name: string, out: boolean) => {
  const path = document.querySelector<SVGPathElement>(`#pulse-${name}`)!;
  if (still || !path.getClientRects().length) return Promise.resolve();
  const ends = [0.17, -1.01];
  if (!out) ends.reverse();
  return path.animate(
    [
      { strokeDashoffset: ends[0], opacity: 1 },
      { strokeDashoffset: ends[1], opacity: 1 },
    ],
    { duration: 560, easing: "ease-in-out" },
  ).finished;
};
const show = (node: HTMLElement, title: string) => {
  const line = node.querySelector<HTMLElement>(".last")!;
  line.textContent = title;
  line.classList.remove("new");
  void line.offsetWidth;
  line.classList.add("new");
};
for (const node of nodes) {
  node.querySelector("button")!.addEventListener("click", async () => {
    const title = links[next++ % links.length];
    show(node, title);
    await pulse(node.dataset.node!, true);
    await Promise.all(
      [...nodes].filter((other) => other !== node).map(async (other) => {
        await pulse(other.dataset.node!, false);
        show(other, title);
      }),
    );
  });
}

// Reading time
const range = document.querySelector<HTMLInputElement>("#secs")!;
const out = document.querySelector<HTMLOutputElement>("#secs-out")!;
const state = document.querySelector<HTMLElement>("#state")!;
const lines = document.querySelector<HTMLElement>("#lines")!;
range.addEventListener("input", () => {
  const seconds = Number(range.value);
  const kept = seconds >= 10;
  out.textContent = `${seconds} s`;
  lines.style.setProperty("--read", `${Math.min(100, seconds * 5)}%`);
  state.classList.toggle("kept", kept);
  state.textContent = kept ? "Saved to your history, with its text" : "Not saved yet";
});
