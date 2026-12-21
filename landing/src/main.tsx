import screenImage from "./screen.webp";
import { createRoot } from "react-dom/client";
import { useState } from "react";
import { Library as Logo, ArrowUpRight } from "lucide-react";
import "@fontsource-variable/geist";
import "./site.css";
const repo = "https://github.com/SpreadSheets600/MarkBase";
const download = "https://markbase-api.spreadsheets600.workers.dev/";
function Action() {
  return (
    <a className="action" href={download}>
      Open dashboard
      <ArrowUpRight size={18} />
    </a>
  );
}
function Site() {
  const [filter, set] = useState("All");
  const books = [
    ["The shape of sound", "Music", "Sound"],
    ["Bauhaus studies", "Design", "Form"],
    ["Mountain routes", "Travel", "Alps"],
    ["Letterforms", "Design", "Aa"],
    ["City walks", "Travel", "Tokyo"],
    ["Radio archive", "Music", "FM"],
  ];
  return (
    <>
      <header>
        <strong>
          <Logo aria-hidden="true" size={29} />
          MarkBase
        </strong>
        <a href={repo}>
          GitHub <ArrowUpRight size={16} />
        </a>
      </header>
      <main>
        <section className="lead">
          <h1>Worth keeping.</h1>
          <div>
            <p>
              One library for the links, notes and reading history you collect
              across browsers and Android.
            </p>
            <Action />
          </div>
        </section>
        <section className="library">
          <div className="filters">
            <strong>Sample library</strong>
            {["All", "Design", "Travel", "Music"].map((f) => (
              <button
                key={f}
                aria-pressed={filter === f}
                onClick={() => set(f)}
              >
                {f}
              </button>
            ))}
          </div>
          <div className="shelf" aria-live="polite">
            {books.map(([name, category, cover], i) =>
              filter === "All" || category === filter ? (
                <article key={cover}>
                  <div className={"cover c" + i}>
                    <b>{cover}</b>
                    <i />
                  </div>
                  <strong>{name}</strong>
                  <small>{category}</small>
                </article>
              ) : null,
            )}
          </div>
        </section>
        <section className="capture">
          <h2>Inside the dashboard</h2>
          <figure>
            <div>
              <a target="_blank" rel="noopener" href={screenImage}>
                <img
                  loading="lazy"
                  src={screenImage}
                  alt="MarkBase showing nine sample bookmarks in list view alongside folders"
                />
              </a>
            </div>
            <figcaption>
              The web dashboard in list view with sample bookmarks. Open the
              image for full size.
            </figcaption>
          </figure>
        </section>
        <section className="split">
          <h2>
            Start on your phone.
            <br />
            Finish at your desk.
          </h2>
          <p>
            Send a link from the Android share sheet. Open your dashboard later
            or find it in the browser extension. Changes to your folders sync
            both ways.
          </p>
        </section>
        <section className="split">
          <h2>Search inside a page.</h2>
          <div className="copy">
            <p>
              Look up a phrase from a saved article. Narrow the search by
              device, tag or date when you remember where you read it.
            </p>
            <p>
              Host the API on your own Cloudflare Worker with a D1 database.
            </p>
            <a href={repo}>Self-hosting instructions ↗</a>
          </div>
        </section>
      </main>
      <footer>
        <a href={repo}>MarkBase on GitHub</a>
        <Action />
      </footer>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<Site />);
