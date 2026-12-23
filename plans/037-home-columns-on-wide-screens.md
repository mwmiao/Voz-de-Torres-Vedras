# Plan 037: The home page shows its sections side by side on large screens

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving on. If
> anything in "STOP conditions" occurs, stop and report; do not improvise. When
> done, update this plan's row in `plans/README.md`, unless a reviewer
> dispatched you and keeps the index.
>
> **Setup**: plan 035 must already be in your base. `git fetch origin`; branch
> `advisor/037-home-columns` from `origin/main` if it contains 035, otherwise
> from `advisor/035-wide-shell`. Then `npm ci`.
> `grep -n "breakpoint-ultra" src/app/globals.css` must print a match.
>
> **Drift check**: `git diff fea6ed8..HEAD -- src/app/page.tsx`
> The only expected difference is `max-w-6xl` → `max-w-shell`. Otherwise STOP.

## Status

- **Priority**: P2
- **Effort**: M
- **Risk**: LOW
- **Depends on**: plans/035-wider-shell-on-large-screens.md
- **Category**: direction (layout)
- **Planned at**: commit `fea6ed8`, 2026-12-04

## Why this matters

At 3440 px wide the home page is one stack about 2.4 screens tall (3160 px
measured before plan 035). Alerts, updates and records can sit in three columns
so that most of the page is visible without scrolling.

## Current state

`src/app/page.tsx` returns, in this order:

1. `<div className="hero-tiles relative">` — intro, task links, skyline
2. `<section aria-labelledby="alertas-ativos">`
3. `<BreakingNews items={news} />` (renders a section or nothing)
4. `TileRule` wrapper div
5. `<section aria-labelledby="reunioes-proximas">` with grid `mt-3 grid gap-3 md:grid-cols-2`
6. `<section aria-labelledby="ultimas">`
7. `TileRule` wrapper div
8. `<section aria-labelledby="numeros">` with `<dl className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">`
9. `<div className="mx-auto grid max-w-shell gap-8 px-4 pb-8 md:grid-cols-2">` holding "Decisões recentes" and "Contratos recentes"
10. `TileRule` wrapper div
11. conditional `<section aria-labelledby="seguranca-resumo">`

Each `TileRule` wrapper looks like
`<div className="mx-auto max-w-shell px-4 pt-8"><TileRule /></div>` (classes vary
in padding). `tests/home.test.ts` reads this file as text: keep one `h1`, five
task links and every `aria-labelledby`/`id` pair. `e2e/leitura.spec.ts` requires
the alerts to start above y=760 on a 375×812 phone.

## Target layout

- Below 1800 px: identical to today.
- 1800–2559 px (`wide`): column A (items 2, 3, 5) and column B (item 6) side by
  side; column C (items 8, 9, 11) spans both underneath.
- From 2560 px (`ultra`): A, B and C in three equal columns.

DOM order does not change, so reading and keyboard order stay the same.

## Commands you will need

Run in Git Bash.

| Purpose | Command | Expected |
|---|---|---|
| Typecheck | `npm run typecheck` | exit 0 |
| Lint | `npm run lint` | exit 0 |
| Unit tests | `npm test` | all pass |
| Build | `export DATABASE_URL="file:$(pwd -W)/data/build-check.db" && npx prisma migrate deploy && npm run data:bootstrap && npm run build` | exit 0 |
| Browser tests | `npm run test:e2e` | all pass |

Never point `DATABASE_URL` at `data/voz-torres-vedras.db`. Delete
`data/build-check.db` and `data/e2e.db` at the end.

## Scope

**In scope**: `src/app/page.tsx`, `e2e/ecra-largo.spec.ts`, `plans/README.md`.

**Out of scope**: queries, wording, `civic.tsx`, `BreakingNews.tsx`, `Skyline.tsx`.

## Git workflow

Branch `advisor/037-home-columns`. Commit messages are one plain English
sentence ending with a period. Do not push or open a PR unless told to.

## Steps

### Step 1: Wrap the sections in three columns

After the hero, wrap everything in:

```tsx
<div className="mx-auto max-w-shell wide:grid wide:grid-cols-2 wide:items-start ultra:grid-cols-3">
  <div className="min-w-0">{/* items 2, 3, 4, 5 */}</div>
  <div className="min-w-0">{/* items 6, 7 */}</div>
  <div className="min-w-0 wide:col-span-2 ultra:col-span-1">{/* items 8, 9, 10, 11 */}</div>
</div>
```

Then:

- append `wide:hidden` to the three `TileRule` wrapper divs
- column B's section (`ultimas`): append `wide:pt-6`
- meetings grid: append `wide:grid-cols-1`
- metrics `<dl>`: append `ultra:grid-cols-2`
- item 9 grid: append `ultra:grid-cols-1`
- `numeros` section: append `wide:pt-6`

**Verify**: `npm run typecheck && npm run lint && npm test` → exit 0.

### Step 2: Browser test

Add inside the 3440×1300 describe block of `e2e/ecra-largo.spec.ts`:

```ts
test("o início mostra três colunas", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#alertas-ativos")).toBeVisible();
  const a = (await page.locator("#alertas-ativos").boundingBox())!;
  const b = (await page.locator("#ultimas").boundingBox())!;
  const c = (await page.locator("#numeros").boundingBox())!;
  expect(b.x).toBeGreaterThan(a.x + 500);
  expect(c.x).toBeGreaterThan(b.x + 500);
  expect(Math.max(a.y, b.y, c.y) - Math.min(a.y, b.y, c.y)).toBeLessThan(80);
});
```

**Verify**: build command, then `npm run test:e2e` → all pass.

### Step 3: Visual pass

View `/` at 375×812, 1366×768, 1920×1000 and 3440×1300 using the build-check
database (it has real records). Check column tops align, nothing overflows a
column, and the narrow sizes look as before.

**Verify**: report the page height at 3440×1300
(`document.documentElement.scrollHeight`); expected under 2200.

## Done criteria

- [ ] typecheck, lint, unit tests, build and browser tests exit 0
- [ ] `tests/home.test.ts` and `e2e/leitura.spec.ts` pass unchanged
- [ ] `git status` shows only in-scope files

## STOP conditions

- The section list in `page.tsx` differs from "Current state" (a new section
  would need a column decision).
- One column ends up more than twice as tall as the others with real data and a
  page height above 2200: report the three heights instead of reshuffling.

## Maintenance notes

A new home section must be placed in one of the three column wrappers.
