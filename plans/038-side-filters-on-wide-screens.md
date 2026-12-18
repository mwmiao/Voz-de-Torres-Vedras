# Plan 038: On very wide screens, Contratos and Reuniões put filters beside the list

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving on. If
> anything in "STOP conditions" occurs, stop and report; do not improvise. When
> done, update this plan's row in `plans/README.md`, unless a reviewer
> dispatched you and keeps the index.
>
> **Setup**: plan 035 must already be in your base. `git fetch origin`; branch
> `advisor/038-side-filters` from `origin/main` if it contains 035, otherwise
> from `advisor/035-wide-shell`. Then `npm ci`.
> `grep -n "breakpoint-ultra" src/app/globals.css` must print a match.
>
> **Drift check**: `git diff fea6ed8..HEAD -- src/app/contratos/page.tsx src/app/reunioes/page.tsx`
> The only expected difference is `max-w-6xl` → `max-w-shell`. Otherwise STOP.

## Status

- **Priority**: P2
- **Effort**: M
- **Risk**: MED
- **Depends on**: plans/035-wider-shell-on-large-screens.md
- **Category**: direction (layout)
- **Planned at**: commit `fea6ed8`, 2026-12-04

## Why this matters

On a 3440×1300 viewport the first contract row starts about 835 px down: totals
and filters are stacked above the list. From 2560 px there is room to put them in
a left column, so the table starts near the top.

## Current state

`src/app/contratos/page.tsx`, inside
`<div className="mx-auto max-w-shell space-y-8 px-4 py-8">`, in order:

1. `<dl className="grid gap-3 sm:grid-cols-2">` — two `MetricCard` totals
2. `<FilterPanel ...>` with
   `<form role="search" method="get" action="#lista" className="grid grid-cols-2 gap-3 lg:grid-cols-[2fr_auto_1fr_1fr_1fr_auto]">`
3. conditional supplier notice `<p role="status">`
4. `<section aria-labelledby={anchor.lista}>` — heading, table, pagination
5. further sections: totals, tenders, official portals (leave full width)

`src/app/reunioes/page.tsx`, inside `<section aria-labelledby={anchor.decisoes}>`:

1. `<SectionHead ...>`
2. `<div className="mt-3"><FilterPanel ...>` with form
   `className="grid grid-cols-2 gap-3 lg:grid-cols-[2fr_1fr_1fr_auto_1fr_auto]"`;
   the year input has `className="field mt-1 lg:w-24"`
3. state tabs `<nav aria-label="Decisões por estado" className="page-nav mt-3">`
4. count and last-updated row
5. list or empty state
6. `<Pagination ...>`
7. link to dossiers

`FilterPanel` is in `src/components/civic.tsx`; do not change it.
`e2e/leitura.spec.ts` requires, on a phone, the contract total above the filters
and decisions above meetings. The `ultra:` variant means ≥2560 px.

## Commands you will need

Run in Git Bash.

| Purpose | Command | Expected |
|---|---|---|
| Typecheck | `npm run typecheck` | exit 0 |
| Lint | `npm run lint` | exit 0 |
| Unit tests | `npm test` | all pass |
| Build | `export DATABASE_URL="file:$(pwd -W)/data/build-check.db" && npx prisma migrate deploy && npm run data:bootstrap && npm run build` | exit 0 |
| Browser tests | `npm run test:e2e` | all pass |

Never point `DATABASE_URL` at `data/voz-torres-vedras.db`. The e2e database has
no contracts or decisions: the browser test below only measures layout.

## Scope

**In scope**: the two page files, `e2e/ecra-largo.spec.ts`, `plans/README.md`.

**Out of scope**: queries, filter parameters, `civic.tsx`, `StackedTable.tsx`,
`ContractList.tsx`, `DecisionTable.tsx`, any change below 2560 px.

## Git workflow

Branch `advisor/038-side-filters`. Commit messages are one plain English
sentence ending with a period. Do not push or open a PR unless told to.

## Steps

### Step 1: Contratos

Wrap items 1-4:

```tsx
<div className="space-y-8 ultra:grid ultra:grid-cols-[22rem_minmax(0,1fr)] ultra:items-start ultra:gap-8 ultra:space-y-0">
  <div className="space-y-8 ultra:sticky ultra:top-28 ultra:max-h-[calc(100vh-8rem)] ultra:overflow-y-auto ultra:p-1">
    {/* items 1, 2, 3 */}
  </div>
  {/* item 4: add className="min-w-0" to the section */}
</div>
```

Append `ultra:grid-cols-1` to the totals `<dl>` and to the filter `<form>`.

**Verify**: `npm run typecheck && npm run lint` → exit 0.

### Step 2: Reuniões

After `SectionHead`, wrap items 2-7:

```tsx
<div className="ultra:grid ultra:grid-cols-[22rem_minmax(0,1fr)] ultra:items-start ultra:gap-8">
  <div className="mt-3 ultra:sticky ultra:top-28 ultra:max-h-[calc(100vh-8rem)] ultra:overflow-y-auto ultra:p-1">
    {/* FilterPanel */}
  </div>
  <div className="min-w-0">{/* items 3-7 */}</div>
</div>
```

Append `ultra:grid-cols-1` to the form and `ultra:w-full` to the year input.

**Verify**: `npm run typecheck && npm run lint && npm test` → exit 0.

### Step 3: Browser test

Add inside the 3440×1300 describe block of `e2e/ecra-largo.spec.ts`:

```ts
for (const [path, heading] of [["/contratos", "#lista"], ["/reunioes", "#decisoes"]] as const) {
  test(`${path} tem os filtros ao lado da lista`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator("main form[role=search]")).toBeVisible();
    const form = (await page.locator("main form[role=search]").boundingBox())!;
    expect(form.width).toBeLessThan(360);
    const status = path === "/reunioes" ? page.locator("nav[aria-label='Decisões por estado']") : page.locator(heading);
    expect((await status.boundingBox())!.x).toBeGreaterThan(form.x + form.width);
    expect((await status.boundingBox())!.y).toBeLessThan(650);
  });
}
```

**Verify**: build command, then `npm run test:e2e` → all pass.

### Step 4: Visual pass with real records

Serve the build-check database (`npm run start`, with `DATABASE_URL` still
exported) and view both pages at 1366×768, 2752×1100 and 3440×1300. Submit one
filter, use "Limpar filtros", and go to page 2.

**Verify**: report the `y` of the first table row on `/contratos` at 3440×1300
(`document.querySelector('tbody tr').getBoundingClientRect().top`); expected under 600.

## Done criteria

- [ ] typecheck, lint, unit tests, build and browser tests exit 0
- [ ] `e2e/leitura.spec.ts` passes unchanged
- [ ] `git status` shows only in-scope files

## STOP conditions

- The first-row target cannot be met without changing `PageHead`.
- The sticky column hides a control that cannot be reached by scrolling.

## Maintenance notes

New filter fields appear in the side column automatically; check its height on
a 1100 px tall viewport.
