# DueTrack UI Style Demo

Static HTML demo for the DueTrack product. No backend, no database, no build step, no CDN and no network requests. Open `index.html` directly in a browser (the `file://` protocol works).

## Three genuinely different styles

| Style | File | Reference | Desktop shell |
| --- | --- | --- | --- |
| A — Neutral SaaS + Dark | `style-a-neutral.html` | Linear / GitHub | Left sidebar, restrained cards, in-page Light / Dark / System theme switch |
| B — Material Workspace | `style-b-material.html` | Material Design / MUI | Top app bar, slide-out navigation drawer, FAB, DataGrid, layered cards |
| C — Enterprise Console | `style-c-darkops.html` | vue-element-admin / RuoYi / Ant Design Pro (`side`) | Dark left sidebar with the full three-level tree, Navbar with breadcrumb and closable page tabs, search form + ProTable-style grid and pagination |

The styles no longer differ only by colours: on the desktop each has its own DOM shell, components, density and interaction model. They still share the same page list, fields, sample data, dictionary and three-level menu tree. File names are kept for compatibility even though C is no longer a dark theme — the former "Dark Ops" palette is now A's dark theme.

| Dimension | A — Neutral SaaS | B — Material Workspace | C — Enterprise Console |
| --- | --- | --- | --- |
| Skeleton | Left sidebar + content | Top app bar + temporary drawer | Dark left sidebar + Navbar + page tabs + content |
| Components | Light cards, badges, timeline | Large-radius cards, DataGrid with pager, FAB, right-side sheet | Full three-level tree, breadcrumb, closable tabs, search form, ProTable-style grid with pager |
| Density | Medium, generous spacing | Loose, large type, large tap targets | High, small type, 32 px rows, monospace numerics |
| Interaction | Sidebar tree + dropdowns | Drawer navigation + FAB quick create + side sheet | Sidebar tree + page tabs + search / reset + inline actions + bulk toolbar |

Only the desktop shells are reworked in this pass. C's desktop shell follows the mainstream Chinese admin layout (`side`): a dark left sidebar with the complete three-level tree, a top Navbar with breadcrumb and closable page tabs, and ProTable-style list pages. In Mobile Web, A uses its own prototype (see below) and B/C fall back to the shared legacy layout.

## 3 styles × 2 viewports × 2 languages = 12 combinations

On any style page, use the top bar to switch:

- **Language dropdown** — currently `English` and `简体中文`. Every label, status, date format, notification and error message is localized; English is the default and fallback. The dropdown is generated from a locale registry (`DT_LOCALES`), so it can hold any number of locales. `DT_PLANNED_LOCALES` lists 11 additional country languages (German, French, Spanish, Portuguese (Brazil), Italian, Dutch, Russian, Japanese, Korean, Arabic, Hindi) and shows them as disabled options under a "More languages (planned)" group.
- **Auto / Web / Mobile** — `Auto` follows the real browser width (< 640 px switches to the Mobile Web layout); `Web` and `Mobile` force a layout. Forcing Mobile on a wide screen renders a 392 px phone frame so both viewports can be compared side by side.
- **A / B / C** — switch between the three styles. Language and viewport choices are remembered in `localStorage`.
- **Theme (style A only)** — `Light` / `Dark` / `System` dropdown in the A top bar. It does not reload the page; it toggles a `theme-light` / `theme-dark` class on `document.documentElement`, which swaps one set of semantic CSS tokens. The choice is stored in `dt.theme`, and `System` follows `prefers-color-scheme`.
- **Workspace switch** — toggles between `Northwind Ops` (`America/New_York`, `en`, `MM/DD/YYYY`) and `示例团队` (`Asia/Shanghai`, `zh-CN`, `YYYY-MM-DD`) to demonstrate timezone and locale differences.

On the desktop, A uses a sidebar, B an app bar with a temporary drawer, and C a dark left sidebar with a top Navbar and closable page tabs. In Mobile Web, A uses its own prototype (below) while B/C fall back to the shared legacy layout (bottom tab bar, "More" drawer, single-column forms, card lists). Crossing the 640 px breakpoint re-renders the correct shell.

## Multi-level navigation

The menu is a three-level collapsible tree: **group → parent → leaf**. Groups and parents are toggled independently; `Expand all` / `Collapse all` controls sit above the tree, and the expanded state is stored in `localStorage` (`dt.open`). Navigating to a page automatically expands the group and parent that contain it. Style A shows the tree in its sidebar (and in the Mobile Web drawer), B inside its temporary navigation drawer, and C in a dark sidebar that always renders the complete tree. C also shows the real `module / parent / current page` breadcrumb in its Navbar and keeps visited pages as closable tabs. All three resolve to the same 21 leaf pages.

| Level | Example | Behaviour |
| --- | --- | --- |
| 1 — group | Item records, Organization, Data, Administration | Collapsible section |
| 2 — parent | Item records → Items, Configuration, Schedules | Collapsible sub-menu |
| 3 — leaf | Items → All items, New item, Archive | Navigates to a page |

The tree is a demo-level view of the menu hierarchy in `docs/DueTrack-FSD-v1.0.md` section 1.

## Style A — Mobile Web prototype

Only the **Mobile Web view of style A** uses this prototype; the desktop shells are described above and B/C Mobile Web keeps the shared legacy layout. The JavaScript branches on `state.style === 'a'` plus the `vp-mobile` class, and every new CSS rule is scoped with `body[data-style="a"].vp-mobile`. Its hard-coded colours were replaced with semantic tokens so A's dark theme also renders correctly in Mobile Web; the theme control itself currently lives in the A desktop top bar.

- **Top bar** — ☰ (navigation), page title, notifications and ⚙ (display settings). Workspace, language, viewport and style switching move into a bottom sheet instead of being crammed into one row.
- **Navigation drawer** — full-height panel with grouped cards, 44 px+ tap targets, `+ / −` expanders, active-page highlight and `Expand all` / `Collapse all`. It renders the same three-level tree.
- **Content** — tables become rich cards with status/risk badges, a title and up to four labelled fields taken from the original columns, instead of dropping most of them. Cards, stats, tabs, forms and notifications get mobile-specific spacing and type.
- **Bottom bar and frame** — five tabs (4 sections + More) with an active indicator, badge counts and safe-area padding; the forced-Mobile 392 px frame gets a device-like border.

To review it: open `style-a-neutral.html`, click `Mobile` in the desktop top bar (or narrow the browser below 640 px). In Mobile Web, ⚙ opens the display settings sheet. After the prototype is approved it can be promoted to styles B and C.

## Adding a new locale

No UI change is needed — the dropdown, fallback and `document.documentElement.lang` all read from the registry:

```js
window.DT_ADD_LOCALE('ja-JP', japaneseDictionary, {
  label: 'Japanese', native: '日本語', region: 'Japan'
});
```

`DT_ADD_LOCALE` registers the dictionary in `DT_I18N`, removes the code from `DT_PLANNED_LOCALES` and appends it to `DT_LOCALES`; the option becomes selectable on the next render. Missing keys fall back to English. The same contract maps to the production design in `docs/DueTrack-SDD-v1.0.md` section 3.9 (Spring `MessageSource` + react-i18next).

## Pages included

Dashboard (six stat cards, overdue-first to-dos, department distribution, recent notifications), Items list (filters, sorting, status and risk badges), Item detail (dual dates, responsibility, reminder plans, attachments, activity timeline, processing actions), New item (six built-in templates, five form sections, auto-calculated action deadline), Recurring templates and occurrences, Notifications (seven types including reminder delivery failure), My work, **User management**, **Department management**, **Roles & permissions** (permission matrix), **Member management**, Responsibility handover, CSV import (with localized error report), CSV export (stable machine column names), Workspace / security / audit settings, Account preferences, Sign-in page, **Categories & tags**, **Archive & recycle bin**, **Reminder rules & plans**, and P1 placeholders.

## Files

```
demo/
├── index.html                 # style selector + language dropdown
├── style-a-neutral.html       # style A + in-page theme (head script avoids first-paint flash)
├── style-b-material.html      # style B
├── style-c-darkops.html       # style C — Enterprise Console (file name kept)
├── assets/
│   ├── demo.css               # shared base + A light/dark tokens + three desktop shells + A mobile prototype
│   ├── demo.js                # rendering, three desktop shells, theme/locale/viewport switching, menu tree, events
│   ├── i18n.js                # dictionaries + DT_LOCALES / DT_PLANNED_LOCALES / DT_ADD_LOCALE
│   └── data.js                # shared fictional sample data (single source)
└── README.md
```

## Notes

- All data is fictional (`@example.com` addresses, sample companies, sample certificates). No real files are uploaded or downloaded; CSV downloads and actions are simulated with toasts.
- The dictionary uses semantic keys (`<namespace>.<domain>.<semanticKey>`) and falls back to English for missing keys. The production system follows `docs/DueTrack-FSD-v1.0.md` section 7 and `docs/DueTrack-SDD-v1.0.md` section 3.9.
- Theme switching follows shadcn/ui's official approach (`https://ui.shadcn.com/docs/dark-mode/vite` and `https://ui.shadcn.com/docs/theming`): a root-element class, one set of semantic CSS tokens with light/dark values, `localStorage` persistence and `prefers-color-scheme` for `System`. The head script in `style-a-neutral.html` that applies the class before first paint is a static-page addition, not copied from those docs.
- C follows the mainstream Chinese admin layout used by vue-element-admin and RuoYi: a dark left sidebar with the complete multi-level tree, a Navbar with breadcrumb and closable tabs, and ProTable-style list pages (search form + toolbar + grid + pager). Ant Design Pro's `side` layout belongs to the same family. Only layout and information architecture are borrowed — no Ant Design, Element Plus, Arco or Umi components, packages or build step are used.
- Design basis: `docs/DueTrack-PRD-v1.0.md`, `docs/DueTrack-FSD-v1.0.md` (menus, functions, fields), `docs/DueTrack-PDD-v1.0.md` (pages, styles, Web/Mobile), `docs/DueTrack-SDD-v1.0.md` (technical constraints).
