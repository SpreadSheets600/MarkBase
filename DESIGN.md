# MarkBase Design System

One look for the dashboard, the extension popup and the Android app. Tokens live in
`design/tokens.json`; `node scripts/tokens.mjs` generates `web/src/tokens.css` and
`app/lib/tokens.dart` from it. Change a color there, regenerate, and all three follow.

The approach follows [unslop](https://heydamir.design/unslop) by Damir Sokolovsky (CC BY 4.0):
quiet chrome, one accent used rarely, richness only in the content.

## Direction

- **Product:** private sync of bookmarks, notes and reading history between one person's browsers and phone.
- **Character:** quiet, exact, a little archival.
- **World:** a reading desk with index cards. Paper and graphite.
- **Moment:** the bookmark card, carrying a real page image or favicon. Everything around it stays plain.
- **Signature:** the bookmark ribbon. It is the logo (flat, amber, no tile) and nothing else.

## Color

Graphite neutrals for every surface, three text roles, one amber accent. No hue gradients, glows, colored shadows or blobs.

| Token | Dark | Light (app only) | Use |
| --- | --- | --- | --- |
| `panel` | `#0f0f10` | `#f4f4f5` | Sidebar, popup panels |
| `bg` | `#141415` | `#fafafa` | Page background |
| `surface` | `#19191b` | `#ffffff` | Cards, menus, dialogs |
| `elevated` | `#232325` | `#f4f4f5` | Active row, inputs, thumbnail fill |
| `line` | `#ededed` at 8% | `#171717` at 8% | Hairlines |
| `line-strong` | `#ededed` at 14% | `#171717` at 14% | Hover and control borders |
| `fg` | `#ededed` | `#171717` | Primary text |
| `muted` | `#a1a1a6` | `#525252` | Secondary text |
| `subtle` | `#85858b` | `#737373` | Meta and captions only |
| `accent` | `#e3a64a` | `#b7791f` | Primary action, selection, the logo |
| `on-accent` | `#1c1405` | `#ffffff` | Text on the accent (4.5:1 or better) |
| `danger` / `success` | `#e5484d` / `#4cc38a` | `#dc2626` / `#16a34a` | Meaning only |

The accent covers a few percent of any screen. Primary on dark can also be the off-white `fg` with dark text.

## Type

Geist for the interface, Geist Mono for counts, hostnames and keycaps. Weights 400 and 500 only.
Sentence case everywhere, no uppercase tracked labels, no negative tracking on small text, tabular numbers for figures.

| Role | Size |
| --- | --- |
| Page title | 28 / 500 |
| Nav item, body | 14 |
| Card title | 14 / 500 |
| Caption, count, label | 12 |

## Space, shape, depth

- 4px grid. Same thing, same size: nav rows 36, folder rows 32, header 56, buttons 36 (44 on touch), inputs 36 on web and 48 on mobile.
- Nested radius: panel 16, card 16 holding an 8px thumbnail inside 8px padding, controls 8 to 10, keycap 4.
- Dark depth comes from surface steps and 1px hairlines. Only menus and the mobile dock float, with a plain soft shadow.
- Active state is an `elevated` fill, never a gradient or glow.

## Components

- **Workspace card:** `surface`, hairline, 16px radius, flat amber ribbon, name, quiet subtitle. Top of the sidebar, popup and mobile library.
- **Bookmark card:** `surface`, 16px radius, 16:10 thumbnail on `elevated` with a hairline. With no page image: favicon, then the hostname in mono and `subtle`.
- **Folder:** flat shape, `elevated` back and `surface` front, hairline stroke. No per-folder colors.
- **Counts:** quiet mono text, no pills.
- **Nav / pill filter:** active item gets the `elevated` fill. The popup tabs and the mobile All/Inbox pills use the same fill.
- **Buttons:** `default` off-white with dark text, `accent` amber with `on-accent` text, `outline` hairline, `ghost`.
- **Login:** one flat card. Logo, a plain sentence about the product, one button.

## Icons

Lucide only (Flutter uses the bundled Material rounded set where Lucide is unavailable), 16px, 1.5 stroke, `muted`. No emoji. Icons never get their own color; the logo is the one accent glyph.

## Motion

One curve `cubic-bezier(0.22, 1, 0.36, 1)`. 120 to 180ms for hover and toggles, 160 to 220ms for menus, 300 to 500ms for sheets. Only color, background, border, opacity and transform change. Nothing loops except a spinner or a live sync dot. Respect reduced motion.

## Accessibility

2px accent focus ring with offset on keyboard focus. `subtle` is for meta only. Icon-only buttons have labels. Selection is never color-only.

## Surfaces

| Concern | Web | Extension popup | Flutter |
| --- | --- | --- | --- |
| Tokens | `tokens.css` via `@theme` | Same bundle | `tokens.dart` via `MarkBaseTheme` |
| Layout | Two floating panes | 380px: workspace card, pill tabs, one panel | Workspace card, search, pills, bottom dock |
| Density | 36px rows | 36px rows | 44px touch rows |

## Capture

Android share, the extension context menu and `Alt+Shift+S` all save to `Other bookmarks / Inbox`, shown as **Inbox** in the dashboard and the mobile pills. On Android the share is handled by a native receiver that saves in the background and shows a toast, so the app never opens.
