# MarkBase Design System

Single source of truth for every surface: web dashboard, Chrome extension popup, Flutter app.
Extracted from `web/src/index.css` and the dashboard shell (`web/src/views/Shell.tsx`). If a value here
disagrees with a surface, the surface is wrong, so fix the surface or change this file first.

**Character:** dark-first, zinc neutrals, one violet accent, hairline borders, big radii, quiet motion.
Depth comes from borders and layered surfaces, not shadows or gradients.

## 1. Color tokens

| Token | Hex | Use |
| --- | --- | --- |
| `bg` | `#09090b` | App background, inputs, code blocks |
| `panel` | `#0b0b0e` | Sidebar and main content panels (the two floating rounded panes) |
| `surface` | `#0f0f12` | Cards, menus, popovers, dialogs |
| `elevated` | `#151519` | Chips, inline code, hover-lifted surfaces |
| `line` | `#1f1f26` | Default 1px border |
| `line-strong` | `#2b2b34` | Hover border, outline buttons, inputs, menus |
| `fg` | `#fafafa` | Primary text |
| `muted` | `#a1a1aa` | Secondary text, idle nav icons |
| `subtle` | `#6b6b76` | Captions, section labels, placeholders |
| `accent` | `#8b5cf6` | Primary action, selection, focus, drop targets |
| `accent-soft` | `#a78bfa` | Accent hover, links, focus ring |
| `danger` | `#f43f5e` | Destructive text and tints (`red-300` text on `red-500/10-15` fill) |

**Overlays instead of extra grays:** hover = `white/4%`, active nav = `white/7%`, count pill = `white/6%`,
accent tint = `accent/10-20%`, scrim = `black/60%`.

**Light theme** (Flutter only today, optional elsewhere): bg `#FBFBFC`, card `#FFFFFF`, border `#E7E7EA`,
ink `#141418`, primary `#7C3AED`, accent tint `#F3ECFF`. Dark is the canonical look.

## 2. Typography

- Sans: **Geist** (fallback `system-ui`). Mono: **Geist Mono**, used for counts, kbd hints and code.
- Flutter currently uses Inter. Switch to Geist (bundle the font) so mobile matches.
- Antialiased, `optimizeLegibility`.

| Role | Size / weight |
| --- | --- |
| Page title | 26px / 600, tracking-tight |
| Section heading | 17-20px / 600 |
| Nav item | 13.5px / 400 (folder rows 13px) |
| Card title | 14px / 500 |
| Body | 14px / 400 |
| Label / count / caption | 11-12px, `subtle` or `muted` |
| Section label (sidebar) | 11px / 500, `subtle`, no uppercase |

## 3. Shape, spacing, borders

- Radius scale: **lg 8** (buttons, nav rows) · **xl 12** (inputs, thumbnails, menu items) ·
  **2xl 16** (cards, the two main panels) · **3xl 24** (login card, dialogs) · full (pills, avatars).
- Borders are always 1px `line`. Selected or hovered becomes `line-strong`. Selected card = `accent` border + 2px `accent/40%` ring.
- Layout shell: 8px outer gap, two floating panes (sidebar 248px + content), both `panel` fill, `line` border, 16px radius.
- Content column: max 1400px, padding 16 (mobile) / 32 (desktop), 24 vertical.
- Spacing rhythm is a 4px grid. Common steps: 8, 10, 12, 16, 24.
- Control heights: button 36 (sm 32), nav row 36, folder row 32, header 56, search field 36. Touch targets on mobile and extension: at least 44.

## 4. Components

**Button.** Variants: `default` (fg fill, bg text) · `accent` (violet fill, white text) · `outline`
(line-strong border, transparent) · `ghost` (muted text, white/5% hover). 8px radius, 14px/500, icon 16px with 8px gap, disabled 40% opacity.

**Bookmark card.** `surface`, 16px radius, 8px padding, `line` border. 16:10 thumbnail with 12px radius and
its own `line` border, then title row (14px/500, link icon, kebab menu), then folder caption (11px `subtle`).
Hover reveals a 24px checkbox top-left (black/50% + blur). Cards are draggable onto folders and Trash.

**Nav row.** 36px, 10px side padding, icon 16px, label 13.5px `muted`. Active = `fg` text on a `white/7%` pill that
animates between rows (spring 500/40). Drop target: `accent/20%` fill + 1px accent ring. Trash drop target uses danger tint.

**Search field.** 36px, 12px radius, `bg` fill, `line` border, `subtle` text, `Ctrl K` kbd chip on the right. Opens the command palette.

**Menus / popovers.** `surface`, `line-strong` border, 12px radius, 6px padding, `shadow-2xl black/60`. Items 12px radius with 16px icon.

**Dialog.** 24px radius, `surface/80` + backdrop blur, `line-strong` border.

**Toast.** Short sentence, no punctuation drama ("Link copied").

**Empty state.** One 16px icon in an `elevated` rounded square, one line of `muted` copy, one action button.

**Thumbnail.** 16:10, 12px radius, `line` border. Fill is a hue-tinted gradient (hue hashed from the host) with the favicon in a 40px rounded tile and the host in mono below. Used identically on web and Flutter.

**Workspace card.** `surface`, 1px `line`, 16px radius, 10px padding: 38px gradient logo tile (violet to indigo, soft violet glow), 15px/600 name, 12px `muted` subtitle. Top of the sidebar, the popup and the Flutter library.

**Segmented nav / pill filter.** `surface` container, 12px radius, 4px padding; active item gets a `white/7%` rounded fill (animated between items on web and the popup). Flutter filter pills use the same fill with a mono count.

**Login (hero) only:** Aurora backdrop, dot pattern masked radially, border-beam card, shimmer button, favicon marquee.
These "magic" effects are reserved for the login and onboarding screens. Never use them in working views.

## 5. Iconography

Lucide only (Flutter: `lucide_icons`). 16px in UI, 14px inline, 1.5-2px stroke. No emojis anywhere. Folder glyphs come from `FolderIcon`.
Favicons via the API's `/v1/favicon` proxy, falling back to a hue-hashed letter tile (`HUES` in `components`).

## 6. Motion

- Springs for layout (stiffness 420-500, damping 38-40). 150ms color transitions on hover.
- Drawer slide-in 280px, fade scrim. `BlurFade` for entrance on hero screens only.
- Respect `prefers-reduced-motion` / platform "reduce animations": drop to opacity-only.

## 7. Accessibility

- Focus ring: 2px `accent-soft`, 2px offset, always visible on keyboard focus.
- Text contrast: `muted` on `bg` is 7.6:1, `subtle` on `bg` is about 3.9:1, so use `subtle` only for non-essential captions at 11px+ and never for actions.
- Icon-only buttons need `aria-label` (Flutter: `Semantics`/tooltip).
- Selection state is never color-only: the checkbox shows a check mark.

## 8. Per-surface mapping

| Concern | Web (Tailwind v4) | Extension popup | Flutter |
| --- | --- | --- | --- |
| Tokens | `@theme` in `index.css` | Same build, `popup.html` entry shares `index.css` | `MarkBaseTheme` in `app/lib/theme.dart` |
| Layout | Two floating panes | 380px: workspace card, pill tabs, one floating `panel` | Workspace card, search, pill filters, bottom dock |
| Cards | `BookmarkCard` grid / row list | Row list only | Card list, 2 columns on tablets |
| Density | 36px rows | 36px rows | 44px rows (touch) |
| Capture entry | `New bookmark` button, `Ctrl K` | Save-current-tab button, context menu | Android/iOS share sheet |

Mobile rules: bottom dock replaces the sidebar, sheets replace dialogs (24px top radius), pull-to-refresh replaces any sync button.

## 9. Known drift

Open:

1. ~~Flutter font is Inter~~ Fixed: Flutter now uses Geist via `google_fonts` 9.
2. Web has no light theme, Flutter has one. Decide: drop it in Flutter or add it to web via `@theme` variables.
3. Accent differs by theme (`#7C3AED` light, `#8B5CF6` dark). Intentional for contrast; keep.
4. `web/src/components/ui/button.tsx` is lowercase while other component files are PascalCase.

Fixed: `panel` is now the `--color-panel` token (was a hardcoded hex in `Shell.tsx`); stale `#08080B` comment in `theme.dart`.

## 10. Capture entry points

Share (Android), context menu and `Alt+Shift+S` (extension) all save to the folder `Other bookmarks / Inbox`, shown as **Inbox** in the dashboard sidebar with the `Inbox` Lucide icon.
