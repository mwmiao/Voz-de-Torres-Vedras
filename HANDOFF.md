# Handoff (2026-12-04)

## 1. Goal
- User ran `/improve`: better map section and report news sources, plus "breaking news" limited to relevant things happening in Torres Vedras.
- Advisor flow: write plans in `plans/` (027-033), run each with an isolated executor subagent (sonnet), review, then the user opens PRs.

## 2. State
- `origin/main` = `142ee9b`. **Nothing from this work is merged.**

| Plan | Branch | PR | CI |
|---|---|---|---|
| 027 feed text cleanup (+ plan docs) | `advisor/027-clean-feed-text` | [#28](https://github.com/mwmiao/Voz-de-Torres-Vedras/pull/28) open | passed |
| 028 detour routes don't place incidents | `advisor/028-detour-routes` | [#29](https://github.com/mwmiao/Voz-de-Torres-Vedras/pull/29) open | passed |
| 029 appeals/prevention events not incidents | `advisor/029-non-incidents` | [#30](https://github.com/mwmiao/Voz-de-Torres-Vedras/pull/30) open | passed |
| 032 "no markers" note under map | `advisor/032-no-marker-note` | [#31](https://github.com/mwmiao/Voz-de-Torres-Vedras/pull/31) open | passed |
| 030 ON FM tag feed (includes 027-029; also holds this file) | `advisor/030-onfm-tag-feed` | [#32](https://github.com/mwmiao/Voz-de-Torres-Vedras/pull/32) open | passed before the handoff commit |

- All five branches combined (030 + 032, merged temporarily, not committed): typecheck, lint, 272 tests, build and 19 e2e passed locally.
- Not verified: real phone; deployed site.
- TODO: 031, 033. Also 026 (older; needs user permission to download OpenStreetMap data).

## 3. In progress
- Nothing. All branches are committed and pushed.

## 4. Next steps
1. User merges #28, #29, #30, then #32 (and #31 if wanted). Twice the user answered "Merged" while GitHub showed them open: check with `gh pr view <n> --json state`.
2. After merges: confirm CI on `main` is green.
3. Run plan 031 (needs 030 on its base).
4. Run plan 033 (needs 027, 029, 030, 031). First check its STOP note: if the public site is built only from `data/snapshot`, tell the user before building.
5. Before pulling `main` into the main checkout: it has untracked `plans/02*/03*` and `HANDOFF.md` copies and an edited `plans/README.md` (all also on the 030 branch). Move aside or reconcile; ask before deleting anything.

## 5. Decisions
- Breaking news (user): original headline + source + time + link only; no text/images. Topics: safety/emergencies and disruptions only. Expect low volume (often empty). Headlines are not exported to `data/snapshot`.
- 032: note goes **below** the map. Above it pushed the map to y=1028 on 390x664 (limit 1000 in `e2e/seguranca.spec.ts`). The map already has a "Concelho inteiro" banner, so the gain is small.
- 027: prefix regex widened for "On Fm-Torres Vedras" (no spaces).
- Rejected: dedupe follow-ups by word similarity (same fire scores lower than two different fires).
- Rejected: more regional feeds (fire brigade feed dead since 2024; Frente Oeste empty; Caldas papers barely mention Torres Vedras).
- Rejected: Badaladas and JN (automated collection barred).
- Never fetch noticiasaominuto.com or masto.pt content yourself: their robots.txt bars AI agents.
- `/improve` rules: advisor edits only `plans/`; never merges.

## 6. Gotchas
- Local `advisor/readability-plans` (main checkout, 92331d2) is behind `origin/main` and has nothing `main` lacks. The app's "Create PR" button names it: use the plan's own branch instead.
- Local checkout code is stale: read code from a worktree or `origin/main`.
- Executor worktrees: `.claude/worktrees/agent-*`; start from `git fetch` + `git switch -c <branch> origin/main`; need `npm ci`.
- `main` requires no checks: a merge doesn't wait for CI.
- Auto-fix (`mcp__ccd_pr__set_monitor`) was denied by the auto-mode classifier; don't work around it.
- Long heredocs fail in Git Bash tool ("too long"): write files with the Write tool.
- `git rev-parse --short a b` errors; pass one ref.
- Never point `DATABASE_URL` at `data/voz-torres-vedras.db`. Delete `data/build-check.db`, `data/e2e.db` afterwards.
- `Incident.freguesiaSlug` is non-nullable.
- e2e seed has no municipality-only incident, so e2e never renders the 032 note.
- `npm ci`: EBADENGINE (npm 7.24.0) and 5 audit warnings (4 high, 1 moderate); not investigated.
- The PostToolUse "start a preview" hook doesn't apply to ingestion-only changes.

## 7. Files touched
- `ingestion/parsers/noticias-rss.ts` (027): strip script/style/noscript/iframe, footer, ON FM prefix.
- `ingestion/parsers/ocorrencias.ts` (028): `DETOUR` blanking in `detectPlace`. (029): wider, exported `NOT_AN_INCIDENT`.
- `ingestion/sources/index.ts` (030): ON FM tag feed URL.
- `src/lib/source-catalog.ts` (030): ON FM URL/access; ON FM and RTV `version: 3`.
- `docs/desenvolvimento.md` (030): "categoria" → "etiqueta".
- `src/lib/incident-format.ts` (032): `noMarkerNote`.
- `src/components/IncidentExplorer.tsx` (032): note below map.
- `tests/news-sources.test.ts` (027, 030), `tests/incidents.test.ts` (028, 029), `tests/components.test.ts` (032): tests.
- `plans/027..033-*.md`, `plans/README.md`: plans and index.

## 8. Verify
In a worktree of the branch (Git Bash):

```bash
npm ci
npm run typecheck
npm run lint
npm test
```

Build + browser tests:

```bash
export DATABASE_URL="file:$(pwd -W)/data/build-check.db"
npx prisma migrate deploy && npm run data:bootstrap && npm run build
npm run test:e2e
```

Live ON FM check (030; network):

```bash
export DATABASE_URL="file:$(pwd -W)/data/build-check.db"
npx prisma migrate deploy && npm run data:bootstrap
npm run update:data -- --source onfm-torres-vedras --force
npm run diagnose:incidents
```
