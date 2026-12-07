# MarkBase Plan

Goal: one place to save anything, find it again from any device, and a reason to open it every day.

Rules for all work below:

- Each phase is a GitHub issue. Work happens on a branch, lands through a PR that references the issue, and is built and released by CI, not locally.
- Logic lives in the API. Web, popup and Flutter app stay thin clients.
- A feature is not done until the parity table at the bottom is updated for every surface.

## Phase 1: Search and cross-device history (server first)

- D1 FTS5 index over bookmarks, notes and pages: ranking, prefix match, highlighted snippets.
- `visits` table (url, device, visited_at, dwell_sec) next to `pages`; `device` registered per client.
- History retention becomes a setting instead of the fixed 60 days; list is paginated instead of capped at 200.
- `/v1/search` accepts filters: `in:`, `device:`, `tag:`, `before:`, `after:`.
- Per-domain exclude list and a pause switch, enforced on the server as well as in the extension.

## Phase 2: Save more kinds of things

- Text snippets and highlights (extension context menu, app share sheet).
- Images, screenshots and small PDFs stored in Workers KV (no card needed), downscaled to WebP on the client. Storage sits behind one interface so R2 can replace it later.
- Reader copy: keep the extracted article text so a page survives link rot.
- Quick capture box that detects URL, text or image from a paste or drop.
- Notes can link to bookmarks and other notes with `[[...]]`.

## Phase 3: Flutter app parity and mobile usability

- Trash and restore, multi-select with a bottom action bar, grid/list toggle.
- Search screen with filter chips (Bookmarks, Notes, History, Device) backed by Phase 1.
- Long-press action sheet (Edit, Move to..., Open, Share, Copy, Delete) replacing the desktop-style menu.
- Swipe gestures with an undo snackbar.
- Offline: library in SQLite, queued edits, a small sync-state indicator, instant open.
- One-tap capture: home-screen shortcut, quick-settings tile, widget (paste link, add note).
- Haptics, 48dp touch targets, restore scroll position per tab.

## Phase 4: Reasons to open it daily

- "Today" view: resurfaced old saves, unread queue, what you read on other devices.
- Reading queue: unread/read state, reading-time estimate, Read later lane.
- Auto-tags and suggested collections from page content; duplicate and dead-link detection.
- Weekly stats: reading by topic and device.
- Optional weekly digest.

## Phase 5: Web and popup polish

- One palette (`Cmd+K`) for bookmarks, notes, history and actions.
- Keyboard-first: `/` search, `j/k` move, `x` select, `e` edit, undo for every action.
- Skeleton loaders, optimistic updates everywhere, honest empty and error states.
- Drag and drop anything onto the dashboard to save it.
- Light/dark/auto and a density setting.
- Screenshot audit of every screen before starting, to list concrete rough edges.

## Phase 6: Parity and quality guardrails

- Parity table below is the source of truth; PRs that change a surface update it.
- API tests for search, visits and storage; one end-to-end smoke test per surface in CI.

## Parity table

Status: yes, no, n/a. Update in the same PR as the feature.

| Feature | API | Web | Popup | Flutter |
| --- | --- | --- | --- | --- |
| Bookmark CRUD and edit | yes | yes | save, move, trash (no edit) | yes |
| Notes | yes | yes | quick note | yes |
| History list | yes | yes | no | yes |
| Trash and restore | yes | yes | trash only | yes |
| Multi-select and bulk actions | n/a | yes | n/a | yes |
| Grid/list toggle | n/a | yes | n/a | yes |
| Command palette / search | yes | yes | partial | no |
| Move between collections | yes | yes (drag) | yes (Move to…) | yes (Move to…) |
| Rename and delete collections | yes | yes | n/a | yes |
| Configurable inbox folder | yes | yes | yes | yes |
| Cross-device history search | yes | yes | no | partial |
| Snippets, images, files | yes | yes | partial | no |
| Offline cache and queue | n/a | n/a | n/a | partial (cached library, no edit queue) |
| Today / resurfacing / reading queue | yes | yes | no | no |

## Open decisions

- Storage: KV now; move to R2 only if a card is added.
- Android cannot read browser history, so mobile history comes from share-sheet saves and an optional read-later path.
