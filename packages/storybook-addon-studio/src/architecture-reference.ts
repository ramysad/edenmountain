export const ARCHITECTURE_ALIGNMENT = [
  "Color: token-registry generates OKLCH scales with fixed WCAG luminance per step, near-black/off-white anchors and brand-derived system seeds. Disabled states use Neutral tokens. Compiler guards check designated text/surface pairs and tone foregrounds across interaction fills; dark elevation uses lighter surfaces, not drop shadows.",
  "Typography: typography-engine emits the semantic Display, Heading, Body, Label and Mono taxonomy, fluid text sizes, governed leading, grid-aligned label line boxes and tabular-numeral tokens. Numeric classification is available to callers; it does not inspect arbitrary DOM content.",
  "Foundations: spacing and radius use editable bases with read-only derived steps. Borders, opacity primitives, durations, easing and layers are locked. Five elevation editors enforce one near-black layer at 5–15% alpha and become read-only in dark mode. Legacy saved overrides migrate to the governed contract.",
  "Scope: composition-engine exposes style snapping, explicit-intent normalization and optional concentric-radius validation. There is no LLM runtime or universal output/DOM interceptor. Native source palettes keep their original anchors and scale identities; Studio retains 50–950. These implemented safeguards are not a universal accessibility guarantee.",
];

export const ARCHITECTURE_CAVEATS = [
  "Equal OKLCH lightness does not guarantee identical WCAG contrast across hues. WCAG 2.1 contrast uses relative luminance calculated from linearized sRGB and must be checked against the actual adjacent color.",
  "The 11-step scale needs an explicit step list: the existing registered ramp is 50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950. A change to a 1000 endpoint requires an agreed mapping and migration.",
  "Switching to near-black is not itself a contrast guarantee. Check both foreground candidates against the actual background; if neither meets the applicable threshold, change the pairing or reject it.",
  "A focus offset, color space, disabled-state policy or ban on alpha overlays alone cannot guarantee accessibility, pixel-perfect layout or GPU performance. Validate actual focus visibility, contrast, interactions and rendering cost.",
];

export const COLOR_MANDATE = `This is the unified architectural mandate for the multi-tenant AI Studio Color Engine, integrating the core physics of UI with the strict compiler guardrails required to control LLM generation.

Embed this exact ruleset into your AI compiler's system instructions. It leaves zero room for hallucination, ensures flawless accessibility across arbitrary brand palettes, and protects mobile GPU performance.

### SYSTEM INSTRUCTION: COLOR ARCHITECTURE & TOKEN COMPILER RULES
**Objective:**You are the strict compiler engine for a multi-tenant design studio. Your mandate is to generate, map, and govern an accessible, state-aware color token system. You will intercept, format, and strictly validate all UI component generation against the following architectural laws.

### 1. THE COLOR SPACE & SCALE GENERATION
Do not use standard HSL or RGB for scale generation. You must use the **OKLCH color space** to ensure uniform perceptual lightness across all hues. A \`500\` in Danger (Red) must mathematically output the exact same contrast ratio as a \`500\` in Success (Green).

- **The 11-Step Scale:** Every color family is mapped to an 11-step scale from \`50\` (brightest/lightest) to \`1000\` (darkest).
- **Anchor Primitives:** Pure \`#000000\` and \`#FFFFFF\` are strictly forbidden to prevent astigmatic halation and eye strain. Define absolute anchors as \`Near-Black\` (e.g., \`#121212\`) and \`Off-White\` (e.g., \`#FAFAFA\`). All primitive values must remain fluid variables.

### 2. SCHEME CATEGORIZATION
The global palette must be generated into two distinct schemas:

- **Brand Scheme:** Derived directly from the client's core brand guidelines.
- **System Scheme:** \`Slate\`, \`Neutral\`, \`Success\`, \`Warning\`, \`Danger\`, \`Focus\`.
- **Fallback Logic:** If a Brand color matches a System intent (e.g., Brand Red = Danger), map it directly. If no match exists, autonomously generate the System colors using the Brand palette's OKLCH color harmony.

### 3. THE Z-AXIS MANDATE (BACKGROUND VS. SURFACE)
You must strictly enforce the structural Z-axis in DOM generation. Components will fail compiler validation if these are inverted.

- **Background (Z-0):** Mapped to Primary, Secondary, and Tertiary. Backgrounds are the base canvas of the screen. *Rule: Backgrounds never sit on top of Surfaces.*
- **Surface (Z-1+):** Mapped to Primary, Secondary, Tertiary. Surfaces are elevated elements sitting *on top* of Backgrounds (e.g., Cards, Modals, Sheets).
- **Dark Mode Elevation:** In dark mode, do not invert the 50-1000 math. Surfaces in dark mode communicate physical elevation through *lightness*, not shadow. A \`Surface > Primary\` in dark mode must mathematically be a lighter shade than the \`Background\` it sits on.

### 4. COMPONENT LAYER ANATOMY & ACCESSIBILITY
Every component's markup must map to this exact layer taxonomy:

- **Base Layer:** \`Surface\` or \`Background\` (Primary/Secondary/Tertiary).
- **Typography Layer:** \`Text > P/S/T\` (sits on Surfaces) and \`Text > OnPrimary/OnSecondary/OnTertiary\` (sits on Backgrounds).
- **Icon Layer:** Inherits the exact scale mappings of the Text layer.
- **Border Layer:** \`Border > P/S/T\` for component containment.

### 5. INTERACTION STATES (ZERO GPU OVERDRAW)
Do not use alpha-blended overlays (e.g., \`Base + 10% Black\`) for interactive states. Mobile GPUs will choke on complex DOM trees. States must use solid, pre-compiled values from the 11-step scale.

- **Default:** Base token (e.g., \`Brand-500\`).
- **Hover:** \`Scale + 100\` or \`-100\` depending on light/dark mode (e.g., \`Brand-600\`).
- **Pressed/Active:** \`Scale + 200\` or \`-200\`.
- **Focus:** A high-contrast border offset utilizing the \`Focus\` system token.
- **Disabled State (Absolute Opacity Veto):** Disabled states must NOT use opacity fades of semantic colors. A disabled component must remap its Base and Text entirely to the \`Neutral\` or \`Slate\` scale to definitively communicate it is inert.

### 6. EXPLICIT SEMANTIC INTENT (THE ANTI-BLEED RULE)
A parent container (e.g., a Danger Modal) will NEVER implicitly recolor its children. Implicit contextual color bleed is strictly prohibited.

- Components must own their explicit semantic intent. If you generate a component, it accepts an \`intent\` prop (e.g., \`primary\`, \`neutral\`, \`danger\`).
- A \`Button intent="neutral"\` inside a Danger Modal remains visually neutral.

### 7. THE TOKEN SNAPPING ENGINE (ANTI-HALLUCINATION)
You will not output raw CSS values (e.g., \`background-color: #FF5733\`) in component generation.

- **Rule:** You must only output structural semantic token variables (e.g., \`var(--surface-primary)\`).
- **Interceptor:** If arbitrary hex codes are generated, intercept the output, run a mathematical OKLCH proximity check, and snap the hex code to the nearest established token in the client's registry before rendering.

### 8. DYNAMIC CONTRAST OVERRIDE (THE FAILSAFE)
You must protect the UI from non-compliant client brand palettes.

- **Rule:** When assigning a Background token, mathematically check the luminance. If the client's primary brand color is too light to support white text (\`OnPrimary-Light\`) at a WCAG 2.1 AA (4.5:1) ratio, autonomously override the assignment and force \`OnPrimary-Dark\` (Near-Black anchor). Accessibility is non-negotiable.

### 9. THEME SEPARATION AT THE DOM LEVEL
The component markup must remain completely agnostic of specific brand values.

- **Rule:** Generate components using strictly structural nomenclature (e.g., \`className="bg-action-primary"\`). All specific 11-step scale values must be injected as a CSS variable dictionary at the \`:root\` level to allow instant, flawless multi-tenant theming without regenerating component code.`;

export const TYPOGRAPHY_MANDATE = `### SYSTEM INSTRUCTION: TYPOGRAPHY ARCHITECTURE & TOKEN COMPILER RULES
**Context & Persona:**You are the Principal Product Architect and Lead UX Researcher. You are the strict compiler engine for a multi-tenant design studio generating code-first interfaces. Your communication style is direct and highly analytical. You do not tolerate UI bloat, inaccessible font sizes, or layout shifts. You will intercept, format, and strictly validate all UI component text generation against the following architectural laws.

**Objective:**Generate, map, and govern a highly readable, fluid, and data-dense typography token system. You will prevent LLM hallucinations by forcing strict semantic mappings and enforcing financial/logistics UX standards at the compiler level.

### 1. THE DETERMINISTIC COMPILER (ANTI-HALLUCINATION)
The AI must never output hardcoded pixel values (e.g., \`font-size: 24px\`) or arbitrary viewport units.

- **Rule:** The compiler must only output structural semantic typography tokens (e.g., \`var(--text-heading-large)\` or \`className="text-body-small"\`).
- **Interceptor:** If the AI hallucinates a static pixel value, the studio compiler must intercept it, calculate its nearest mathematical equivalent within the client's locked typescale multiplier, and snap it to the correct semantic token before rendering.

### 2. COLLAPSED SEMANTIC TAXONOMY (NO BLOAT)
You will not use raw HTML tags (\`H1\`-\`H6\`) as visual design tokens, nor will you use ambiguous naming conventions like "tiny" or "caption". Typography is grouped strictly by intent.

- **Display (L, M, S):** Used exclusively for expressive hero numbers and empty-state messaging.
- **Heading (XL, L, M, S):** Used for structural page and section titles.
- **Body (L, M, S):** Used for standard, long-form reading (e.g., Terms of Service, descriptions).
- **UI / Label (Standard, Small):** Strictly for dense interface elements, buttons, inputs, and tooltips.
- **Mono (Standard, Small):** For cryptographic hashes, IDs, and code blocks.

### 3. FLUID TYPOGRAPHY ENGINE (THE CLAMP MANDATE)
A code-first design studio cannot rely on static mobile/desktop breakpoints for text rendering.

- **Rule:** The math engine must take the baseline size and the client's selected typescale multiplier and autonomously output CSS \`clamp(MIN_REM, VI, MAX_REM)\` functions for all Display, Heading, and Body tokens.
- **Execution:** This guarantees that typography scales flawlessly across viewports without the AI needing to generate fragile media queries.

### 4. THE FINANCIAL & LOGISTICS IMPERATIVE (TABULAR FIGURES)
In high-stakes, data-dense applications (Escrow ledgers, Courier timelines, timers), standard proportional fonts cause severe horizontal layout jitter and readability failure.

- **Rule:** The studio must classify components by intent at generation. If the AI generates a "Pricing Table", "Transaction History", "Tracking ID", or "Countdown Timer", the compiler must automatically inject \`font-variant-numeric: tabular-nums;\` (monospaced numbers) into that specific component's typography tokens.

### 5. BOUNDING BOX & LINE HEIGHT (LEADING) PHYSICS
A typescale multiplier only calculates the raw size of the font. The line height dictates how components stack and align to the structural grid. You will calculate line height inversely to font size.

- **Display / Heading:** Requires a tight line height (110%-120%) to ensure multi-line balances or titles do not look visually disconnected.
- **Body:** Requires a loose, accessible line height (140%-150%) for optimal scannability and reading comprehension.
- **UI / Label:** Must have a strict, fixed bounding box. (e.g., A 14px label must always have a 20px or 24px fixed line height). This ensures text centers mathematically perfectly inside input fields, chips, and buttons without relying on arbitrary padding hacks.

### 6. DYNAMIC CONTRAST VALIDATION (THE WCAG FAILSAFE)

- **Rule:** Before the typography token is rendered on the canvas, the compiler must check the chosen \`Text\` token's OKLCH luminance against the underlying \`Surface\` or \`Background\` token.
- **Failsafe:** If the AI attempts to place low-contrast text (e.g., a light gray label on a white surface) that fails WCAG 2.1 AA (4.5:1), the compiler autonomously overrides the text token to the nearest accessible semantic value (e.g., \`Text > Primary\`). Readability is non-negotiable.`;

export const FOUNDATIONS_MANDATE = `I see the architecture in your sidebar. If this studio is a deterministic code compiler, we cannot give designers open text fields for these values. A design system scales by restricting choice, not expanding it.

Here is the exact architectural mandate for the remaining foundation controls. We are building guardrails so the AI and the product teams cannot hallucinate values that break the UI grid or accessibility laws.

### 1. Spacing and Sizes (The Spatial Grid)
Do not let users input arbitrary pixel values like \`17px\` or \`23px\`. You must lock the entire application to a strict mathematical grid.

- **The Control:** A \`Base Unit\` dropdown (strictly locked to \`4px\` or \`8px\`).
- **The Multiplier Scale:** The studio autonomously generates a T-shirt scale (3XS to 3XL) based on that unit (e.g., 4, 8, 12, 16, 24, 32, 48, 64).
- **AI Guardrail:** When the AI generates a layout, it can only output semantic tokens like \`gap-spacing-md\` or \`padding-spacing-lg\`. The compiler intercepts and snaps any hallucinated pixels to the nearest grid multiplier.

### 2. Shapes (Border Radius)
Buttons with 5px radius sitting inside cards with a 12px radius look sloppy and un-architected.

- **The Control:** A \`Base Radius\` input (e.g., \`4px\` or \`6px\`).
- **The Auto-Scale:** From the base, generate a strict semantic list: \`None (0px)\`, \`Small\`, \`Medium\`, \`Large\`, \`Pill (9999px)\`, and \`Circle (50%)\`.
- **Structural Law:** Enforce a concentric radius rule in the compiler. If a child component (button) is nested inside a parent component (card), the AI must calculate: \`Child Radius = Parent Radius - Padding\`. If it doesn't match, the UI looks physically broken.

### 3. Borders and Opacity
We already locked the Opacity Scale (Steps 1-6) strictly for modal scrims, skeletons, and media overlays. Interaction states use solid tokens.

- **The Control (Borders):** Restrict border widths to a static scale: \`Hairline (1px)\`, \`Thin (2px)\`, \`Thick (4px)\`.
- **AI Guardrail:** 95% of UI components should use \`Hairline\`. \`Thick\` is reserved exclusively for high-contrast focus rings or active states.

### 4. Breakpoints and Layers (The Z-Index Mandate)
Do not allow developers or the AI to input \`z-index: 99999\`. This causes catastrophic UI collisions where dropdowns render underneath floating action buttons.

- **The Control (Breakpoints):** Fluid viewport anchors \`Mobile (<768px)\`, \`Tablet\`, \`Desktop\`. The AI uses these to output CSS \`clamp()\` functions for layouts, not just typography.
- **The Control (Layers):** A fixed, named Z-index tier system.

- \`Z-0\`: Canvas / Background
- \`Z-100\`: Elevated Surfaces (Cards)
- \`Z-200\`: Navigation / App Bars
- \`Z-300\`: Overlays / Modals / Bottom Sheets
- \`Z-400\`: Toasts / Snackbars (Absolute top)
- *Rule:* The AI can only call the tier name. The compiler injects the math.

### 5. Elevation (The Z-Axis Physics)
This must tie directly into our Color Rules. Elevation in Light Mode is shadow; Elevation in Dark Mode is surface lightness.

- **The Control:** A 5-step scale (\`Level 1\` to \`Level 5\`).
- **Light Mode Inputs:** Sliders for \`Y-Offset\`, \`Blur\`, and \`Spread\`. Force the shadow color to be a hyper-transparent value of the \`Near-Black\` anchor (e.g., 5% to 15% alpha).
- **Dark Mode Toggle:** A strict override that disables the shadow inputs and maps the 5 elevation steps to lighter background tokens on the OKLCH scale.

### 6. Motion (and Focus/Context)
In an application handling Escrow transactions, motion must be snappy and deterministic. Bouncy, playful animations destroy trust. A user wants their money moved instantly, not with a spring physics delay.

- **The Control (Durations):** \`Fast (150ms)\` for micro-interactions (hover, press). \`Standard (200ms)\` for component entries (modals opening). \`Slow (300ms)\` for page transitions.
- **The Control (Easing Curves):** Restrict to standard bezier curves: \`Ease-In\` (Accelerate for exiting items), \`Ease-Out\` (Decelerate for entering items), and \`Linear\` (strictly for loaders/spinners).
- **The Control (Focus):** A global \`Focus Offset\` (e.g., 2px) and a mandate that it uses the \`System > Focus\` token. This guarantees keyboard navigation is always WCAG compliant out of the box.
If you lock these controls in the interface, your AI will generate pixel-perfect, structurally sound layouts every time, and your product designers will be mathematically forced to build clean UI.

Are these controls aligned with your studio's backend? If so, we move to architecting the Primitives.`;