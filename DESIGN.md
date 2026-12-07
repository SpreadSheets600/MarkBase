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

Role names follow shadcn/ui, so web components and `shadcn_ui` in Flutter read the same variables.

| Token | Dark | Light | Use |
| --- | --- | --- | --- |
| `sidebar` | `#0f0f10` | `#f4f4f5` | Sidebar |
| `background` | `#141415` | `#fafafa` | Page background |
| `card` / `popover` | `#19191b` | `#ffffff` | Cards, menus, dialogs |
| `muted` / `secondary` / `accent` | `#232325` | `#f4f4f5` | Active row, hover, thumbnail fill |
| `border` | `#ededed` at 8% | `#171717` at 8% | Hairlines |
| `input` | `#ededed` at 14% | `#171717` at 14% | Control borders |
| `foreground` | `#ededed` | `#171717` | Primary text |
| `muted-foreground` | `#a1a1a6` | `#525252` | Secondary text |
| `subtle` | `#85858b` | `#737373` | Meta and captions only |
| `primary` | `#e3a64a` | `#b7791f` | Primary action, selection, the logo |
| `primary-foreground` | `#1c1405` | `#ffffff` | Text on primary (4.5:1 or better) |
| `destructive` / `success` | `#e5484d` / `#4cc38a` | `#dc2626` / `#16a34a` | Meaning only |

Amber `primary` covers a few percent of any screen.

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
- Active state is a `muted` fill, never a gradient or glow.

## Components

Web and popup use shadcn/ui components from `web/src/components/ui` (new-york style) and ObsidianUI's dashboard shell (`web/src/components/block`). Flutter uses the matching `shadcn_ui` widgets. Add a component with `npx shadcn add <name>` instead of hand-rolling one.

- **Bookmark card:** `card`, 16:10 thumbnail on `muted`. With no page image: the favicon.
- **Folder picker:** one command list with search and "Create", used by the add dialog, bulk move and the popup.
- **Counts:** quiet mono text.
- **Login:** one flat card. Logo, a plain sentence about the product, one button.

## Icons

Lucide only (Flutter uses the bundled Material rounded set where Lucide is unavailable), 16px, 1.5 stroke, `muted-foreground`. No emoji. Icons never get their own color; the logo is the one accent glyph.

## Motion

One curve `cubic-bezier(0.22, 1, 0.36, 1)`. 120 to 180ms for hover and toggles, 160 to 220ms for menus, 300 to 500ms for sheets. Only color, background, border, opacity and transform change. Nothing loops except a spinner or a live sync dot. Respect reduced motion.

## Accessibility

2px accent focus ring with offset on keyboard focus. `subtle` is for meta only. Icon-only buttons have labels. Selection is never color-only.

## Surfaces

| Concern | Web | Extension popup | Flutter |
| --- | --- | --- | --- |
| Tokens | `tokens.css` (`:root` / `.dark`) | Same bundle | `tokens.dart` via `MarkBaseTheme` |
| Layout | Dashboard shell: sidebar with folders, header actions | 380px: Save, Library, Settings tabs | Search, pills, bottom dock |
| Density | 36px rows | 36px rows | 44px touch rows |

## Capture

Android share, the extension context menu and `Alt+Shift+S` all save to the inbox folder (`Other bookmarks / Inbox` unless changed in Settings), shown as **Inbox** in the dashboard and the mobile pills. On Android the share is handled by a native receiver that saves in the background and shows a toast, so the app never opens.
