# Plan 008: Replace the default look with "Azulejo & Edital" tokens, type and shape

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving to the next step. If anything in the "STOP conditions" section occurs, stop and report — do not improvise. When done, update the status row for this plan in `plans/README.md` — unless a reviewer dispatched you and told you they maintain the index.
>
> **Drift check (run first)**: `git diff --stat 7c6fed0..HEAD -- src/app/globals.css src/app/layout.tsx tests/`
> If any in-scope file changed since this plan was written, compare the "Current state" excerpts against the live code before proceeding; on a mismatch, treat it as a STOP condition.

## Status

- **Priority**: P1
- **Effort**: M
- **Risk**: LOW
- **Depends on**: none (plans 009–013 depend on this one)
- **Category**: direction (design identity)
- **Planned at**: commit `7c6fed0`, 2026-11-30

## Design brief (shared by plans 008–013, repeated so this file stands alone)

The site is a civic transparency platform for Torres Vedras (Portugal), UI copy in pt-PT. It currently looks like any generic Tailwind site: Inter + Source Serif, one slate-blue, white `rounded-lg` cards with 1px borders everywhere. The owner wants identity: **personal, Torres Vedras / Portuguese-municipality themed**.

Chosen direction, **"Azulejo & Edital"**:
- *Azulejo*: Portuguese glazed-tile culture — cobalt blue on warm white, geometric tile patterns, tile-framed panels.
- *Edital*: the municipal notice posted on the board outside the Paços do Concelho — serif headings, ruled lines, numbered/dated notices, paper tone.
- Torres Vedras references, used sparingly and only generically: the castle's *ameias* (crenellations/battlements) as an edge motif; the Linhas de Torres (Wellington's 1809–10 fortification lines) as a "lines" motif; *telha* (terracotta roof tile) as the warm accent; the limestone-and-vine landscape of the Oeste for the paper and editorial-green tones.

**Hard constraints for every plan in this series**
1. This project is independent and says so ("Não é um serviço do Município de Torres Vedras", footer + README). **Never use or imitate the municipal coat of arms (brasão), the Câmara's logo, or anything that makes the site look like the official municipal website.** Inspired-by, not impersonating.
2. Accessibility must not regress. Keep: 44px minimum targets, the 3px `:focus-visible` ring, WCAG AA text contrast (≥4.5:1), severity/status never conveyed by colour alone, `prefers-reduced-motion` handling. Decoration is `aria-hidden` / CSS background only, never the sole carrier of meaning.
3. The CSP in `next.config.ts` allows `img-src 'self' data: blob: https://tile.openstreetmap.org`, `font-src 'self'`, `style-src 'self' 'unsafe-inline'`. Keep all assets same-origin (files in `public/`) or `data:` URIs. No external fonts/images/CDNs (`next/font/google` self-hosts at build time and is fine).
4. Do not invent facts about Torres Vedras in copy. Use only the references listed above.
5. This is **Next.js 16.4.3 with breaking changes**: before touching fonts or CSS read `node_modules/next/dist/docs/01-app/01-getting-started/13-fonts.md` and `11-css.md`.

## Why this matters

Every visual decision today is a framework default, so nothing says "Torres Vedras". Changing the design tokens (palette, fonts, radii) first gives the whole site a different character at once, because the existing markup already routes colour through `@theme` tokens (`bg-paper`, `bg-surface`, `text-ink`, `text-muted`, `bg-record`, …) and `font-serif`/`font-sans`. The later plans add pattern, brand and layout on top of this foundation.

## Current state

- `src/app/globals.css` (225 lines) — Tailwind v4 `@theme` tokens plus hand-written component classes (`.btn`, `.btn-quiet`, `.nav-link`, `.task-link`, `.disclosure`, `.field`, `.page-nav a`, `.severity-*`). Current tokens (lines 3–25):

```css
@theme {
  --font-sans: var(--font-inter), system-ui, sans-serif;
  --font-serif: var(--font-serif-body), Georgia, serif;
  --color-paper: #faf8f3;
  --color-surface: #ffffff;
  --color-ink: #17262d;
  --color-muted: #4d5f67;
  --color-line: #d9d6cc;
  --color-record: #1b4965;
  --color-record-soft: #e3edf3;
  --color-editorial: #3f5a4c;
  --color-editorial-soft: #e6eee8;
  --color-attention: #5c4400;  --color-attention-soft: #fdf3d7;
  --color-important: #7a3100;  --color-important-soft: #fde7d4;
  --color-critical: #8a1414;   --color-critical-soft: #fbe0e0;
}
```
  Hard-coded values elsewhere: `.btn:hover { background: #143a51 }`, `.field`/`.btn-quiet` border `#8c9498`, `src/components/incidents.css` uses `#8c9498`, `#143a51`, `#f5b700` (map focus ring).
- `src/app/layout.tsx` — fonts today:

```tsx
import { Inter, Source_Serif_4 } from "next/font/google";
const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const serif = Source_Serif_4({ subsets: ["latin"], variable: "--font-serif-body" });
// <html lang="pt-PT" className={`${inter.variable} ${serif.variable}`}>
```
- `font-serif` is used in 46 places and the token names `record`, `record-soft`, `editorial` in 100+ places. **Keep the token names; change their values.** This avoids a mass rename.
- `rounded-lg` appears 34 times in `src/`; a single `--radius-lg` override in `@theme` changes all of them.
- Tests: Vitest, files in `tests/*.test.ts`, imports like `import { describe, expect, it } from "vitest";` (see `tests/civic.test.ts`). No jsdom; node environment.

## Commands you will need

| Purpose   | Command                 | Expected on success |
|-----------|-------------------------|---------------------|
| Typecheck | `npm run typecheck`     | exit 0              |
| Lint      | `npm run lint`          | exit 0              |
| Tests     | `npm test`              | all pass            |
| Build     | `npm run build`         | exit 0              |
| Dev       | `npm run dev` (port 1400) | serves http://localhost:1400 |

## Scope

**In scope**:
- `src/app/globals.css`
- `src/app/layout.tsx`
- `src/components/incidents.css` (only to replace the three hard-coded hex values noted above with tokens)
- `tests/theme.test.ts` (create)

**Out of scope**:
- Any component/page markup (plans 010–013).
- `public/icon.svg` (plan 010).
- Severity colour values (`--color-attention/important/critical*`): they are semantic and already AA; leave unchanged.

## Git workflow

- Branch: `advisor/008-design-tokens` (repo history uses plain imperative commit subjects, e.g. "Cap search terms at 100 characters with a shared searchTerm helper").
- One commit per step is fine. Do NOT push or open a PR unless told to.

## Steps

### Step 1: Confirm the fonts exist in this Next version

Heading face **Alegreya** (warm, calligraphic serif with real Portuguese diacritic support), body face **Source Sans 3**.

**Verify**: `grep -c "\"Alegreya\"\|\"Source Sans 3\"" node_modules/next/dist/compiled/@next/font/dist/google/font-data.json` → `2` or more. If a name is missing, STOP (see conditions).

### Step 2: Swap the fonts in `layout.tsx`

Replace the imports and constants:

```tsx
import { Alegreya, Source_Sans_3 } from "next/font/google";
const sans = Source_Sans_3({ subsets: ["latin"], variable: "--font-body" });
const display = Alegreya({ subsets: ["latin"], variable: "--font-display", weight: ["500", "700", "800"] });
// <html lang="pt-PT" className={`${sans.variable} ${display.variable}`}>
```
In `globals.css` set `--font-sans: var(--font-body), system-ui, sans-serif;` and `--font-serif: var(--font-display), Georgia, serif;`.

**Verify**: `npm run typecheck` → exit 0.

### Step 3: Replace the palette values (keep token names)

In the `@theme` block use exactly these values (all contrast-checked against each other; see Step 6):

| Token | New value | Meaning |
|---|---|---|
| `--color-paper` | `#f6f1e7` | limestone paper (page background) |
| `--color-surface` | `#fffdf8` | warm white panels |
| `--color-ink` | `#1c2230` | blue-black text |
| `--color-muted` | `#4f5566` | secondary text |
| `--color-line` | `#d8cfbd` | ruled lines |
| `--color-record` | `#1f3f8a` | azulejo cobalt (primary) |
| `--color-record-soft` | `#e4eaf6` | pale tile blue |
| `--color-editorial` | `#3f5a3a` | vine green |
| `--color-editorial-soft` | `#e7eddc` | pale vine |

Add new tokens: `--color-azulejo-deep: #16306b;` (hover/pressed), `--color-telha: #a8441f;` (terracotta accent), `--color-telha-soft: #f6e3d9;`.
Replace hard-coded `#143a51` (in `globals.css` `.btn:hover` and `incidents.css`) with `var(--color-azulejo-deep)`. Replace `#8c9498` borders with a new token `--color-edge: #7d7766;` (check it is ≥3:1 on `--color-surface` for non-text UI contrast; it is ≈4:1) in `globals.css` and `incidents.css`. Leave `#f5b700` (map marker focus ring) as is.

**Verify**: `grep -n "#143a51\|#8c9498" src/app/globals.css src/components/incidents.css` → no matches.

### Step 4: Change the shape language

Inside `@theme` add:
```css
--radius-lg: 0.25rem;
--radius-md: 0.1875rem;
```
and change `.btn`, `.btn-quiet`, `.field`, `.nav-link`, `.disclosure`, `.task-link` literal radii (`6px`/`8px`) to `3px`. Keep `.page-nav a` pill (`999px`) for now — plan 012 revisits it. Add base rules after `a {}`:
```css
h1, h2, h3 { font-family: var(--font-serif); text-wrap: balance; }
h1, h2 { letter-spacing: -0.01em; }
```
Sharper corners and serif headings everywhere replace the "soft SaaS card" feel.

**Verify**: `npm run build` → exit 0.

### Step 5: Look at it

Run `npm run dev`, open `/`, `/contratos`, `/seguranca` and confirm: paper-coloured background, cobalt buttons/links, Alegreya headings, near-square corners, nothing unreadable. Check one mobile width (375px).

### Step 6: Add a contrast guard test

Create `tests/theme.test.ts`. Read `src/app/globals.css` with `node:fs`, extract `--color-*: #rrggbb;` pairs from the `@theme` block with a regex, implement WCAG relative luminance + contrast ratio, and assert ≥ 4.5 for: ink/paper, ink/surface, muted/paper, muted/surface, record/paper, record/surface, record/record-soft, editorial/editorial-soft, telha/paper, telha/telha-soft, surface/record (button text), surface/telha, and each severity pair `attention|important|critical` vs `-soft`; assert ≥ 3 for edge/surface. Fail with a message naming the pair.

**Verify**: `npm test -- theme` → all pass.

## Test plan

`tests/theme.test.ts` (Step 6) is the regression guard: any future token edit that drops below AA fails CI. Pattern: `tests/civic.test.ts` for imports/`describe`/`it` style.

## Done criteria

- [ ] `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` all exit 0
- [ ] `npm test -- theme` includes ≥ 14 contrast assertions, all passing
- [ ] `grep -rn "font-inter\|Source_Serif_4\|Inter(" src` → no matches
- [ ] `git status` shows only the in-scope files
- [ ] `plans/README.md` row 008 updated

## STOP conditions

- Alegreya or Source Sans 3 is not in `font-data.json` or `next/font/google` fails to type-check → stop; report which exported names exist (do not pick another font silently).
- The build fails with a CSP or font-loading error.
- A contrast pair in Step 6 fails with the given values (report the ratio; do not tweak colours on your own).
- You find yourself needing to edit component markup to make the tokens work.

## Maintenance notes

- Token names `record`/`editorial` now mean "azulejo cobalt"/"vine green"; their names are historical. Do not rename (100+ usages) without a dedicated codemod.
- New colours must be added to the contrast test.
- Reviewer: look at `/seguranca` — map markers and status chips share `--color-record`; confirm they are still distinguishable from the new `--color-telha`.
