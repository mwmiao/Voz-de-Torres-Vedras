# Plan 039: Eleitos and Métricas use more columns on large screens

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving on. If
> anything in "STOP conditions" occurs, stop and report; do not improvise. When
> done, update this plan's row in `plans/README.md`, unless a reviewer
> dispatched you and keeps the index.
>
> **Setup**: plan 035 must already be in your base. `git fetch origin`; branch
> `advisor/039-wide-grids` from `origin/main` if it contains 035, otherwise from
> `advisor/035-wide-shell`. Then `npm ci`.
> `grep -n "breakpoint-ultra" src/app/globals.css` must print a match.
>
> **Drift check**: `git diff fea6ed8..HEAD -- src/app/camara/page.tsx src/app/metricas/page.tsx`
> The only expected difference is `max-w-6xl` → `max-w-shell`. Otherwise STOP.

## Status

- **Priority**: P3
- **Effort**: S
- **Risk**: LOW
- **Depends on**: plans/035-wider-shell-on-large-screens.md
- **Category**: direction (layout)
- **Planned at**: commit `fea6ed8`, 2026-12-04

## Why this matters

After plan 035 the pages are up to 2304 px wide, but card grids stop at two or
three columns, so cards become very wide and the pages stay long.

## Current state

`src/app/camara/page.tsx`:

- executive cards: `<ul className="mt-3 grid gap-3 md:grid-cols-2 lg:grid-cols-3">`
- assembly names: `<ul className="mt-2 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2 lg:grid-cols-3">`
- committees: `<div className="mt-3 grid gap-3 md:grid-cols-2">`

`src/app/metricas/page.tsx`, inside
`<div className="mx-auto max-w-shell space-y-10 px-4 py-8">`, in order: CSV link
row; section `contratos` (three cards and three bar charts, keep as is); then four
consecutive sections with `aria-labelledby={anchor.reunioes}`,
`{anchor.orcamento}`, `{anchor.documentos}`, `{anchor.atualizacao}`; then a
`Disclosure`.

Variants: `wide:` ≥1800 px, `ultra:` ≥2560 px.

## Commands you will need

Run in Git Bash.

| Purpose | Command | Expected |
|---|---|---|
| Typecheck | `npm run typecheck` | exit 0 |
| Lint | `npm run lint` | exit 0 |
| Unit tests | `npm test` | all pass |
| Build | `export DATABASE_URL="file:$(pwd -W)/data/build-check.db" && npx prisma migrate deploy && npm run data:bootstrap && npm run build` | exit 0 |
| Browser tests | `npm run test:e2e` | all pass |

Never point `DATABASE_URL` at `data/voz-torres-vedras.db`.

## Scope

**In scope**: the two page files, `e2e/ecra-largo.spec.ts`, `plans/README.md`.

**Out of scope**: wording, ordering of people (the directory is deliberately
neutral), `Bars.tsx`, `civic.tsx`.

## Git workflow

Branch `advisor/039-wide-grids`. Commit messages are one plain English sentence
ending with a period. Do not push or open a PR unless told to.

## Steps

### Step 1: Eleitos

Append: executive `wide:grid-cols-4 ultra:grid-cols-5`; assembly
`wide:grid-cols-4 ultra:grid-cols-6`; committees
`wide:grid-cols-3 ultra:grid-cols-4`.

**Verify**: `npm run typecheck && npm run lint` → exit 0.

### Step 2: Métricas

Wrap the four sections `reunioes`, `orcamento`, `documentos`, `atualizacao` in:

```tsx
<div className="space-y-10 ultra:grid ultra:grid-cols-2 ultra:items-start ultra:gap-10 ultra:space-y-0">
```

Add `className="min-w-0"` to each of those four sections. Keep their order.

**Verify**: `npm run typecheck && npm run lint && npm test` → exit 0.

### Step 3: Browser test

Add inside the 3440×1300 describe block of `e2e/ecra-largo.spec.ts`:

```ts
test("as métricas ficam em duas colunas", async ({ page }) => {
  await page.goto("/metricas");
  await expect(page.locator("#reunioes")).toBeVisible();
  const a = (await page.locator("#reunioes").boundingBox())!;
  const b = (await page.locator("#orcamento").boundingBox())!;
  expect(b.x).toBeGreaterThan(a.x + 900);
  expect(Math.abs(b.y - a.y)).toBeLessThan(10);
});
```

**Verify**: build command, then `npm run test:e2e` → all pass.

### Step 4: Visual pass with real records

Serve the build-check database (`npm run start`) and view `/camara` and
`/metricas` at 1366×768, 1920×1000 and 3440×1300. Check that the documents table
fits its column without horizontal scrolling at 3440.

**Verify**: report both page heights at 3440×1300.

## Done criteria

- [ ] typecheck, lint, unit tests, build and browser tests exit 0
- [ ] `git status` shows only in-scope files

## STOP conditions

- The metrics page no longer has those four consecutive sections.
- The browser test fails because the e2e database renders no metrics sections:
  report it; do not change the seed.

## Maintenance notes

A new metrics section goes inside the two-column wrapper unless it holds a
three-chart row like `contratos`.
