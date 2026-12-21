import { ArrowUpRight, Bookmark } from "lucide-react";
import { useState } from "react";
import StarBorder from "./components/rb/StarBorder";
import Magnet from "./components/rb/Magnet";
import SpotlightCard from "./components/rb/SpotlightCard";
import LogoLoop from "./components/rb/LogoLoop";
import TextType from "./components/rb/TextType";
import GlareHover from "./components/rb/GlareHover";
import ScrollReveal from "./components/rb/ScrollReveal";
import FadeContent from "./components/rb/FadeContent";

const REPO = "https://github.com/SpreadSheets600/MarkBase";

const surfaces = [
  {
    t: "API and database",
    d: "A Python Worker with a D1 SQLite database, and a KV store for images and PDFs up to 10 MB.",
    p: "api/",
  },
  {
    t: "Browser extension",
    d: "Chrome, Brave, Edge and Firefox, with two-way bookmark sync and smart history.",
    p: "extension/",
  },
  {
    t: "Web dashboard",
    d: "React 19, TypeScript and Tailwind, with a command palette.",
    p: "web/",
  },
  {
    t: "Android app",
    d: "Flutter, with the system share sheet and a quick-settings tile.",
    p: "app/",
  },
];

const stack = [
  "Cloudflare Workers",
  "D1 SQLite",
  "FTS5 search",
  "React 19",
  "TypeScript",
  "Tailwind CSS",
  "Flutter",
  "Manifest V3",
  "Python",
  "Google sign-in",
];

const endpoints = [
  [
    "/v1/changes",
    "POST",
    "Push local bookmark changes, get the remote delta back",
  ],
  ["/v1/search?q=", "GET", "Ranked full-text search with filters"],
  ["/v1/clip", "POST", "Send extracted page contents and dwell history"],
  ["/v1/notes", "GET POST DELETE", "Synchronized notes"],
  ["/v1/pages", "GET DELETE", "Page through reading history, or forget it"],
];

const setup: Record<string, string> = {
  "Worker and database": `cd api
npm install
npx wrangler d1 execute markbase-db --local --file=./schema.sql
npx wrangler dev        # local, on :8787
npx wrangler deploy     # to Cloudflare`,
  "Browser extension": `bash scripts/build_extension.sh
# Chrome: chrome://extensions
# Developer mode, Load unpacked, pick extension/`,
  "Web dashboard": `cd web
npm install
npm run dev             # :5173
npm run build           # builds into api/public/`,
  "Android app": `cd app
flutter pub get
flutter run
flutter build apk --release`,
};

function H2({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="mb-4 max-w-2xl text-4xl font-semibold leading-[1.08] tracking-tight md:text-5xl">
      {children}
    </h2>
  );
}

export default function App() {
  const [tab, setTab] = useState(Object.keys(setup)[0]);

  return (
    <>
      <header className="mast">
        <nav className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5 text-[15px]">
          <a className="brand" href="#">
            <Bookmark size={26} />
            MarkBase
          </a>
          <div className="flex gap-6 text-dim">
            <a href="#sync" className="hover:text-ink">
              Sync
            </a>
            <a href="#search" className="hover:text-ink">
              Search
            </a>
            <a href="#stack" className="hover:text-ink">
              Stack
            </a>
            <a href="#api" className="hover:text-ink">
              API
            </a>
            <a href={REPO} className="hover:text-ink">
              GitHub
            </a>
          </div>
        </nav>
        <div className="spread">
          <div className="intro">
            <div className="edition">Self-hosted bookmark library</div>
            <h1>
              Save it once.
              <br />
              <em>Read it anywhere.</em>
            </h1>
            <p>
              Keep bookmarks, notes and reading history together across your
              browser, Android phone and web dashboard. You run the sync server.
            </p>
            <div className="actions">
              <a href="https://markbase-api.spreadsheets600.workers.dev/">
                Open dashboard <ArrowUpRight size={18} />
              </a>
              <a href="#sync">Explore sync ↓</a>
            </div>
          </div>
          <div className="art" aria-hidden="true">
            {[
              ["01", "Field notes", "Landscape"],
              ["02", "Form & type", "Design"],
              ["03", "Orbital mechanics", "Science"],
            ].map(([id, name, tag]) => (
              <div key={id} className="print">
                <small>
                  {tag} / {id}
                </small>
                <div />
                <strong>{name}</strong>
              </div>
            ))}
          </div>
        </div>
      </header>

      <div className="border-y border-line bg-card py-5">
        <LogoLoop
          logos={stack.map((s) => ({
            node: (
              <span className="px-2 text-lg font-medium text-dim">{s}</span>
            ),
            title: s,
          }))}
          speed={50}
          gap={56}
          logoHeight={28}
          fadeOut
          fadeOutColor="#fffdf8"
          ariaLabel="Technologies used"
        />
      </div>

      <main className="mx-auto max-w-6xl px-6">
        <section className="pt-28">
          <H2>Four parts, always in sync.</H2>
          <p className="mb-10 max-w-xl text-dim">
            Save a page in the browser and it is on your phone before you pick
            it up. Edit a note on the web and the extension has it.
          </p>
          <div className="grid gap-4 md:grid-cols-2">
            {surfaces.map((s) => (
              <SpotlightCard
                key={s.t}
                theme="light"
                className="rounded-2xl border border-line bg-card p-7"
                spotlightColor="rgba(217,144,26,0.22)"
              >
                <div className="flex items-baseline justify-between gap-4">
                  <h3 className="text-xl font-semibold">{s.t}</h3>
                  <code>{s.p}</code>
                </div>
                <p className="mt-2 text-dim">{s.d}</p>
              </SpotlightCard>
            ))}
          </div>
        </section>

        <section id="sync" className="pt-28">
          <H2>Sync that does not fight you.</H2>
          <ScrollReveal
            baseOpacity={0.15}
            blurStrength={4}
            textClassName="!text-3xl md:!text-4xl !leading-snug !font-medium"
          >
            The extension listens to every bookmark change in your browser and
            pushes the difference to the server, then applies remote changes
            without echoing them back. Changes are debounced under 500 ms, and
            recursion guards stop a remote edit from bouncing into a sync loop.
          </ScrollReveal>
          <div className="mt-12 grid gap-x-12 gap-y-8 md:grid-cols-2">
            <div className="border-t-2 border-ink pt-5">
              <h3 className="mb-2 text-xl font-semibold">
                Reading history that skips what is private
              </h3>
              <p className="text-dim">
                A page is captured only after you have dwelt on it, 10 seconds
                by default. Readable text is extracted in the browser, so unread
                tabs never go to the server. Private IP addresses,{" "}
                <code>localhost</code> and sensitive domains such as banks,
                logins and payment pages are skipped.
              </p>
            </div>
            <div className="border-t-2 border-ink pt-5">
              <h3 className="mb-2 text-xl font-semibold">Sign in once</h3>
              <p className="text-dim">
                Google sign-in on the dashboard, and the extension picks up that
                session by itself. Only the accounts in your{" "}
                <code>ALLOWED_EMAILS</code> secret can get in. The full folder
                tree travels with it: Bookmarks Bar, Other Bookmarks, Mobile and
                custom collections.
              </p>
            </div>
          </div>
        </section>

        <section id="search" className="pt-28">
          <div className="grid items-center gap-10 md:grid-cols-[1fr_1.1fr]">
            <div>
              <H2>Find it by what it said.</H2>
              <p className="mb-6 text-dim">
                Full-text search covers titles, URLs, tags, notes and the
                extracted text of the pages you read. Paste or drop a link,
                text, image or PDF anywhere on the dashboard to save it.
              </p>
              <ul className="grid gap-2 text-dim">
                <li>
                  <kbd>Ctrl</kbd> <kbd>K</kbd> or <kbd>/</kbd> opens search.
                </li>
                <li>
                  <kbd>n</kbd> adds a bookmark.
                </li>
                <li>
                  <kbd>j</kbd> and <kbd>k</kbd> move between bookmarks,{" "}
                  <kbd>Enter</kbd> opens one.
                </li>
              </ul>
            </div>
            <GlareHover
              width="100%"
              height="auto"
              background="#25282d"
              borderColor="#25282d"
              borderRadius="16px"
              glareColor="#d9901a"
              glareOpacity={0.25}
            >
              <div className="w-full p-6 font-mono text-[15px] leading-7 text-[#e9e6de]">
                <span className="text-[#8d9098]">search ›</span>{" "}
                <TextType
                  as="span"
                  text={[
                    'in:history device:"Chrome on Linux" after:2026-01-01',
                    "tag:reading before:2026-06-01 sqlite",
                    "in:bookmarks postgres indexing",
                  ]}
                  typingSpeed={45}
                  pauseDuration={1800}
                  deletingSpeed={20}
                  cursorCharacter="▍"
                  className="text-[#f2b04b]"
                />
                <p className="mt-4 text-[#8d9098]">
                  Filters: in, device, tag, before, after. Ranked by SQLite
                  FTS5.
                </p>
              </div>
            </GlareHover>
          </div>
        </section>

        <section id="stack" className="pt-28">
          <H2>How it fits together.</H2>
          <p className="mb-10 max-w-xl text-dim">
            The extension, the app and the dashboard all talk to one Worker. D1
            holds the data.
          </p>
          <FadeContent blur duration={800}>
            <div className="rounded-2xl border border-line bg-white p-5">
              <img
                src="./architecture.png"
                alt="MarkBase architecture: extension, web dashboard and Android app syncing through a Cloudflare Worker and D1"
                className="mx-auto block h-auto w-full max-w-3xl"
              />
            </div>
          </FadeContent>
        </section>

        <section id="api" className="pt-28">
          <H2>An API you can read.</H2>
          <p className="mb-8 text-dim">
            Every authenticated route takes a bearer token. A few of them:
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-[15px]">
              <thead>
                <tr className="text-left text-sm text-dim">
                  <th className="py-2 pr-4 font-medium">Endpoint</th>
                  <th className="py-2 pr-4 font-medium">Method</th>
                  <th className="py-2 font-medium">What it does</th>
                </tr>
              </thead>
              <tbody>
                {endpoints.map(([e, m, d]) => (
                  <tr key={e} className="border-t border-line align-top">
                    <td className="whitespace-nowrap py-3 pr-4">
                      <code>{e}</code>
                    </td>
                    <td className="whitespace-nowrap py-3 pr-4">{m}</td>
                    <td className="py-3 text-dim">{d}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-5 text-dim">
            The full list, with trash, restore, move, folders, settings and
            files, is in the README.
          </p>
        </section>

        <section className="pt-28">
          <H2>Run your own.</H2>
          <p className="mb-8 max-w-xl text-dim">
            You need Node 20+, Python 3.11+ and the Wrangler CLI. The Flutter
            SDK is only for the Android app.
          </p>
          <div
            role="tablist"
            aria-label="Setup steps"
            className="mb-3 flex flex-wrap gap-2"
          >
            {Object.keys(setup).map((k) => (
              <button
                key={k}
                role="tab"
                aria-selected={tab === k}
                onClick={() => setTab(k)}
                className={`rounded-full border px-4 py-2 text-[15px] font-medium transition-colors ${tab === k ? "border-graphite bg-graphite text-white" : "border-line bg-card hover:border-ink"}`}
              >
                {k}
              </button>
            ))}
          </div>
          <pre className="overflow-x-auto rounded-2xl bg-graphite p-6 font-mono text-[14.5px] leading-7 text-[#e9e6de]">
            {setup[tab]}
          </pre>
        </section>

        <section className="py-28">
          <div className="rounded-3xl bg-graphite px-8 py-20 text-center text-[#f1eee6]">
            <h2 className="mx-auto mb-4 max-w-xl text-4xl font-semibold tracking-tight text-white md:text-5xl">
              Keep your reading yours.
            </h2>
            <p className="mx-auto mb-8 max-w-md text-[#b8b6ae]">
              MarkBase is open source. Deploy it to your own Cloudflare account
              and the data lives there.
            </p>
            <Magnet
              magnetStrength={0.3}
              padding={60}
              wrapperClassName="inline-block"
            >
              <StarBorder
                as="a"
                href={REPO}
                color="#f2b04b"
                backgroundColor="#d9901a"
                textColor="#1b1405"
                className="font-semibold"
              >
                View on GitHub
              </StarBorder>
            </Magnet>
          </div>
        </section>
      </main>

      <footer className="mx-auto flex max-w-6xl flex-wrap justify-between gap-3 px-6 pb-12 text-sm text-dim">
        <span>MarkBase by SpreadSheets600</span>
        <a href={`${REPO}/releases`} className="underline">
          Releases
        </a>
      </footer>
    </>
  );
}
