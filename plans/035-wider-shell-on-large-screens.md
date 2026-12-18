# Plan 035: The page widens in steps on large screens

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving on. If
> anything in "STOP conditions" occurs, stop and report; do not improvise. When
> done, update this plan's row in `plans/README.md`, unless a reviewer
> dispatched you and keeps the index.
>
> **Setup**: `git fetch origin`, then
> `git switch -c advisor/035-wide-shell origin/main`, then `npm ci`. Do not work
> from the local checkout's branch: it is behind.
>
> **Drift check**: `git diff --stat fea6ed8..HEAD -- src e2e`
> Changes to `Skyline.tsx` alone are expected (plan 034). For other changes in
> the files listed under Scope, compare with "Current state"; on a mismatch, STOP.

## Status

- **Priority**: P1
- **Effort**: M
- **Risk**: MED
- **Depends on**: none
- **Category**: direction (layout)
- **Planned at**: commit `fea6ed8`, 2026-12-04

## Why this matters

The maintainer uses a 3440×1440 monitor at 100% scaling. Every page, the header
and the footer are capped at `max-w-6xl` (1152 px), which is 33% of that width
and leaves about 2288 px blank. This plan introduces one shared width that stays
at 1152 px below 1800 px, grows to 1600 px from 1800 px, and to 2304 px from
2560 px. Paragraphs keep a readable line length. Plans 036-039 build on the two
new breakpoints.

## Current state

- `max-w-6xl` appears **31 times in 20 files** under `src/`: the pages in
  `src/app/**/page.tsx`, `src/app/loading.tsx`, and
  `src/components/{Header,Footer,BreakingNews,labels}.tsx`. Each is used as
  `mx-auto max-w-6xl ... px-4`.
- `src/app/globals.css` starts with `@import "tailwindcss";` and an `@theme {`
  block of colour, font and radius tokens (Tailwind v4, no config file).
- `src/components/Header.tsx`, inside `<header>`:

```tsx
<div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2">
  <div className="flex items-center gap-4"> ...logo and tagline... </div>
  <div className="lg:hidden"> ...menu button... </div>
  <form role="search" method="get" action="/resumos" className="order-3 flex w-full gap-2 lg:order-none lg:w-80">
  ...
  <nav id="navegacao" aria-label="Principal" className={`${open ? "block" : "hidden"} order-4 w-full lg:block`}>
```

- `tests/theme.test.ts` reads colour tokens from the text between `@theme` and
  the first `}` after it.

Conventions: comments in European Portuguese; Tailwind utilities in JSX, shared
rules in `globals.css`. This is Next.js 16: read `node_modules/next/dist/docs/`
before using any Next API (this plan should need none).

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
`data/build-check.db` and `data/e2e.db` when finished.

## Scope

**In scope**: `src/app/globals.css`, the 20 files containing `max-w-6xl`
(class strings only, plus the two Header changes in step 3),
`e2e/ecra-largo.spec.ts` (create, or append), `plans/README.md`.

**Out of scope**: root font size, colours, `src/app/metodo`,
`src/app/privacidade` (they use their own `max-w-3xl` reading column),
`src/components/incidents.css`, per-page grid changes (plans 036-039).

## Git workflow

Branch `advisor/035-wide-shell`. Commit messages are one plain English sentence
ending with a period. Do not push or open a PR unless told to.

## Steps

### Step 1: Add breakpoints, the shell width and a line-length guard

In `src/app/globals.css`, inside the existing `@theme` block (no braces inside
it), add:

```css
  --breakpoint-wide: 112.5rem; /* 1800px */
  --breakpoint-ultra: 160rem; /* 2560px */
```

After the `@theme` block add:

```css
/* Largura comum das páginas: cresce em dois degraus nos ecrãs largos. */
@utility max-w-shell {
  max-width: 72rem;
  @media (width >= 112.5rem) { max-width: 100rem; }
  @media (width >= 160rem) { max-width: 144rem; }
}

/* Em ecrãs largos, o texto corrido não acompanha a largura da página. Na camada base, as classes max-w-* continuam a mandar. */
@layer base {
  @media (width >= 112.5rem) {
    main p { max-width: 90ch; }
  }
}
```

**Verify**: `npm test` → all pass (including `tests/theme.test.ts`).

### Step 2: Replace the fixed width

Replace every `max-w-6xl` under `src/` with `max-w-shell`.

**Verify**: `grep -rn "max-w-6xl" src` → no output;
`grep -rno "max-w-shell" src --include=*.tsx | wc -l` → 31.

### Step 3: Put the header on one row from 2560 px

In `Header.tsx`:

- search form: append `ultra:order-5`
- nav: append `ultra:order-none ultra:w-auto`

Resulting visual order from 2560 px: logo, navigation, search. Below 2560 px
nothing changes. Do not reorder the DOM.

**Verify**: `npm run typecheck && npm run lint` → exit 0.

### Step 4: Browser tests

In `e2e/ecra-largo.spec.ts` (create with this shape, or add the tests inside the
existing describe block):

```ts
import { expect, test } from "@playwright/test";

test.describe("Ecrã largo (3440×1440)", () => {
  test.use({ viewport: { width: 3440, height: 1300 } });

  for (const path of ["/", "/contratos", "/reunioes", "/seguranca", "/metricas", "/camara"]) {
    test(`${path} usa a largura do ecrã sem deslocamento horizontal`, async ({ page }) => {
      await page.goto(path);
      await expect(page.locator("main h1")).toBeVisible();
      const header = (await page.locator("header > div").nth(1).boundingBox())!;
      expect(header.width).toBeGreaterThan(2200);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    });
  }

  test("o cabeçalho cabe numa linha", async ({ page }) => {
    await page.goto("/");
    expect((await page.locator("header").boundingBox())!.height).toBeLessThan(95);
  });
});

test.describe("Ecrã de portátil", () => {
  test.use({ viewport: { width: 1366, height: 768 } });

  test("a largura fica como antes", async ({ page }) => {
    await page.goto("/");
    expect((await page.locator("header > div").nth(1).boundingBox())!.width).toBe(1152);
  });
});
```

**Verify**: build command, then `npm run test:e2e` → all pass.

### Step 5: Visual pass

View every route linked from the header and footer, plus one dossier, one
meeting and one elected person, at 1920×1000 and 3440×1300. Look for: lines of
text longer than about 100 characters, content stuck to one side, stretched
images. Do not fix per-page grid emptiness (plans 036-039 do that).

**Verify**: list in your report each page with a long-line problem outside a
`<p>` (for example in `li` or `dd`). Fix only by adding `max-w-3xl` to that
element, and only in a file already in scope.

## Done criteria

- [ ] typecheck, lint, unit tests, build and browser tests exit 0
- [ ] `grep -rn "max-w-6xl" src` returns nothing
- [ ] `git status` shows only in-scope files
- [ ] Existing specs `e2e/seguranca.spec.ts` and `e2e/leitura.spec.ts` pass unchanged

## STOP conditions

- `@utility` with nested `@media` fails to build.
- The `max-w-6xl` count differs from 31 by more than 3: new pages appeared; report them.
- An existing browser test fails after two fix attempts.

## Maintenance notes

New pages must use `max-w-shell`. Windows scaling lowers the CSS width: a 3440 px
monitor at 125% is 2752 px (still `ultra`), at 150% it is 2293 px (only `wide`).
Larger base text on ultrawide screens was deliberately left out; it would change
every rem-based size and should be decided on its own.
