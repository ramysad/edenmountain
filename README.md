# Eden Mountain Studio

This is an independent Solid Studio copy for prototyping Eden Mountain pages. The Storybook combines
the Solid design system with Eden Mountain page stories; use existing Studio components, foundations,
tokens and Controls rather than recreating them. Supplied Eden Mountain logo SVGs are in
`src/assets/brand/` and are displayed in the Eden Mountain Logo foundation and homepage navigation.
Other page prototypes use neutral placeholders where assets have not been supplied.

## Run Studio

Use Node 22.12 or newer:

```sh
npm ci
npm run dev
```

Storybook opens at <http://127.0.0.1:6006>. Keep the terminal open while it runs; use Ctrl+C to stop it.
`npm run studio:build` creates the static Storybook output.

## Source ownership

- `solid-design-system/` owns Solid foundation tokens, styles, native components and source stories.
- `packages/` owns reusable Studio engines, registries, React reference components and addon code.
- `apps/storybook-studio/` owns the Storybook app, Studio stories and browser tests.
- `apps/storybook-studio/stories/7-pages/EdenMountain.stories.tsx` owns the Eden Mountain page prototypes.
- `apps/builder/` owns the standalone page composition Builder.
- `docs/REPOSITORY-STRUCTURE.md` maps source ownership and generated outputs.
- `docs/studio/CONTROLS-STANDARD.md` defines the shared Studio Controls behavior.

Edit source files, not generated `dist/` or `storybook-static/` output. Run focused tests for code changes:

```sh
npm run studio:test:unit -- packages/components-react/test/components.test.tsx
npm run studio:typecheck
```

For browser verification, build the Storybook first, then run `npm run studio:e2e` or
`npm run studio:catalog`.

## Eden Mountain navigation

The reusable `EdenMainNavigation` is exported by `@uxms/components-react` and appears as the default
Eden Mountain example under **Complex components / Main navigation**. The generic navigation
examples remain available in the same story. Import the package's `styles.css` and provide `logoSrc`
and `logoMarkSrc`; `items`, `homeHref`, `loginHref`, `registerHref`, `languageContent` and
`searchContent` can be supplied to customize destinations and utility content.
The default search and language content are placeholders.

## Prototype limitations

Only the currently authored Eden Mountain stories are represented in Storybook. Missing assets and
staging-only content are not fabricated; verify page content and branding against approved references
before treating prototypes as production designs.
The homepage composes existing Card, FeatureCard, Stat, Media, Link and navigation components in an
opt-in Eden editorial treatment: green-black surfaces, fine borders, lightweight headings and muted
forest illumination. The treatment ships with the component package under `.eden-editorial` and is
demonstrated by Card's **Eden Mountain editorial** scenario; other themes keep their default styles.
Homepage blocks have no dividing rules. Borderless metrics align on a single level above Featured
ENORs and roll once like clock reels as they enter the viewport, while the row rises subtly. Reduced motion and
forced colors keep them static; browsers without scroll timelines keep the row stationary. Featured
ENORs use a horizontally scrollable, edge-to-edge row of portrait Cards with overlaid details and a final browse
link. Hover and keyboard focus reveal a subtle glow made from the card's image and gentle movement.
Soft background lights move at different speeds while scrolling; reduced motion keeps both effects static,
and browsers without scroll timelines show static lights. A subtle cursor-following glow is enabled
for fine hover pointers, and is hidden for reduced motion and forced colors.
Homepage images are illustrative, not actual listing, brand or testimonial-author photography.
The featured ENOR cards and success story use supplied images from `src/assets/images/enors`;
the buyer and seller sections use the supplied `enor-buyers.jpeg` and `enor-sellers.jpeg`.
Unsupplied brand logos and originator names, and two additional listings, remain placeholders.
The testimonial section has five slides: the supplied quote and four labeled illustrative examples.
Slides rotate every 15 seconds with a progress line; outgoing and incoming text slide and fade in the
selected direction. Rotation pauses when hovering over the text column, when offscreen or in a
hidden tab, and stops when the arrows are focused or used; reload the page to restart it. Reduced
motion starts with rotation stopped and switches slides immediately. Author names remain unsupplied;
the supplied illustrative portraits are labeled as not depicting the authors. The success story uses the same
text treatment with a full-width illustrative background, clipped to the story section. The image
stays fixed in the viewport and zooms subtly on scroll; reduced motion disables the zoom.
Mobile story text has additional shading for readability. An actual story image has not been supplied.
EdenMountain in depth provides four tall, translucent icon-card links with brief descriptions.
On hover-capable devices the descriptions reveal on hover or keyboard focus; on touch devices they remain visible.
How it works opens its Storybook preview;
FAQ, Support and Contact Us open prototype notices until those services are connected.
The homepage combines a digital landscape hero with the supplied staging screenshot's metrics, visible featured listings,
ENOR explanation, buyer/seller panels, complete testimonial and success story, platform links and
footer. Illustrative images stand in for remaining unsupplied imagery. Screenshot metrics are static reference
values, not live marketplace data; truncated brand names stay truncated and unreadable testimonial
attribution is not fabricated. Featured industries link to the browse preview,
not invented category results. Unconnected account, information, social and Nora actions explicitly
open a prototype notice. The floating Ask Nora pill collapses on scroll to a subtly rippling
orb in brand accent shades. Hover and keyboard focus restore the label and apply the shared
glass CTA treatment. Returning to the top also restores the label without moving the orb.
Reduced motion stops the ripples, and forced colors mode keeps the label visible.
Available browse and how-it-works links open their existing Storybook pages.
The digital landscape hero is also available under **Studio / 5 Patterns / Eden Mountain hero**.
The **A new asset class** section follows the hero, before featured ENORs.
Its heading and three text blocks move at different rates on a native scroll timeline; movement
is smaller on mobile and disabled for reduced motion and forced colors. Browsers without scroll
timeline support show the same content statically. Sellers and buyers have separate full-width
sections between this introductory text and featured ENORs. Each has an eyebrow, title, subtitle,
unnumbered benefits with subtle internal dividers and larger, thin-stroke benefit-specific library icons,
and a Register button. Subtitles are larger than the benefits and wrap to approximately three
desktop lines. Sellers have text left
and image right; buyers reverse these columns. Both stack text before the image on mobile.
Their text and image also move subtly in opposite directions on scroll, with smaller movement
on mobile and a static fallback for reduced motion, forced colors and unsupported browsers.
Register opens the existing prototype notice; no account service is implied.

The homepage footer uses the EdenMountain logo and muted uppercase navigation categories.
Its navigation links use the library's opt-in `uxms-link--expand` class with `underline="none"`:
the line expands and the link turns brand green on hover or keyboard focus, with system/OS
reduced-motion and forced-colors fallbacks.
The pattern has a layered, scroll-driven mountain-to-map scene. The map uses public-domain
[Natural Earth](https://www.naturalearthdata.com/) land data; its city markers are illustrative,
not confirmed marketplace locations. City markers animate in sequence when the map settles;
reduced-motion mode presents the mountain and map as static sections with static markers.
Navigation links are prototype anchors; mobile search and additional languages are not connected yet.
The pattern's **Playground** keeps the original **Perspective map** variant intact and explores a flat dotted
version with a denser, stably randomized spread of dot positions and sizes. Dots gently move and grow
near the pointer, disabled for reduced motion.
The **Elevation lines** variant uses dense decorative contours over a subtle dark land fill,
clipped to the same land shapes, not actual elevation data. Lines bend and thicken near the cursor,
then ease back; reduced motion keeps them static. Both variants retain the original scroll transition
and city markers.
The **Digital landscape** hero variation is a pine-green particle scene with slowly rising
and falling peaks, depth-scaled dots and restrained crest highlights. Mouse movement gently lifts
nearby terrain and shifts perspective with eased return; touch retains ambient motion without
cursor interaction. Reduced motion shows a static landscape. Rendering is capped at 30 fps and
18,000 terrain points, with animation paused offscreen or when the document is hidden.
Eden Mountain page prototypes use a shared, subtle glass treatment for primary CTAs and lightly
spaced, medium-weight button labels; secondary controls otherwise keep their existing styles.
The CTA highlight and glow respond to hover and keyboard focus, with animation disabled for reduced motion.
The digital landscape's orange Register CTA uses a slightly darker shade for white-label contrast.

The Eden Mountain colors are approximate samples from the supplied guide, not confirmed official
color specifications. Raleway is served from `src/fonts/Raleway/` under the SIL Open Font License.
TT Hoves Pro Trial is used only if installed locally; otherwise the system fallback is shown.
Its supplied trial license permits internal testing and evaluation, but public webpages require
prior written consent. Trial font files are not included in the Storybook static directories.
