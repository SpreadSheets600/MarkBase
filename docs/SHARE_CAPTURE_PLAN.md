# Share-to-Save: Capture Plan

Goal: while scrolling social media (or anywhere), hit **Share → MarkBase** and the post is saved, enriched and
searchable without opening the app. Phone first, desktop via the extension and context menu.

## Decisions (confirmed)

- **Android only.** No iOS share extension, no PWA share target.
- **Share never opens the app.** A native `ShareActivity` posts to `/v1/bookmarks` in the background and shows a toast.
- **Silent save.** Share saves immediately to `Other bookmarks / Inbox` with an Undo snackbar. The folder path is nested under
  `Other bookmarks` because the extension maps a top-level unknown folder onto that root and would duplicate the row.
- **Free tier only, no card.** Cloudflare's [pricing page](https://www.cloudflare.com/plans.md) lists Workers AI at 10,000 Neurons/day free
  and Vectorize with a free allowance. I could not confirm whether R2 needs a card on file, so **R2 snapshots are skipped**.
  Queues are skipped too: enrichment runs inline during the save, which is fine because the phone does not wait on it.
  Workers AI tags/summary and Vectorize search stay as optional later steps (M4/M5), to be added only if they work on the free plan.
- **Shipped in issue #1:** URL canonicalization, server-side title/description/image/text fetch on every add, X post text via oEmbed.

## What already exists (verified in code)

- Android `ACTION_SEND text/plain` intent filter, `MainActivity.kt` → `markbase/share` channel → `_onShared` in
  `app/lib/screens/shell.dart` extracts the first URL and opens the "Save a link" sheet. **The phone half is ~70% done.**
- `POST /v1/bookmarks` (`sync.add_bookmark`) saves a URL into a folder, keyed by `folder + url`.
- `POST /v1/enrich` (`sync.enrich_one`) fetches the page and stores `og:image`, description and plain text in the bookmark.
- Notes table and `/v1/notes`. Extension has `background.js`, `capture.js` (Defuddle) and the popup.

## What is missing

1. Share currently opens a sheet and needs a tap to confirm. Goal is **zero-tap save**, with an undo toast.
2. Social posts often share **text + link** or only a short link (`x.com/.../status/123`, `t.co`, `vm.tiktok.com`).
   The OG scrape returns a login wall for most of them, so the saved item is an empty card.
3. No iOS share extension, no desktop capture path, no "Inbox" for unsorted captures.
4. Enrichment only runs when something calls `/v1/enrich`; nothing triggers it after a save.

## Design decision: a capture is a bookmark in an Inbox, not a new entity

Smallest complete change: save shared items as bookmarks in folder `Inbox` with `tags` like `shared,x.com`.
Everything downstream (sync, search, trash, move, all four surfaces) works unchanged. A shared text snippet with no
URL becomes a **note**. No schema change for the MVP. Revisit a `kind` column only if filtering by source gets slow or awkward.

## Architecture

```
Android share sheet ─┐
iOS share extension ─┤                      ┌─> Queue ─> Enricher (Worker)
Web Share Target PWA ┼─> POST /v1/capture ──┤            oEmbed / OG / fxtwitter / readability
Extension ctx menu ──┤   (auth, dedupe,     │            + Workers AI: tags, summary, embedding
Extension popup ─────┘    save to Inbox)    └─> D1 bookmark row (enriched_at = 0 → now)
```

`POST /v1/capture` accepts `{url?, text?, title?, source}`:

1. Extract the first URL from `text` if `url` is absent. No URL → save as a note.
2. Canonicalize: unwrap `t.co`/`vm.tiktok.com` redirects, strip `utm_*`, `fbclid`, `igshid`, `s=`.
3. Dedupe by canonical URL (existing `key_of(folder, url)`); a repeat share bumps `updated_at` instead of creating a copy.
4. Upsert into `Inbox`, return `200` immediately (target under 150 ms), enqueue enrichment.

## Enrichment pipeline (async, off the request path)

| Step | Source | Notes |
| --- | --- | --- |
| Unfurl | oEmbed first (X, YouTube, Reddit, TikTok, Bluesky, Mastodon publish it), then OG tags, then existing `_Page` scrape | oEmbed returns post text + author without a login wall |
| Post text | Store the post body in `content` so full-text search finds it | Already indexed by `/v1/search` |
| Auto-tag + 1-line summary | Workers AI (small instruct model) over `content` | Writes `tags`, `description` |
| Embedding | Workers AI embedding → Vectorize | Enables "that thread about SQLite" search |
| Snapshot | Fetch + readability → R2 as HTML/markdown | Survives deleted posts and link rot |

Trigger: Cloudflare Queues consumer (batch 10) instead of the manual `/v1/enrich` poll. Keep `/v1/enrich` as the backfill path.
Python Workers cannot call every binding the same way as JS, so if Queues/Vectorize bindings are awkward from Python,
put the enricher in a tiny JS worker bound to the same D1 and keep the API in Python. Verify this before committing to it.

## Per-surface workflow

**Android (finish it):** keep the existing intent filter. In `_onShared`, call
`library.capture(...)` directly and show a toast "Saved to Inbox · Undo" instead of the sheet. Keep the sheet behind a
Settings toggle ("Ask before saving"). Add `ACTION_PROCESS_TEXT` so selected text becomes a note. Optional: Direct Share
shortcut so MarkBase sits at the top of the share sheet.

**iOS:** Share Extension target (Swift, small) that POSTs to `/v1/capture` using a token in the shared App Group
keychain. Flutter cannot receive iOS shares without a native extension; budget a day for this.

**Web / desktop PWA:** add `share_target` to a web app manifest (`action: /share`, `method: POST`). Gives desktop Chrome/Edge
and Android Chrome a share entry with no extension.

**Extension:** `contextMenus` permission (not currently in `manifest.json`): "Save to MarkBase" on page, link and selection;
selection saves a note with the page URL as source. Keyboard command (`commands`) for save-current-tab. Helium is Chromium-based, so MV3 applies.

**Dashboard:** `Inbox` entry in the sidebar with unread count, "Move to…" triage with keyboard shortcuts, bulk tag.

## Automation and quality gates

- **CI (extend `ci.yml`):** worker unit tests for URL canonicalization and URL extraction (pure functions, table-driven),
  `ruff` on `api/`, `flutter analyze`, extension `node --check` already present.
- **Contract test:** one script that POSTs sample share payloads (X, Reddit, TikTok, plain text, tracking-laden URL) at a local `wrangler dev` and asserts the Inbox row.
- **Release:** existing tag-triggered `release.yml`; add the signed APK as a release asset.
- **Observability:** log capture source, enrich latency and failure reason (no URLs or content in logs) to Workers Analytics Engine.
- **Process:** each item below is a GitHub issue → branch → PR with `feat:`/`fix:` squash titles.

## Milestones

| # | Deliverable | Effort |
| - | --- | --- |
| M1 | Canonicalize + enrich-on-add (reuses `POST /v1/bookmarks`, no new endpoint) + Inbox; Android silent save with undo. **Done in #1** | 1 day |
| M2 | oEmbed unfurl: X and YouTube **done**; Bluesky/Reddit later | 1 day |
| M3 | Extension context menu + hotkey, dashboard Inbox. **Done** | 1 day |
| M4 | Queue-based enrichment, Workers AI tags and summary | 1-2 days |
| M5 | Embeddings + semantic search (Vectorize, if free) | 2 days |

## Risks

- Social sites block server-side fetches or change HTML; oEmbed is the stable path, scraping is best-effort. Fail soft: the bookmark is still saved.
- Auth token for a share extension must live in the OS keychain/App Group, never in the URL or logs.
- Workers AI/Vectorize/R2/Queues have free-tier limits; measure before promising "unlimited".
- `key_of(folder, url)` means the same URL in two folders is two rows; capture dedupe must check across folders, not only `Inbox`.
