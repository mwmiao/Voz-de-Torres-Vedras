# Plan 034: The home page skyline keeps its shape on wide screens

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving on. If
> anything in "STOP conditions" occurs, stop and report; do not improvise. When
> done, update this plan's row in `plans/README.md`, unless a reviewer
> dispatched you and keeps the index.
>
> **Setup**: work on a new branch from the remote main branch, not from the local
> checkout (it is behind): `git fetch origin`, then
> `git switch -c advisor/034-skyline-wide origin/main`, then `npm ci`.
>
> **Drift check**: `git diff --stat fea6ed8..HEAD -- src/components/Skyline.tsx e2e`
> If `Skyline.tsx` changed, compare it with "Current state"; on a mismatch, STOP.

## Status

- **Priority**: P1
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none
- **Category**: bug
- **Planned at**: commit `fea6ed8`, 2026-12-04

## Why this matters

The home page draws a decorative landscape with a walled castle. The SVG uses
`preserveAspectRatio="xMidYMax slice"` on a 1200×160 viewBox, in a box that is
at most 128 px tall. At 3440 px wide it scales by 2.87 and only the bottom
44 viewBox units stay visible: the towers and battlements are cut off and the
wall shows as a solid blue block about 750 px wide. The towers start being cut
at about 1480 px, so 1920 px screens are affected too.

## Current state

`src/components/Skyline.tsx` (whole file):

```tsx
/** Silhueta decorativa e genérica: colinas, vinha e uma muralha ameada ao longe. Não representa nenhum símbolo oficial. */
export function Skyline({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 1200 160"
      preserveAspectRatio="xMidYMax slice"
      width="100%"
      className={className}
    >
      <defs>
        <pattern id="skyline-merlons" width="20" height="10" patternUnits="userSpaceOnUse">
          <rect width="10" height="10" fill="#1f3f8a" />
        </pattern>
      </defs>
      <g fill="#1f3f8a" fillOpacity="0.35">
        <path d="M0 160V96C120 70 220 76 340 94S560 116 700 92 960 56 1080 78 1160 92 1200 88V160Z" />
      </g>
      <g fill="#1f3f8a">
        <rect x="560" y="98" width="260" height="62" />
        <rect x="560" y="88" width="260" height="10" fill="url(#skyline-merlons)" />
        <rect x="540" y="66" width="44" height="94" />
        <rect x="540" y="56" width="44" height="10" fill="url(#skyline-merlons)" />
        <rect x="796" y="66" width="44" height="94" />
        <rect x="796" y="56" width="44" height="10" fill="url(#skyline-merlons)" />
      </g>
      <g fill="#1f3f8a" fillOpacity="0.35">
        <path d="M0 160V128C200 108 380 126 560 132S900 116 1200 126V160Z" />
      </g>
      <g stroke="#1f3f8a" strokeWidth="2" fill="none">
        <path d="M0 140C200 126 380 138 560 144S900 132 1200 140" />
        <path d="M0 152C200 140 380 150 560 156S900 146 1200 152" />
      </g>
    </svg>
  );
}
```

It is used once, in `src/app/page.tsx`:
`<Skyline className="relative mt-2 hidden h-24 w-full sm:block md:h-32" />`.

Conventions: code comments are in European Portuguese. The project is not the
Município: never add the brasão or any official symbol.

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

**In scope**: `src/components/Skyline.tsx`, `e2e/ecra-largo.spec.ts`
(create, or append if it exists), `plans/README.md` (status row).

**Out of scope**: `src/app/page.tsx`, `globals.css`, files under `public/`.

## Git workflow

Branch `advisor/034-skyline-wide`. Commit messages are one plain English
sentence ending with a period, for example "Fix hidden and rejected headlines,
and keep database error text out of the public copy." Do not push or open a PR
unless told to.

## Steps

### Step 1: Split the drawing so hills stretch and the castle does not

Rewrite the SVG so that:

- The outer `<svg>` keeps `aria-hidden`, `focusable`, `width="100%"` and
  `className`, and has **no** `viewBox` or `preserveAspectRatio`.
- Inside it, three nested `<svg width="100%" height="100%" viewBox="0 0 1200 160">`
  elements, in this paint order:
  1. back hill (first path): `preserveAspectRatio="none"`
  2. castle (the `<defs>` pattern and the six rects):
     `preserveAspectRatio="xMidYMax meet"`, with `data-castle=""`
  3. front hill and the two stroked lines: `preserveAspectRatio="none"`;
     add `vectorEffect="non-scaling-stroke"` to both stroked paths.
- Keep every path, rect, colour and opacity value unchanged.

Update the doc comment to say in Portuguese that the hills stretch to the width
and the castle keeps its proportions.

**Verify**: `npm run typecheck && npm run lint && npm test` → exit 0.

### Step 2: Add a browser test

In `e2e/ecra-largo.spec.ts` (if the file already exists, add a `test` inside its
describe block and do not duplicate `test.use`):

```ts
import { expect, test } from "@playwright/test";

test.describe("Ecrã largo (3440×1440)", () => {
  test.use({ viewport: { width: 3440, height: 1300 } });

  test("o castelo do início mantém as proporções", async ({ page }) => {
    await page.goto("/");
    const castle = page.locator("svg[data-castle]");
    await expect(castle).toBeAttached();
    // As torres (y = 56 no desenho) ficam dentro da faixa e o conjunto não se alarga com o ecrã.
    const sizes = await castle.evaluate((element) => {
      const outer = element.parentElement!.getBoundingClientRect();
      const rects = [...element.querySelectorAll(":scope > g > rect")].map((rect) => rect.getBoundingClientRect());
      return {
        top: Math.min(...rects.map((r) => r.top)) - outer.top,
        width: Math.max(...rects.map((r) => r.right)) - Math.min(...rects.map((r) => r.left)),
      };
    });
    expect(sizes.top).toBeGreaterThan(0);
    expect(sizes.width).toBeLessThan(320);
  });
});
```

**Verify**: build command, then `npm run test:e2e` → all pass, including the new test.

### Step 3: Look at it

With the built app running through the e2e server or a preview, view `/` at
widths 700, 1366, 1920 and 3440. The castle must show both towers with
battlements, centred slightly right, and the hills must reach both edges.

**Verify**: report one sentence per width.

## Done criteria

- [ ] typecheck, lint, unit tests, build and browser tests all exit 0
- [ ] `grep -n "slice" src/components/Skyline.tsx` returns nothing
- [ ] `git status` shows only in-scope files changed

## STOP conditions

- `Skyline` is used somewhere other than `src/app/page.tsx`.
- The battlement pattern stops rendering after nesting and one fix attempt.

## Maintenance notes

Any new landmark added to the drawing belongs in the `meet` layer; only shapes
that can stretch without looking wrong belong in the `none` layers.
