# UXMS Builder

Builder turns a design system into pages. It runs on its own port (6030), separate from the Studio
Storybook, and is linked to the design system it builds with:

- **The design system owns values.** Colors, type, spacing, corners, elevation and motion are changed in
  Studio. Builder never stores them; a value changed in Studio restyles Builder immediately.
- **Builder owns structure.** It builds components, sections and pages from the system's own
  primitives, components and recipes.
- **Builder publishes back.** The library (components and sections) goes into the system, where Studio
  lists it under 5 Patterns; the site publishes the pages. Every publish is a numbered version.

```sh
npm run run:builder       # Studio (6006), the config server (6010) and Builder (6030) together, in the background
npm run run:builder -- stop
npm run builder           # Builder only: http://127.0.0.1:6030 (prepares packages first)
npm run config-server     # the link to Studio: live values, team saves and publishing (port 6010)
```

`run:builder` restarts only those three servers, leaves the others running and writes logs to
`.artifacts/run-all/`. Its config server does not commit saves to Git; use `npm run config-server` for that.

Without the config server Builder works on this device only (the status shows **Local** or **Offline**).

## Building blocks

| Item | What it is | How uses change it |
| --- | --- | --- |
| Component | A reusable element built from design-system primitives and components (Plan card, Feature card, Action group). Its inside is private. | Through its **API**: exposed properties, slots and variants. |
| Section | A page block (Hero, Pricing, FAQ). | Exposed properties, plus any text or value inside, for one page only. |
| Page | Sections and components in a layout, with a path (`/pricing`). | Directly. |

Uses are linked: they store only what they change, so editing a master updates every page.

### The component API

Open a master (**Library** › pencil, or **Edit master** on a use). Then:

- **Properties**: select an element and open the inspector's **Expose** tab. It lists the element's
  values grouped like its Controls (text, link, any registry property such as a button's variant, and
  **Shown**); turn one on to add a property every use can set. Several values can share one property.
  Rename properties in the master's inspector (select nothing).
- **Slots**: select a container (stack, grid, card) and turn on a region under **Expose › Slots**. Each
  use can drop its own content there; the master's content shows until it does. Slots accept what the
  region accepts.
- **Variants**: named sets of property values (Highlighted, Single action). A use picks a variant, then
  changes any property on top.

Choose **Component** or **Section** as the item's type in the same inspector.

## Pages in seconds

- **Pages › New page › Template**: Landing, Product, Pricing, About, Contact, Sign in, Dashboard. Each
  template is made of linked sections and sets its own hero copy through the Hero's properties.
- **Pages › New page › Sections**: tick sections in the library; Header and Footer sections go to the
  layout's header and footer.
- **Add**: laid out like the Studio sidebar. **Builder** holds Text and Layout; **Studio** has the same
  levels, groups and names as the Studio Storybook (2 Primitives › Actions › Button, 3 Composites ›
  Display › Card › Feature card …), with your library under **5 Patterns**. Search with **Find
  components**; click or press Enter to insert at the selection, or drag onto the canvas.

The starter workspace has 5 components, 12 sections and a three-page site (Home, Pricing, Contact).

## Controls

A selected design-system component shows the same Controls as its Studio Playground: the same fields,
labels, groups, order, options, segments and design values, rendered by the Studio's own inspector.
The inspector tabs are:

| Tab | Shows |
| --- | --- |
| **Controls** | The component's Studio Controls (a Text element: Typography and Accessibility). |
| **Content** | Its text and link; on a use of a Builder component, the properties and slots of its API. |
| **Layer** | Layer name and Hide on desktop, tablet or mobile. |
| **Expose** | In a component master: which values each use can set. |
| **Docs** | The Studio's Documentation panel for the element, read-only: Summary, Usage, Accessibility and Implementation notes, including text edited in Studio, and its properties. **Studio docs** opens the component's Docs page and **Edit in Studio** its Playground with the Documentation panel, where the text is edited for everyone. Builder text, components and sections get a short documentation of their own. |

Studio-only preview fields (state preview, comparison examples) are not shown, because a page stores
real values only; select a nested element on the canvas or in Layers instead of the Studio's Element
menu. Unedited fields show the real value with trailing
**Auto** (the design system decides) or **Inherit** (a master or section decides); choosing that value,
or reset, removes it from the edited layer. Menus with more than six options can be searched, short
option sets are segments, and booleans are switches.

**Layers** follows the selection: selecting an element on the canvas (or anywhere else) opens the
collapsed rows around it and scrolls its row into view. Rows collapsed afterwards stay collapsed.

Right-click a layer (or press Shift+F10 on it) for its actions: **Copy**, **Cut**, **Paste**,
**Duplicate**, **Move up**, **Move down**, **Select parent**, **Edit the master** or **Detach** on a
linked use, **Save as a component or section** and **Delete**. Actions that do not apply stay listed,
disabled, with the reason on hover. The same keys work on the selected layer from Layers or the canvas:

| Keys | Action |
| --- | --- |
| ⌘C / ⌘X / ⌘V | Copy, cut, paste. Paste lands right after the copied layer while it is selected, otherwise inside the selection when it accepts the layer, else after it (the same place **Add** inserts). |
| ⌘D | Duplicate |
| ⌫ | Delete |
| ⌘Z / ⇧⌘Z | Undo, redo |

Copying an element inside a linked section copies it with that page's values, as a layer of its own;
cutting, duplicating or deleting it needs the master. Paste works across pages and masters of the same
design system, and refuses a use that would make a master contain itself. Text you selected keeps the
browser's own copy.

On a linked section, **Controls** shows the controls of the component it is made of, for that page
only (a Hero shows its Marketing section, including its background). A section made of several
elements, such as the starter Site header and Site footer, has no design of its own: its Controls tab
lists those elements to pick one, and **Edit master** changes every page. Inside a section a page can
also give text another style, color, alignment or element; structure and recipes stay the master's. A
Builder component's use is set through its properties under Content only, since its inside is private.

## Help on hover

Buttons, tabs, fields and menu options show their name or description in a tooltip after a short
hover, and at once when they get keyboard focus. A tooltip stays while the pointer is on the element or
on the tooltip, so long descriptions can be read; Escape or a click closes it, and that Escape does
nothing else. Items in **Add** show a documentation card: where the component sits in the Studio, its
status, what it is for and what it is built from. Tooltips open beside the panel they describe (right
of the left panel, left of the inspector, below the top bar); the canvas selection toolbar has them too.

## Images and videos

Image and video fields show a preview and the file name, and offer **Upload**, **Library** (files
already uploaded for this system), **Remove** and a link field for a web address or site path.
Dropping a file on a field uploads it; dropping an image or video from the computer onto the canvas
inserts a **Media** element showing it.

| Component | Fields |
| --- | --- |
| Media | **Content**: Image, Alternative text, Video. With a video: **Playback** (Controls: the viewer starts it; Ambient: muted loop with a pause button) and, for Controls, **Captions** (WebVTT). The image is the video's poster and fallback. |
| Card, News card, Product card | **Content**: Image, Alternative text, Video (an ambient loop with a pause button; on a Card with Overlay placement the image or video is the card's background). |
| Marketing section (Hero and the other page sections built on it) | **Appearance**: **Background** (None, Image, Video), Background image, Background video and **Scrim** (40–90%, default 60%). The content switches to light on-media text and dark-mode components over the scrim. |

Ambient and background videos do not start when motion is reduced (Studio's motion setting or the
system preference); the viewer can start them. Validation warns about a video without a name, a
background without its file, a background video without a poster image and a scrim under 60%.

Uploads need the config server; without it the fields take links only. Accepted files: PNG, JPEG, GIF,
WebP and AVIF images up to 10 MB, MP4 and WebM videos up to 50 MB and WebVTT captions up to 1 MB. The
server checks each file's contents, refuses SVG and HTML, and stores identical files once. Pages store
an `asset:<file>` reference, which the canvas, the published site and Studio's 5 Patterns resolve
against the config server. Video links play MP4 or WebM files; YouTube and Vimeo pages are not
supported.

## Where things are stored

| File (under `configurations/<system>/`) | Written by |
| --- | --- |
| `configuration.json` | Studio (values) |
| `builder/workspace.json` | Builder **Save** (⌘S) |
| `builder/library.json`, `builder/library/vNNN.json`, `builder/library/versions.json` | **Publish › Library**, **Restore** |
| `builder/site.json`, `builder/site/vNNN.json`, `builder/site/versions.json` | **Publish › Site**, **Restore** |
| `builder/assets/<content hash>.<ext>`, `builder/assets.json` (original names, types and sizes) | **Upload** in an image or video field, or a file dropped on the canvas |

Restoring a version publishes it again as the newest version, so history is never rewritten. With
`npm run config-server` (which passes `--git`) every write is a Git commit limited to `configurations/`.
Workspaces also stay in this browser (`uxms.builder.<system>.workspace.v1`); workspaces from the first
editor build (`uxms.editor.*`) load once as sections.

## Published site

`site.html?system=studio` (also linked from the Publish dialog) renders the published site with the same
renderer as the canvas. Pages route by hash (`#/pricing`), so links between pages work. Values come from
the system's published configuration; add `&channel=live` to follow Studio's live draft, `&dir=rtl` for
right to left, `&mode=dark` for dark mode. Republishing updates an open site without a reload.

## How it is built

- `@uxms/builder-runtime` (`packages/builder-runtime`) holds the document model, the component API
  resolution, sanitizing parsers, the published formats, a reader for published documents and the one
  React renderer used by the canvas, the site and Studio's 5 Patterns.
- The canvas is a same-origin iframe (`canvas.html`) so the page gets real media queries and none of
  Builder's CSS. Builder and the canvas exchange structured-clone messages and check origin and source.
- The selectable systems are Studio and Solid. Solid uses the shared React reference components through
  its token bridge; its native Lit elements render in Storybook.
- The inspector imports the Studio's own Controls from `@uxms/storybook-addon-studio/inspector`:
  `componentControlArgTypes` (the same generator the Studio Controls router uses) and the
  `DesignerControls` renderer. `src/model/controls.ts` turns them into fields that write to the
  workspace. The Add tree reads the Studio sidebar (`.storybook/preview.tsx`, `manager.js` and each
  story's title) at build time through the `virtual:uxms-studio-catalog` Vite module, which also
  records each component's story id for its Docs links.
- **Docs** (`src/model/docs.ts`) uses `storySourceDocumentation`, the generator behind the Studio's
  Documentation panel, with the Playground's Controls and the live configuration's
  `storyDocumentation` on top.
- `src/editor/tooltips.tsx` is the one tooltip layer. It reads `data-tip` (with `data-tip-title`,
  `data-tip-meta` and `data-tip-hint` for documentation cards) or takes over a plain `title` while it
  shows, keeping the element's name and description, so the Studio inspector's field descriptions get
  the same tooltips. `data-tip-placement` on a container sets the preferred side.
- Structure is checked with the composition and validation engines; publishing is blocked while a page
  (site) or master (library) has errors. Links accept only page paths and web, mail and phone links.
- **Export** writes React code: Builder components become React components with typed properties and
  slots, sections are written inline, and only authored values are written. Uploaded files are written
  as `/assets/<file>`; a header comment lists the files to copy from
  `configurations/<system>/builder/assets/` into the app's `public/assets/` folder.

## Checks

```sh
npm run studio:test:unit -- apps/builder packages/config-server   # model, operations, export, server
npm run builder:e2e                                                # build + browser checks (Playwright)
```

The browser checks run the build against a real config server over a temporary copy of
`configurations/`; nothing in the repository is written.

## Not built yet

Native Lit rendering of Solid pages, translations, video embeds (YouTube, Vimeo), image
cropping and focal points, background media outside the Marketing section, per-breakpoint values, AI
page briefs, Figma import, hosted multi-user editing and comments.

The design system's **Main navigation** and **Footer** can be added with all their Studio Controls,
but their links are sample data in the components: the design system has no editable link-list
property for them yet. The starter Site header and Site footer are therefore sections built from
Builder text, links and layout.
