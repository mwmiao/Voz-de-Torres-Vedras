# Plan 036: The Segurança map and list use the height and width of large screens

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving on. If
> anything in "STOP conditions" occurs, stop and report; do not improvise. When
> done, update this plan's row in `plans/README.md`, unless a reviewer
> dispatched you and keeps the index.
>
> **Setup**: plan 035 must already be in your base. `git fetch origin`; branch
> `advisor/036-wide-map` from `origin/main` if it contains 035, otherwise from
> `advisor/035-wide-shell`. Then `npm ci`.
>
> **Check first**: `grep -n "breakpoint-wide\|max-w-shell" src/app/globals.css`
> must print matches. If not, STOP.
>
> **Drift check**: `git diff --stat fea6ed8..HEAD -- src/components/IncidentMap.tsx src/components/IncidentList.tsx src/components/IncidentExplorer.tsx`
> On any change, compare with "Current state"; on a mismatch, STOP.

## Status

- **Priority**: P1
- **Effort**: S
- **Risk**: MED
- **Depends on**: plans/035-wider-shell-on-large-screens.md
- **Category**: direction (layout)
- **Planned at**: commit `fea6ed8`, 2026-12-04

## Why this matters

On a 3440×1440 screen the map is about 662×520 px, under 8% of the visible area,
and the incident list beside it stops at 560 px high. After plan 035 the page is
wider but the map keeps its fixed height. The map should grow in both directions
and the list should keep a comfortable fixed width at the same height.

## Current state

`src/components/IncidentMap.tsx` (the returned element, near line 385):

```tsx
className="incident-map h-[45vh] min-h-[320px] w-full rounded-lg border border-line md:h-[520px]"
```

`src/components/IncidentList.tsx:19`:

```tsx
<ol className="mt-2 space-y-2 p-1 lg:max-h-[560px] lg:overflow-y-auto">
```

`src/components/IncidentExplorer.tsx` (near line 201):

```tsx
<div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
  <div id="mapa-ocorrencias" className="space-y-2">  ...map, notes...
  <section aria-labelledby="lista-ocorrencias" className="min-w-0" ...>  ...list...
```

The `wide:` (≥1800 px) and `ultra:` (≥2560 px) variants exist after plan 035.
The map is Leaflet; it reads its container size when created and on window
resize, so a CSS-only height change needs no JavaScript.

Privacy rule that must not change: map locations are approximate; do not touch
zoom limits (`minZoom`, `maxZoom`), markers or precision logic.

## Commands you will need

Run in Git Bash.

| Purpose | Command | Expected |
|---|---|---|
| Typecheck | `npm run typecheck` | exit 0 |
| Lint | `npm run lint` | exit 0 |
| Unit tests | `npm test` | all pass |
| Build | `export DATABASE_URL="file:$(pwd -W)/data/build-check.db" && npx prisma migrate deploy && npm run data:bootstrap && npm run build` | exit 0 |
| Browser tests | `npm run test:e2e` | all pass |

Never point `DATABASE_URL` at `data/voz-torres-vedras.db`. The browser tests
seed two incidents into `data/e2e.db` themselves. Delete both files at the end.

## Scope

**In scope**: `src/components/IncidentMap.tsx` (class string only),
`src/components/IncidentList.tsx` (class string only),
`src/components/IncidentExplorer.tsx` (class string only),
`e2e/ecra-largo.spec.ts`, `plans/README.md`.

**Out of scope**: map behaviour, `incidents.css`, filters, legend, ingestion.

## Git workflow

Branch `advisor/036-wide-map`. Commit messages are one plain English sentence
ending with a period. Do not push or open a PR unless told to.

## Steps

### Step 1: Three class changes

- Explorer grid: append `wide:grid-cols-[minmax(0,1fr)_32rem]`
- Map: append `wide:h-[clamp(520px,70vh,1000px)]`
- List `<ol>`: append `wide:max-h-[clamp(560px,70vh,1040px)]`

**Verify**: `npm run typecheck && npm run lint && npm test` → exit 0.

### Step 2: Browser tests

Add inside the 3440×1300 describe block of `e2e/ecra-largo.spec.ts`:

```ts
test("o mapa ocupa o espaço e a lista fica ao lado", async ({ page }) => {
  await page.goto("/seguranca");
  await expect(page.locator("path.leaflet-interactive").first()).toBeAttached({ timeout: 15_000 });
  const map = (await page.locator(".incident-map").boundingBox())!;
  const list = (await page.locator("section[aria-labelledby=lista-ocorrencias]").boundingBox())!;
  expect(map.width).toBeGreaterThan(1600);
  expect(map.height).toBeGreaterThan(850);
  expect(list.width).toBeGreaterThan(480);
  expect(list.width).toBeLessThan(540);
  expect(list.x).toBeGreaterThan(map.x + map.width);
});

test("o primeiro enquadramento do mapa é o mesmo de «Ver tudo»", async ({ page }) => {
  await page.goto("/seguranca");
  await expect(page.locator("path.leaflet-interactive").first()).toBeAttached({ timeout: 15_000 });
  await page.waitForTimeout(1000);
  const first = await page.locator(".incident-map").getAttribute("data-zoom");
  await page.getByRole("button", { name: "Ver tudo: o concelho inteiro" }).click();
  await page.waitForTimeout(1000);
  expect(await page.locator(".incident-map").getAttribute("data-zoom")).toBe(first);
});
```

**Verify**: build command, then `npm run test:e2e` → all pass.

### Step 3: Visual pass with markers

Start the app on the e2e database (`node e2e/serve.mjs`, port 1401) and view
`/seguranca` at 1920×1000 and 3440×1300. Check: the whole concelho is visible
and fills the map height; the group marker opens the list; "Ver tudo" works.

**Verify**: report what you saw at each size.

## Done criteria

- [ ] typecheck, lint, unit tests, build and browser tests exit 0
- [ ] `e2e/seguranca.spec.ts` passes unchanged
- [ ] `git status` shows only in-scope files

## STOP conditions

- The map shows grey areas or a cut-off concelho at 3440 px that class changes
  alone cannot fix (it would need `invalidateSize` or different bounds).
- The seed no longer produces one group marker at the wide initial zoom and an
  existing test fails because of it.

## Maintenance notes

The map and list heights are meant to stay close: change them together.
