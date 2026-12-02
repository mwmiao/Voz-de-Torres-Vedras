# Plan 018: Phone readers reach alerts, decisions and totals sooner

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving on. If anything in "STOP conditions" occurs, stop and report. When done, update this plan's row in `plans/README.md`, unless a reviewer told you they maintain the index.
>
> **Drift check (run first)**: `git diff --stat 72ec49d..HEAD -- src/app/page.tsx src/app/globals.css src/app/reunioes/page.tsx src/app/contratos/page.tsx e2e`
> Changes from plans 014 and 016 are expected. If the structures quoted below differ, stop.

## Status

- **Priority**: P1
- **Effort**: M
- **Risk**: MED (layout)
- **Depends on**: none (if 014/016 are done, build on them)
- **Category**: dx (readability)
- **Planned at**: commit `72ec49d`, 2026-12-02

## Why this matters

At 375×812 the home page's alerts heading starts at about 930 px, so the first screen is only header, intro and menu tiles. On `/reunioes` the first decision starts at about 2 000 px because recent meetings and filters come first, and the home tile "O que foi decidido" lands at the top of that page. `/contratos` shows the filter form before the totals.

## Current state

`src/app/page.tsx`:
- `const TASKS = [` (line 20) has five entries; the first is `{ href: "/reunioes", title: "O que foi decidido", text: "Reuniões, votos e documentos" }`.
- Task tile text (about line 97): `<span className="block text-sm text-muted">{task.text}</span>`
- Decorative art (about line 105): `<Skyline className="relative mt-2 block h-24 w-full md:h-32" />`

`src/app/globals.css` (about lines 170-190): `.task-link { … padding: 0.85rem 1rem; … }` and `.task-link::before { … }` draws a tile glyph above each title. `scroll-padding-top` is already set, so anchor links clear the sticky header.

`src/app/reunioes/page.tsx`:
- line 70: `const { nav, id: anchor } = pageSections({ reunioes: "Reuniões", decisoes: "Decisões" });`
- inside `<div className="mx-auto max-w-6xl space-y-10 px-4 py-8">`: first `<section aria-labelledby={anchor.reunioes}>` (title "Reuniões recentes"), then `<section aria-labelledby={anchor.decisoes}>`.

`src/app/contratos/page.tsx`, inside the main container, in order: `<FilterPanel …>…</FilterPanel>`, the `{params.fornecedor ? (<p … role="status">…) : null}` notice, then `<dl className="grid gap-3 sm:grid-cols-2">` with two `MetricCard`s, then the list section.

Constraints:
- A documented decision in `civic.tsx`: filters are "sempre à vista, por cima da lista que filtram". Do not hide or collapse filters.
- `tests/home.test.ts` requires exactly one `<h1>`, five `href: "` entries in `TASKS`, and the existing `aria-labelledby`/`id` pairs.
- CI curls `/` for "com fontes oficiais" and `/reunioes` for "Edital".

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Install (fresh worktree) | `npm ci` | exit 0 |
| Typecheck / lint / tests | `npm run typecheck && npm run lint && npm test` | exit 0 |
| Browser tests | `npm run build && npm run test:e2e` | all pass (uses a throwaway `data/e2e.db`) |

## Scope

**In scope**: `src/app/page.tsx`, `src/app/globals.css` (task-link rules only), `src/app/reunioes/page.tsx`, `src/app/contratos/page.tsx`, `e2e/leitura.spec.ts` (create).
**Out of scope**: `Header.tsx`, `Skyline.tsx`, `FilterPanel`, theme tokens, `e2e/seed.ts`.

## Git workflow

Branch `advisor/018-content-first`. Message style: one imperative English sentence. Do not push or merge.

## Steps

### Step 1: Compact the home hero below the `sm` breakpoint
- Task text span: `className="hidden text-sm text-muted sm:block"`.
- Skyline: `className="relative mt-2 hidden h-24 w-full sm:block md:h-32"`.
- In `globals.css`, after the `.task-link:hover` rule:
```css
@media (max-width: 639px) {
  .task-link { padding: 0.6rem 0.75rem; }
  .task-link::before { display: none; }
}
```
- Change the first task `href` to `"/reunioes#decisoes"`.

**Verify**: `npm test` → all pass.

### Step 2: Decisions first on `/reunioes`
Move the whole decisions `<section>` above the meetings `<section>`, and write `pageSections({ decisoes: "Decisões", reunioes: "Reuniões" })`. Change nothing inside the sections.

### Step 3: Totals first on `/contratos`
Move the `<dl>` with the two `MetricCard`s to be the first child of the main container, above `FilterPanel`. The supplier notice stays after the filter panel.

**Verify**: `npm run typecheck && npm run lint` → exit 0.

### Step 4: Browser test
Create `e2e/leitura.spec.ts`, modelled on `e2e/seguranca.spec.ts`:
```ts
import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 375, height: 812 } });

test.describe("Leitura no telemóvel", () => {
  test("os alertas aparecem no primeiro ecrã", async ({ page }) => {
    await page.goto("/");
    const box = await page.locator("#alertas-ativos").boundingBox();
    expect(box!.y).toBeLessThan(760);
  });

  test("as decisões vêm antes das reuniões", async ({ page }) => {
    await page.goto("/reunioes");
    const decisions = await page.locator("#decisoes").boundingBox();
    const meetings = await page.locator("#reunioes").boundingBox();
    expect(decisions!.y).toBeLessThan(meetings!.y);
  });

  test("o total dos contratos vem antes dos filtros", async ({ page }) => {
    await page.goto("/contratos");
    const total = await page.locator("main dl").first().boundingBox();
    const filters = await page.locator("main form[role=search]").boundingBox();
    expect(total!.y).toBeLessThan(filters!.y);
  });
});
```
**Verify**: `npm run build && npm run test:e2e` → all pass, 3 new. Run `npx playwright install chromium` first if needed.

## Done criteria

- [ ] All commands above exit 0
- [ ] `git grep -n '"/reunioes#decisoes"' -- src/app/page.tsx` returns one line
- [ ] Only in-scope files changed (plus `plans/README.md`)

## STOP conditions

- The alerts test fails after Step 1: report the measured `y`; do not remove content, shrink fonts or reorder the home sections to force it.
- Playwright cannot be installed or run.

## Maintenance notes

Anything added to the home hero pushes alerts down; the browser test guards that. Reviewer: look at `/`, `/reunioes` and `/contratos` at 375 px and at desktop width. `docs/screenshots/` may need refreshing later (not part of this plan).
