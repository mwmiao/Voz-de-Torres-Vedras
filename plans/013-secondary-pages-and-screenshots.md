# Plan 013: Give the system pages a voice and refresh the README screenshots

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving to the next step. If anything in the "STOP conditions" section occurs, stop and report — do not improvise. When done, update the status row for this plan in `plans/README.md` — unless a reviewer dispatched you and told you they maintain the index.
>
> **Drift check (run first)**: `git diff --stat 7c6fed0..HEAD -- src/app/not-found.tsx src/app/error.tsx src/app/loading.tsx docs/screenshots README.md README.en-US.md`
> On mismatch, STOP. Confirm plans 008–012 are DONE.

## Status

- **Priority**: P3
- **Effort**: S
- **Risk**: LOW
- **Depends on**: plans/008-design-tokens-and-type.md through plans/012-component-language.md
- **Category**: direction (design identity) / docs
- **Planned at**: commit `7c6fed0`, 2026-11-30

## Design brief (shared by plans 008–013, repeated so this file stands alone)

Civic transparency site for Torres Vedras (Portugal), pt-PT copy. Goal: personal Torres Vedras / Portuguese-municipality identity. Direction **"Azulejo & Edital"**: azulejo cobalt tile patterns, the municipal *edital*, generic references only (castle *ameias*, Linhas de Torres, *telha* accent, Oeste limestone/vine). **Hard constraints**: independent project — never use/imitate the brasão or Câmara logo, never look official; no accessibility regression (44px targets, focus ring, AA contrast, meaning not colour-only); same-origin/`data:` assets only (CSP); do not invent facts about Torres Vedras; Next.js 16.4.3 has breaking changes (docs in `node_modules/next/dist/docs/`).

## Why this matters

Not-found, error and loading screens are where generic sites look most generic, and the README screenshots (`docs/screenshots/*.png`) show the **old** design and are already out of date (the home page layout shown there differs from the current one). Once the identity lands, stale screenshots misrepresent the project on GitHub/Docker Hub.

## Current state

- `src/app/not-found.tsx`: centred `h1` «Página não encontrada», «O endereço pode ter mudado.», link «Voltar ao início».
- `src/app/error.tsx` (client): `h1` «Não foi possível abrir esta página», paragraph mentioning official documents remain available at source, `btn` «Tentar novamente», `btn-quiet` «Voltar ao início».
- `src/app/loading.tsx`: `<p role="status" …>A carregar os dados...</p>`.
- `docs/screenshots/inicio.png`, `contratos.png`, `mobile.png` — referenced by `README.md` (`docs/screenshots/inicio.png` width 900, `mobile.png` width 270) and `README.en-US.md`.
- Pattern kit from plan 009 (`.tile-frame`, `.calcada-rule`, `TileRule`) and `LogoMark` from plan 010 (`src/components/Logo.tsx`).
- Playwright is installed (`@playwright/test`), config in `playwright.config.ts` (runs a production server on a seeded e2e DB via `node e2e/serve.mjs`).

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Static checks | `npm run typecheck && npm run lint && npm test` | exit 0 |
| Build + e2e | `npm run build && npm run test:e2e` | pass |
| Serve for screenshots | `npm run dev` (port 1400) | http://localhost:1400 |

## Scope

**In scope**: `src/app/not-found.tsx`, `src/app/error.tsx`, `src/app/loading.tsx`, `docs/screenshots/inicio.png`, `docs/screenshots/contratos.png`, `docs/screenshots/mobile.png`.

**Out of scope**: `README` text (unless an image alt text must change), any other page, data.

## Git workflow

Branch `advisor/013-system-pages`; plain imperative commit subjects; no push/PR unless told.

## Steps

### Step 1: Not-found

Rebuild as a "notice not found" in `tile-frame`: `LogoMark` (size-14) above; kicker «Erro 404» (`uppercase tracking-widest text-xs text-telha`); `h1` unchanged text «Página não encontrada»; paragraph: «Este endereço não existe ou mudou. Pode voltar ao início ou pesquisar nos documentos.» with a `btn` «Voltar ao início» (`/`) and a `btn-quiet` «Pesquisar» linking to `/resumos`. Keep `max-w-xl`, centred, `TileRule` below.

### Step 2: Error

Same frame; kicker «Erro»; keep `h1`, paragraph and both buttons verbatim (the paragraph is a deliberate trust message). Keep `"use client"` and the `reset` prop.

### Step 3: Loading

Keep `role="status"` and the text. Add a decorative three-dot tile loader: three 10px cobalt squares (`aria-hidden`) with a CSS opacity pulse inside `@media (prefers-reduced-motion: no-preference)`; static when reduced motion is requested. No layout shift (fixed height).

**Verify**: `npm run typecheck && npm run lint` → exit 0; `grep -n 'role="status"' src/app/loading.tsx` → 1 match.

### Step 4: Check the pages

`npm run dev`; open `/uma-pagina-que-nao-existe` (404). Trigger the error page only by reading the code (do not break data). Confirm focus order: skip link → header → page buttons.

### Step 5: Refresh screenshots

With the app running on seeded data, use Playwright (a throwaway script in the OS temp directory, not in the repo) to capture: `inicio.png` (1280×800, `/`), `contratos.png` (1280×800, `/contratos`), `mobile.png` (375×812, `/`, device scale 2). Overwrite the three files in `docs/screenshots/`. Check they are < 600 KB each (re-capture at scale 1 or use PNG optimisation if larger). Ensure no personal data or local paths appear in the images.

**Verify**: `ls -l docs/screenshots` → three files, modified now, each < 600 KB.

## Test plan

No new unit tests (static copy/markup). Re-run the full suite and e2e to confirm nothing referenced the old text: `grep -rn "O endereço pode ter mudado" e2e tests` → no matches (if matches exist, update the test with the new copy).

## Done criteria

- [ ] typecheck, lint, test, build exit 0; e2e pass
- [ ] `loading.tsx` still has `role="status"`; the pulse is disabled under `prefers-reduced-motion: reduce`
- [ ] Three screenshots updated, each < 600 KB
- [ ] `plans/README.md` row 013 updated

## STOP conditions

- The local DB is empty and can't be populated without inventing data.
- A test depends on the old not-found copy in a way that isn't a trivial text update.
- Screenshots would reveal anything private (local paths, tokens).

## Maintenance notes

- Screenshots go stale quickly; regenerate when the home page layout changes.
- Keep the error-page trust sentence: it reflects the project's "official document prevails" principle.
