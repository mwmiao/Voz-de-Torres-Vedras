# Plan 009: Build a small Torres Vedras pattern kit (azulejo tile, ameias edge, calçada rule)

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving to the next step. If anything in the "STOP conditions" section occurs, stop and report — do not improvise. When done, update the status row for this plan in `plans/README.md` — unless a reviewer dispatched you and told you they maintain the index.
>
> **Drift check (run first)**: `git diff --stat 7c6fed0..HEAD -- src/app/globals.css public/ src/components/civic.tsx`
> If any in-scope file changed, compare "Current state" against the live code; on mismatch, STOP. Also confirm plan 008 is DONE in `plans/README.md` (tokens `--color-record`, `--color-telha`, `--color-azulejo-deep`, `--color-line`, `--color-edge` must exist in `globals.css`).

## Status

- **Priority**: P1
- **Effort**: M
- **Risk**: LOW
- **Depends on**: plans/008-design-tokens-and-type.md
- **Category**: direction (design identity)
- **Planned at**: commit `7c6fed0`, 2026-11-30

## Design brief (shared by plans 008–013, repeated so this file stands alone)

Civic transparency site for Torres Vedras (Portugal), pt-PT copy. Goal: personal, Torres Vedras / Portuguese-municipality identity instead of generic Tailwind look. Direction **"Azulejo & Edital"**: azulejo (cobalt-on-warm-white tile patterns), the municipal *edital* (notice on the board: serif, ruled lines, paper), plus generic Torres Vedras references only: castle *ameias* (battlements), Linhas de Torres (fortification lines), *telha* terracotta accent, limestone/vine Oeste landscape.

**Hard constraints**: (1) The project is independent ("Não é um serviço do Município"). **Never use or imitate the brasão / Câmara logo or make the site look official.** (2) Accessibility must not regress (44px targets, focus ring, AA contrast, meaning never colour-only, reduced motion). Decoration is CSS background or `aria-hidden`. (3) CSP: `img-src 'self' data: blob: …osm`, `style-src 'self' 'unsafe-inline'`, `font-src 'self'` — assets must be same-origin files in `public/` or `data:` URIs. (4) Do not invent facts about Torres Vedras. (5) Next.js 16.4.3 has breaking changes; read `node_modules/next/dist/docs/01-app/01-getting-started/11-css.md` before CSS work.

## Why this matters

Colour and type alone (plan 008) still read as "a nicely themed template". Recognisable *ornament* is what makes a Portuguese municipal identity: tile borders, a battlement edge, a calçada-style divider. Building these once as reusable CSS utilities + tiny components keeps the later plans (header, home, cards) consistent and cheap.

## Current state

- `src/app/globals.css` — tokens + hand-written classes. No decorative assets exist. Section headings come from `SectionHead` in `src/components/civic.tsx`:

```tsx
export function SectionHead({ id, title, children, action }: { id: string; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
      <div className="min-w-0">
        <h2 id={id} className="font-serif text-2xl font-semibold">{title}</h2>
        ...
```
- `public/` contains `icon.svg` and `geo/`. Static files in `public/` are served from `/`.
- Tests: Vitest, node environment, `tests/*.test.ts` (see `tests/components.test.ts` for how components are tested without a DOM — read it first and match it).

## Commands you will need

| Purpose   | Command             | Expected |
|-----------|---------------------|----------|
| Typecheck | `npm run typecheck` | exit 0   |
| Lint      | `npm run lint`      | exit 0   |
| Tests     | `npm test`          | all pass |
| Build     | `npm run build`     | exit 0   |

## Scope

**In scope**: `public/pattern/azulejo.svg` (create), `public/pattern/ameias.svg` (create), `public/pattern/calcada.svg` (create), `src/app/globals.css` (add a "pattern kit" section at the end, before the reduced-motion block), `src/components/civic.tsx` (only `SectionHead`, plus new `TileRule`), `tests/components.test.ts` (extend) or a new `tests/pattern.test.ts`.

**Out of scope**: header/footer (plan 010), home page markup (011), card styling (012), any `src/app/**/page.tsx`.

## Git workflow

Branch `advisor/009-pattern-kit`; plain imperative commit subjects. No push/PR unless told.

## Steps

### Step 1: Create the three SVG patterns (flat, 2-colour, no gradients, no text, each < 2 KB)

All use only `#1f3f8a` (cobalt) and `#f6f1e7`/transparent so they match the tokens (SVG files can't read CSS variables).
- `public/pattern/azulejo.svg` — a 32×32 repeating tile: cobalt four-petal quatrefoil/lozenge on transparent, with a thin cobalt diamond in the corners so adjacent tiles form a classic geometric azulejo lattice. `viewBox="0 0 32 32"`, `width/height` 32.
- `public/pattern/ameias.svg` — a 24×10 strip: a battlement (merlons) silhouette in cobalt, tileable horizontally (`repeat-x`). Generic crenellation only; **no towers with flags, no shield, no heraldic charges**.
- `public/pattern/calcada.svg` — a 24×12 tile imitating calçada portuguesa: two rows of small rounded stones, alternating cobalt at 18% opacity and transparent, in a wave. Tileable.

**Verify**: `ls -l public/pattern/` shows 3 files, each < 2048 bytes; `grep -L "<svg" public/pattern/*.svg` prints nothing.

### Step 2: Add CSS utilities to `globals.css`

```css
/* Pattern kit: decoration only, never carries meaning. */
.tile-bg { background-image: url("/pattern/azulejo.svg"); background-size: 32px 32px; }
.ameias-edge { position: relative; }
.ameias-edge::after { content: ""; position: absolute; left: 0; right: 0; bottom: -1px; height: 10px;
  background: url("/pattern/ameias.svg") repeat-x left bottom / 24px 10px; pointer-events: none; }
.calcada-rule { height: 12px; border: 0; background: url("/pattern/calcada.svg") repeat-x center / 24px 12px; }
.tile-frame { border: 1px solid var(--color-edge); outline: 3px double var(--color-record); outline-offset: -6px; background: var(--color-surface); }
.edital-rule { border-top: 3px double var(--color-record); }
```
`.tile-frame` is the signature panel (double inner rule like a tile border) used by plans 011–012.

**Verify**: `npm run build` → exit 0.

### Step 3: Components

In `src/components/civic.tsx`:
1. Add `export function TileRule() { return <hr aria-hidden="true" className="calcada-rule" />; }` (decorative; `aria-hidden` on `<hr>` is intentional so screen readers skip it).
2. Change `SectionHead`'s `<h2>` wrapper: add a short cobalt bar above the title using a `span` with `aria-hidden` (`block h-1 w-10 bg-record mb-2`) and keep everything else (props, ids, DOM order, `h2 id`) unchanged. Existing pages use `SectionHead` ~40 times; its API must not change.

**Verify**: `npm run typecheck` → exit 0 and `grep -rn "SectionHead(" src | wc -l` unchanged vs before (record it).

### Step 4: Test

Add tests asserting: all three SVG files exist, parse as XML-ish (start with `<svg`, contain `viewBox`), are < 2048 bytes and contain no `http://` references other than the SVG namespace (guards against external fetches / CSP trouble); `globals.css` references each `/pattern/*.svg` path that exists.

**Verify**: `npm test` → all pass.

### Step 5: Visual check

`npm run dev`, create no new pages: temporarily view `/` and confirm `SectionHead` shows the bar and nothing else broke. (Pattern classes are consumed in plans 010–012.)

## Test plan

Step 4 tests, structured like `tests/components.test.ts`. No visual-regression tooling exists in the repo; do not add any.

## Done criteria

- [ ] `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` exit 0
- [ ] Three SVGs in `public/pattern/`, each < 2048 bytes, same-origin only
- [ ] `SectionHead` props/DOM order unchanged (only the decorative span added)
- [ ] `git status` shows only in-scope files; `plans/README.md` row 009 updated

## STOP conditions

- You cannot draw an SVG that tiles cleanly under 2 KB — report instead of embedding a large asset.
- Any pattern starts resembling a coat of arms, shield, flag or the municipal logo.
- A page test or e2e (`npm run test:e2e`, optional) breaks because of the added `SectionHead` span.

## Maintenance notes

- SVG colours are hard-coded to `#1f3f8a`; if the `--color-record` token changes, update the three files (the test in plan 008 does not cover this).
- `.tile-frame` uses `outline`, which can collide with the global `:focus-visible` outline on focusable panels; do not put `.tile-frame` on interactive elements (plan 012 handles links with a different treatment).
