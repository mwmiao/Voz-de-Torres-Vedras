# Plan 011: Rework the home page as a municipal notice board with a Torres Vedras hero

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving to the next step. If anything in the "STOP conditions" section occurs, stop and report — do not improvise. When done, update the status row for this plan in `plans/README.md` — unless a reviewer dispatched you and told you they maintain the index.
>
> **Drift check (run first)**: `git diff --stat 7c6fed0..HEAD -- src/app/page.tsx src/components/civic.tsx src/app/globals.css`
> On mismatch with "Current state", STOP. Confirm plans 008, 009 and 010 are DONE.

## Status

- **Priority**: P1
- **Effort**: M
- **Risk**: LOW
- **Depends on**: plans/008-design-tokens-and-type.md, plans/009-pattern-kit.md, plans/010-brand-masthead-footer.md
- **Category**: direction (design identity)
- **Planned at**: commit `7c6fed0`, 2026-11-30

## Design brief (shared by plans 008–013, repeated so this file stands alone)

Civic transparency site for Torres Vedras (Portugal), pt-PT copy. Goal: personal Torres Vedras / Portuguese-municipality identity. Direction **"Azulejo & Edital"**: azulejo cobalt tile patterns, the municipal *edital* (notice board: serif, ruled lines, paper), generic references only (castle *ameias*, Linhas de Torres, *telha* terracotta accent, Oeste limestone/vine).

**Hard constraints**: (1) Independent project. **Never use/imitate the brasão or Câmara logo; never look official.** (2) No accessibility regression (44px targets, focus ring, AA contrast, meaning never colour-only, reduced motion; decoration `aria-hidden`). (3) CSP: same-origin/`data:` assets only. (4) Do not invent facts about Torres Vedras. (5) Next.js 16.4.3 has breaking changes (docs in `node_modules/next/dist/docs/`).

## Why this matters

The home page is the first impression and is currently a stack of identical white bordered boxes under a sr-only `h1` and a one-line headline. It could be any city's — or any company's — dashboard. A hero with place and a notice-board structure for alerts and meetings makes it unmistakably a Portuguese concelho's civic page, while keeping the information order that already works (alerts first, then meetings, updates, metrics).

## Current state

- `src/app/page.tsx` (207 lines, server component, `force-dynamic`). Hero today (lines ~82–99):

```tsx
<h1 className="sr-only">Voz de Torres Vedras: dados públicos de Torres Vedras, com fontes oficiais</h1>
<section className="mx-auto max-w-6xl px-4 pb-2 pt-6">
  <p className="max-w-3xl font-serif text-xl font-semibold leading-tight md:text-3xl">Dados públicos de Torres Vedras, com fontes oficiais.</p>
  <p className="mt-2 hidden max-w-2xl text-muted sm:block">O que o Município decide e gasta, explicado de forma simples e sempre com o documento de origem.</p>
  <nav aria-label="O que procura?" className="mt-4">
    <ul className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-5">
      {TASKS.map((task) => (<li key={task.href}><Link href={task.href} className="task-link">…
```
  `TASKS` has 5 entries (`/reunioes`, `/contratos`, `/alertas`, `/dossies`, `/seguranca`). All data fetching (`Promise.all([...])`) and the subsequent sections (`alertas-ativos`, `reunioes-proximas`, `ultimas`, `numeros`, decisions/contracts grid, `seguranca-resumo`) must keep identical data and `aria-labelledby` ids.
- `NextMeeting` (same file) renders `rounded-lg border border-line bg-surface p-4`.
- `src/components/civic.tsx` exports `SectionHead`, `AlertList`, `MetricCard`, `EmptyState`, `ExternalLink`. Plan 009 added `TileRule`, utilities `.tile-bg`, `.ameias-edge`, `.calcada-rule`, `.tile-frame`, `.edital-rule`.
- `.task-link` in `globals.css`: white box with 1px border; hover border cobalt.
- Existing unit tests do not render pages; e2e only covers `/seguranca`.

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Static checks | `npm run typecheck && npm run lint && npm test` | exit 0 |
| Build | `npm run build` | exit 0 |
| Dev | `npm run dev` → http://localhost:1400 | renders (needs the local SQLite DB: `npm run db:deploy && npm run data:bootstrap` if empty) |

## Scope

**In scope**: `src/app/page.tsx` (markup/classes only), `src/components/Skyline.tsx` (create), `src/app/globals.css` (hero, `.task-link` → tile card, notice-board classes).

**Out of scope**: all data fetching, `src/lib/**`, other pages, `civic.tsx` card components (plan 012).

## Git workflow

Branch `advisor/011-homepage`; plain imperative commit subjects; no push/PR unless told.

## Steps

### Step 1: Skyline illustration

Create `src/components/Skyline.tsx`: decorative inline SVG (`aria-hidden`, `focusable="false"`, `preserveAspectRatio="xMidYMax slice"`, width 100%) of a **generic** Torres Vedras-flavoured silhouette: low rolling vineyard/hill lines and a distant crenellated castle wall with two plain square towers — drawn in two cobalt tints (`#1f3f8a` at 100% and 35%) on transparent, ~1200×160. Same rule as the logo: nothing resembling the brasão. Keep it < 4 KB.

**Verify**: `npm run typecheck` → exit 0.

### Step 2: Hero

Replace the hero section. Visible `<h1>` (delete the `sr-only` one, keep the same text content for SEO/tests): «Dados públicos de Torres Vedras, com fontes oficiais.» in `font-serif text-3xl md:text-5xl font-bold`. Above it a kicker «Registos · Dados · Fontes» (`uppercase tracking-widest text-xs text-telha`). Hero background `tile-bg` at low contrast: wrap with a `relative` container whose `::before` is the tile pattern at `opacity-[0.07]` (use a utility class in `globals.css`; do **not** reduce text contrast — text sits on solid `bg-paper` panel with `edital-rule` underneath). The `Skyline` sits at the bottom of the hero, full-bleed, `h-24 md:h-32`. Keep the supporting sentence **visible on all widths** (today `hidden sm:block` hides it on mobile; show it).

**Verify**: grep `src/app/page.tsx` for `sr-only">Voz de Torres Vedras` → no matches; `<h1` appears exactly once.

### Step 3: Task links become tiles

Restyle `.task-link` in `globals.css` as an azulejo tile: `bg-surface`, `border: 1px solid var(--color-edge)`, a 4px `--color-record` top border, a small tile glyph (CSS `::before` 14px square using `/pattern/azulejo.svg` background) before the title; hover: background `--color-record-soft`, border `--color-record`. Keep the 44px min height, the 2/5-column grid, and link text.

### Step 4: Alerts as the notice board

Wrap the `alertas-ativos` section in a `tile-frame` panel with padding; title via existing `SectionHead`. Add above the list a small caption «Avisos oficiais acompanhados» (no new claims). In `NextMeeting` replace the rounded box with a `.edital`-style block: `border-l-4 border-telha bg-surface p-4`, the body label as a serif heading (it already is an `h3`), and the dates as a `dl`-like two-line layout. No data changes.

### Step 5: Separate sections with the pattern

Between the major sections (alerts → meetings → updates → metrics → decisions/contracts → security) insert `<TileRule />` once or twice (not between every section: max 3 total).

### Step 6: Check

`npm run dev`: verify at 375px, 768px, 1280px that (a) no horizontal scroll, (b) the skyline never overlaps text, (c) tab order is unchanged (skip link → header → hero tiles → alerts…), (d) with the OS "reduce motion" setting nothing animates (add no animation). Run `npm run build` and `npm run test:e2e`.

**Verify**: `npm run build` → exit 0; e2e pass.

## Test plan

No page-render harness exists; add a lightweight test in `tests/components.test.ts` (or `tests/home.test.ts`) that reads `src/app/page.tsx` as text and asserts: exactly one `<h1`, every `aria-labelledby` id (`alertas-ativos`, `reunioes-proximas`, `ultimas`, `numeros`, `decisoes-recentes`, `contratos-recentes`) still has a matching `id=` in the file, and `TASKS` still lists 5 hrefs. Manual visual check per Step 6.

## Done criteria

- [ ] typecheck, lint, test, build exit 0; e2e pass
- [ ] Single visible `<h1>`; section ids unchanged
- [ ] `Skyline` has `aria-hidden="true"` and is < 4 KB
- [ ] `git diff --stat` shows only in-scope files
- [ ] `plans/README.md` row 011 updated

## STOP conditions

- The local DB is empty and cannot be bootstrapped (cannot view the page) — report; do not seed fake data into `data/`.
- Any change requires editing `src/lib/**` or the data queries.
- The skyline/hero causes text contrast < 4.5:1 anywhere.
- The illustration resembles the brasão.

## Maintenance notes

- `docs/screenshots/*.png` and README images become stale: plan 013 refreshes them.
- The hero kicker reuses the project motto; keep it identical to the footer/header copy from plan 010.
