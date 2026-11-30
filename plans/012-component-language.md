# Plan 012: Replace the uniform rounded white card with an edital/azulejo component language

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving to the next step. If anything in the "STOP conditions" section occurs, stop and report — do not improvise. When done, update the status row for this plan in `plans/README.md` — unless a reviewer dispatched you and told you they maintain the index.
>
> **Drift check (run first)**: `git diff --stat 7c6fed0..HEAD -- src/components src/app/globals.css`
> On mismatch with "Current state", STOP. Confirm plans 008 and 009 are DONE. (Plans 010/011 may be done or not; they touch different files.)

## Status

- **Priority**: P2
- **Effort**: M
- **Risk**: MED (touches shared components used on every page)
- **Depends on**: plans/008-design-tokens-and-type.md, plans/009-pattern-kit.md
- **Category**: direction (design identity)
- **Planned at**: commit `7c6fed0`, 2026-11-30

## Design brief (shared by plans 008–013, repeated so this file stands alone)

Civic transparency site for Torres Vedras (Portugal), pt-PT copy. Goal: personal Torres Vedras / Portuguese-municipality identity. Direction **"Azulejo & Edital"**: azulejo cobalt tile patterns, the municipal *edital* (notice board: serif, ruled lines, numbered notices, paper), generic references only (castle *ameias*, Linhas de Torres, *telha* terracotta accent, Oeste limestone/vine).

**Hard constraints**: (1) Independent project. **Never use/imitate the brasão or Câmara logo; never look official.** (2) No accessibility regression (44px targets, 3px focus ring, AA contrast, meaning never colour-only, reduced motion). (3) CSP: same-origin/`data:` assets only. (4) Do not invent facts about Torres Vedras. (5) Next.js 16.4.3 has breaking changes (docs in `node_modules/next/dist/docs/`).

## Why this matters

~34 components and pages use the same recipe, `rounded-lg border border-line bg-surface p-4`. After plan 008 the corners are sharper and the colours are new, but every block is still an identical box, which is the "generated UI" tell. A small vocabulary — notice cards with a coloured spine, ruled lists like an edital's items, cobalt table heads — gives hierarchy and character, and because the repeated recipe lives in a handful of shared components, changing it there restyles the whole site.

## Current state

- `src/components/civic.tsx` (238 lines): `AlertList` (`ul.divide-y … rounded-lg border bg-surface`), `AlertCard` (`rounded-lg border border-l-4 … severity-*-edge`), `MetricCard` (`flex flex-col rounded-lg border border-line bg-surface p-4`, value `font-serif text-2xl`), `SummaryBlock`, `FilterPanel`, `EmptyState` (`border-dashed`), `ScrollTable`, `Pagination`, `SectionHead`.
- `src/components/labels.tsx`: `KindLabel` (`bg-record-soft text-record` vs `bg-editorial-soft text-editorial` — separates official record from editorial context; **this distinction must stay obvious**), `OutcomeBadge`, `PageHead` (`border-b border-line bg-surface`, h1 `font-serif text-3xl md:text-4xl`, `page-nav` pills).
- `src/components/StackedTable.tsx`, `DecisionTable.tsx`, `ContractList.tsx`, `IncidentCard.tsx`, `Receipts.tsx`, `BudgetFigure.tsx`, `Bars.tsx` — view with `grep -rn "rounded-lg\|border-line bg-surface" src/components` before editing.
- `src/components/incidents.css` (377 lines): Leaflet marker/popup/legend styles; markers use `--color-record` fill and status icons; focus ring `#f5b700`. **The map and incident status semantics are covered by `e2e/seguranca.spec.ts` and must keep working.**
- `globals.css`: `.page-nav a` pills (`border-radius: 999px`), `.disclosure`, `.field`.

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Static checks | `npm run typecheck && npm run lint && npm test` | exit 0 |
| Build + e2e | `npm run build && npm run test:e2e` | pass (map + CSP unaffected) |

## Scope

**In scope**: `src/components/civic.tsx`, `src/components/labels.tsx`, `src/components/StackedTable.tsx`, `src/components/DecisionTable.tsx`, `src/components/ContractList.tsx`, `src/components/Receipts.tsx`, `src/components/BudgetFigure.tsx`, `src/components/Bars.tsx`, `src/components/IncidentCard.tsx` (class names only), `src/components/incidents.css` (colours/borders only), `src/app/globals.css`.

**Out of scope**: component props, DOM structure/order, ARIA attributes, any `src/app/**/page.tsx`, `src/lib/**`, map JS logic (`IncidentMap.tsx`), the severity colour tokens.

## Git workflow

Branch `advisor/012-component-language`; plain imperative commit subjects; one commit per step; no push/PR unless told.

## Steps

### Step 1: Define the vocabulary in `globals.css`

Add (names are used by the following steps):
```css
.notice { background: var(--color-surface); border: 1px solid var(--color-edge); border-left: 4px solid var(--color-record); padding: 1rem; }
.notice-telha { border-left-color: var(--color-telha); }
.ruled > li + li { border-top: 1px solid var(--color-line); }
.ruled { background: var(--color-surface); border-top: 3px double var(--color-record); border-bottom: 1px solid var(--color-edge); }
.table-head { background: var(--color-record); color: #fff; }
.numeral { font-family: var(--font-serif); font-variant-numeric: lining-nums tabular-nums; }
```
Change `.page-nav a` from pill (`999px`) to square-ish (`3px`) with a bottom `telha` border on `aria-current="page"` (keep 36px min height, keep `aria-current` styling distinct without relying on colour: bold weight).

**Verify**: `npm run build` → exit 0.

### Step 2: Apply to the shared components

- `AlertList`, home/other `ul.divide-y … rounded-lg border bg-surface` lists → `ruled`.
- `AlertCard`: replace `rounded-lg border border-l-4 border-line bg-surface` with `notice`, but **keep** the `severity-*-edge` class so the spine colour still encodes severity (it already has the icon+text badge; unchanged).
- `MetricCard`: `notice` with value in `numeral text-3xl`; remove the box radius.
- `SummaryBlock`, `FilterPanel`, `SectionHead`'s container: `notice` for summary; `FilterPanel` stays a plain bordered panel without spine (it's a tool, not a notice).
- `EmptyState`: keep dashed border; drop radius.
- `PageHead`: replace `bg-surface border-b border-line` with `bg-surface edital-rule` bottom border (class from plan 010 step 3 is `edital-rule-b`; if plan 010 isn't merged yet, add the 3px double bottom border inline) and an `ameias-edge` only if height allows; keep h1 and `page-nav` markup.
- `KindLabel`: keep the two colour pairs but add a leading glyph so the distinction is not colour-only: a small inline `aria-hidden` SVG — shield-free: a "document" icon for `REGISTO_OFICIAL`, a "pencil" for `CONTEXTO_EDITORIAL`. Keep the text labels.
- Tables (`StackedTable`, `DecisionTable`, `ContractList`, `ScrollTable` header rows): table header `table-head` (white on cobalt = 9.7:1) with sticky behaviour unchanged; zebra rows via `bg-paper` on even rows.

**Verify**: `grep -rn "rounded-lg" src/components | wc -l` is **lower** than before (record both numbers); `npm run typecheck && npm run lint` exit 0.

### Step 3: Map and incident styling

In `incidents.css` only change borders/colours: popup and legend panels use `border: 1px solid var(--color-edge)` and `border-left: 3px solid var(--color-record)`; leave marker sizes, status icons and the `#f5b700` focus ring untouched. Ensure marker fill `--color-record` (now cobalt) still contrasts with the white 2px ring and the OSM tile background.

**Verify**: `npm run build && npm run test:e2e` → pass.

### Step 4: Visual pass

`npm run dev`: walk `/`, `/alertas`, `/contratos`, `/orcamento`, `/reunioes`, `/camara`, `/seguranca`, `/metricas`, `/fontes` at 375px and 1280px. Confirm no text on cobalt is below 4.5:1, tables still scroll (`ScrollTable` keeps `tabIndex=0` and `role="region"`), and `KindLabel` pairs are distinguishable in greyscale (use browser devtools "emulate vision deficiencies: achromatopsia").

## Test plan

Extend `tests/components.test.ts` (read it first; match its style) with source-level assertions that: `KindLabel` renders different icon+label text for both kinds, `AlertCard` still includes a `severity-…-edge` class for each of the four severities, and `ScrollTable` still has `tabIndex={0}` and `role="region"`. Rely on the e2e for the map.

## Done criteria

- [ ] typecheck, lint, test, build exit 0; `npm run test:e2e` passes
- [ ] `rounded-lg` count in `src/components` reduced vs baseline
- [ ] No component prop signatures changed (`git diff -U0 src/components | grep "^[-+].*export function"` shows no signature edits)
- [ ] Greyscale check: official-vs-editorial label still distinguishable
- [ ] `plans/README.md` row 012 updated

## STOP conditions

- A change would alter DOM structure, ARIA attributes or props.
- The e2e suite fails after Step 3 (map markers/popups/CSP) and one fix attempt doesn't resolve it.
- Contrast below 4.5:1 for any text/background pair.

## Maintenance notes

- New cards should use `.notice` / `.ruled`; avoid reintroducing `rounded-lg border bg-surface`. Consider an ESLint-free grep check in review.
- `.table-head` white text relies on `--color-record`; plan 008's contrast test covers `surface/record`.
