# Plan 010: Give the site a brand mark, an "edital" masthead and a tile-bordered footer

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving to the next step. If anything in the "STOP conditions" section occurs, stop and report — do not improvise. When done, update the status row for this plan in `plans/README.md` — unless a reviewer dispatched you and told you they maintain the index.
>
> **Drift check (run first)**: `git diff --stat 7c6fed0..HEAD -- src/components/Header.tsx src/components/Footer.tsx public/icon.svg src/app/layout.tsx`
> On mismatch with "Current state", STOP. Confirm plans 008 and 009 are DONE (tokens and `.tile-bg`, `.ameias-edge`, `.calcada-rule`, `.edital-rule` exist in `src/app/globals.css`).

## Status

- **Priority**: P1
- **Effort**: M
- **Risk**: LOW
- **Depends on**: plans/008-design-tokens-and-type.md, plans/009-pattern-kit.md
- **Category**: direction (design identity)
- **Planned at**: commit `7c6fed0`, 2026-11-30

## Design brief (shared by plans 008–013, repeated so this file stands alone)

Civic transparency site for Torres Vedras (Portugal), pt-PT copy. Goal: personal Torres Vedras / Portuguese-municipality identity. Direction **"Azulejo & Edital"**: azulejo (cobalt tile patterns), the municipal *edital* (notice board: serif, ruled lines, paper), plus generic references only: castle *ameias* (battlements), Linhas de Torres (fortification lines), *telha* terracotta accent, limestone/vine Oeste landscape.

**Hard constraints**: (1) Independent project ("Não é um serviço do Município"). **Never use or imitate the brasão / Câmara logo or look like the official site.** (2) No accessibility regression: 44px targets, 3px focus ring, AA contrast, meaning never colour-only, reduced motion; decoration `aria-hidden`. (3) CSP: `img-src 'self' data: blob: …`, `font-src 'self'`, `style-src 'self' 'unsafe-inline'` — same-origin or `data:` assets only. (4) Do not invent facts about Torres Vedras. (5) Next.js 16.4.3 has breaking changes: read `node_modules/next/dist/docs/01-app/01-getting-started/14-metadata-and-og-images.md` before adding icon/OG files.

## Why this matters

The header and footer appear on every page, and today they are a plain serif text wordmark on paper and a small grey footer. A real mark (a tile with a battlement silhouette), a masthead that reads like the head of a municipal notice, and a footer that states independence loudly give the site a face and also protect against being mistaken for the official Câmara site.

## Current state

- `src/components/Header.tsx` (78 lines, client component) — sticky header; logo is text only:

```tsx
<header className="sticky top-0 z-40 border-b border-line bg-paper">
  <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2">
    <Link href="/" className="py-1 font-serif text-xl font-semibold no-underline">Voz de Torres Vedras</Link>
    <div className="lg:hidden"> …Menu button… </div>
    <form role="search" method="get" action="/resumos" …search…/>
    <nav id="navegacao" aria-label="Principal" …><ul>{LINKS.map(… className="nav-link" …)}</ul></nav>
```
  Keep: `LINKS` array, `usePathname` current-page logic, mobile menu button with `aria-expanded`/`aria-controls="navegacao"`, Escape-to-close, search form (`role="search"`, `action="/resumos"`, input name `q`). `scroll-padding-top: 8.5rem` in `globals.css` depends on header height — if the header becomes taller, update it.
- `src/components/Footer.tsx` (22 lines): `<footer className="mt-16 border-t border-line bg-surface">`, two columns, text «Registos · Dados · Fontes», independence sentence, nav links to `/resumos`, `/estado-das-fontes`, `/metodo`, `/privacidade`.
- `public/icon.svg`: a 64×64 `#1b4965` rounded square with a map-pin shape (generic, no identity). README references it (`<img src="public/icon.svg">`).
- `src/app/layout.tsx`: no `icons`/OG image configured; Next serves `public/icon.svg` only if referenced or via `src/app/icon.svg`. Check `ls src/app | grep -i icon` first (none today).
- Existing browser test `e2e/seguranca.spec.ts` may use header links by name; do not rename link labels.

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Typecheck / Lint / Unit | `npm run typecheck`, `npm run lint`, `npm test` | exit 0 |
| Build + e2e | `npm run build` then `npm run test:e2e` | pass |

## Scope

**In scope**: `src/components/Logo.tsx` (create), `src/components/Header.tsx`, `src/components/Footer.tsx`, `public/icon.svg`, `src/app/icon.svg` (create, copy of the new icon), `src/app/layout.tsx` (metadata only), `src/app/globals.css` (header/footer classes, `scroll-padding-top`), `tests/components.test.ts` or new `tests/brand.test.ts`.

**Out of scope**: nav labels/order, search behaviour, page content, `README` screenshots (plan 013).

## Git workflow

Branch `advisor/010-brand-masthead`; plain imperative commit subjects; no push/PR unless told.

## Steps

### Step 1: Design the mark

Create `src/components/Logo.tsx` exporting `LogoMark({ className })`: inline SVG, `viewBox="0 0 48 48"`, `aria-hidden="true"`, `focusable="false"`. Content: a cobalt (`#1f3f8a`) rounded-4px square tile; inside, in warm white (`#fffdf8`), a **generic crenellated wall** — three merlons across the top of a wall block — with one small cobalt arch (gateway) cut into it; a terracotta (`#a8441f`) 4px strip at the base (telha). No shield, no crown, no flag, no castle with specific towers: it must not echo the municipal brasão. Also export `Wordmark` component: «Voz de» small caps tracking-wide above «Torres Vedras» in `font-serif font-bold`.

**Verify**: `npm run typecheck` → exit 0.

### Step 2: Replace `public/icon.svg` and add the app icon

Rewrite `public/icon.svg` with the same artwork as `LogoMark` (64×64 viewBox, self-contained, no `<text>`). Copy it to `src/app/icon.svg` (Next file convention serves it as the favicon).

**Verify**: `grep -c "<svg" public/icon.svg src/app/icon.svg` → `1` for each; `npm run build` → exit 0.

### Step 3: Masthead in `Header.tsx`

Structure (keep every behaviour listed in "Current state"):
1. A thin top strip, `aria-hidden`, `h-2 tile-bg` (azulejo band) above the header content.
2. Logo link: `<Link href="/" aria-label="Voz de Torres Vedras, página inicial">` containing `LogoMark` (size-10) + `Wordmark`, plus beside it, `hidden sm:block`, the motto «Registos · Dados · Fontes» in `text-xs uppercase tracking-widest text-muted` (this text exists in the footer today, now it becomes the tagline).
3. Replace the header's bottom border with `edital-rule` (3px double cobalt) — `className="sticky top-0 z-40 bg-paper edital-rule-b"`; add `.edital-rule-b { border-bottom: 3px double var(--color-record); }` to `globals.css`.
4. `nav-link` current page: keep underline + bold (non-colour cue), add a `telha` 3px underline colour via `text-decoration-color: var(--color-telha)`.
If the header height changes, update `html { scroll-padding-top }` to header height + 1rem and verify an anchor link (e.g. `/seguranca#…` from the page-nav) is not hidden under the sticky header.

**Verify**: `npm run dev`; at 1280px and 375px the header shows mark, wordmark, menu button (mobile), search, nav; Escape closes the mobile menu; `npm run test:e2e` still passes (run `npm run build` first).

### Step 4: Footer

Rebuild `Footer.tsx`: top edge `ameias-edge` (battlement edge, decorative) on a `bg-record` background with `text-white`/`text-record-soft` links (verify contrast: white on `#1f3f8a` = 9.7:1; link text must be underlined). Content: `LogoMark` on a surface chip, the three-word motto, the existing independence paragraph **made more prominent** (first paragraph, `text-base`), then a boxed notice «Projeto cívico independente. Não é o site oficial do Município de Torres Vedras.» using `.tile-frame` panel on surface with ink text, and the existing four links (same hrefs). Bottom: `calcada-rule` as a closing divider and a line «Feito em Torres Vedras com dados públicos.» **only if the owner lives/works there — you cannot know this: do NOT add that line; use «Feito com dados públicos.»**

**Verify**: `grep -n "Não é um serviço\|Não é o site oficial" src/components/Footer.tsx` → at least one match; the four footer `href`s unchanged.

### Step 5: Metadata

In `layout.tsx` `metadata`, leave `title`/`description` as is; add `themeColor` via the `viewport` export (`export const viewport = { themeColor: "#1f3f8a" }`) after reading the metadata doc for the 16.4.3 shape.

**Verify**: `npm run build` → exit 0.

### Step 6: Test

Test that `Footer` and `Header` source files still contain the independence sentence and all `LINKS` hrefs (string-level tests are acceptable; the repo has no DOM test environment — follow `tests/components.test.ts`), and that `public/icon.svg` has no `<text>` and no external URL.

## Test plan

Step 6 tests plus the existing e2e. Manual: keyboard-tab through header (skip link first, then logo, menu/search/nav); each focus ring visible on the cobalt footer background (the ring is cobalt: on `bg-record` it is invisible — add `.on-azul :focus-visible { outline-color: #fff; }` and apply to the footer).

## Done criteria

- [ ] `npm run typecheck`, `lint`, `test`, `build` exit 0; `npm run test:e2e` passes
- [ ] New icon at `public/icon.svg` and `src/app/icon.svg`; no `<text>`/external URLs in either
- [ ] Footer still states independence; no brasão-like shapes
- [ ] Footer focus rings visible (white on cobalt)
- [ ] `plans/README.md` row 010 updated

## STOP conditions

- The artwork you draw reads as a coat of arms, shield, crown or flag.
- Header height change breaks anchor navigation and you cannot fix it by adjusting `scroll-padding-top`.
- e2e fails because of renamed accessible names.
- You are unsure about a Torres Vedras fact for copy: leave it out.

## Maintenance notes

- Logo colours are literals; keep in sync with `--color-record`/`--color-telha`.
- The `ameias-edge` footer top is decorative; if the footer content gets a different background, re-check contrast of links.
