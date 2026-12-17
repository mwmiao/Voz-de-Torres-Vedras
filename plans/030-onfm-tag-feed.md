# Plan 030: ON FM is read from the feed that still receives Torres Vedras news

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before the next step. If a STOP condition occurs, stop and report. When done, update this plan's row in `plans/README.md` (if that file or row is missing on your branch, report the status instead).
>
> **Drift check (run first)**: `git diff --stat 142ee9b..HEAD -- ingestion/sources/index.ts src/lib/source-catalog.ts docs/desenvolvimento.md`. Expected: no output. Otherwise compare the excerpts below; on a mismatch, STOP.

## Status

- **Priority**: P1
- **Effort**: S
- **Risk**: LOW
- **Depends on**: 027, 028, 029 (otherwise the restored feed brings script text, a wrong pin and non-incidents)
- **Category**: bug
- **Planned at**: commit `142ee9b` (remote `main`), 2026-12-04

## Why this matters

ON FM moved its local news. Checked on 4 December 2026: `https://onfm.pt/category/torres-vedras/feed/` had nothing newer than 21 November, while `https://onfm.pt/tag/torres-vedras/feed/` had 10 items from 29 November to 4 December and older pages at `?paged=2`. The collection run of 3 December read 1 item from the old feed and reported OK. `https://onfm.pt/robots.txt` allows both.

## Current state

`ingestion/sources/index.ts:30`:

```ts
  "onfm-torres-vedras": newsFeedCollector({ feedUrl: "https://onfm.pt/category/torres-vedras/feed/", sourceName: "ON FM", maxPages: 10, concelhoImplied: true }),
```

`src/lib/source-catalog.ts`, entry `onfm-torres-vedras` (around line 326): `version: 2`, `baseUrl: "https://onfm.pt/category/torres-vedras/feed/"`, `access: "Feed RSS público da categoria Torres Vedras, que o robots.txt permite."`. The entry `rtv-oeste` above it also has `version: 2`. A higher `version` makes the source run at the next cycle.

`docs/desenvolvimento.md:112`:

```
| `onfm-torres-vedras` | Feed RSS público da categoria Torres Vedras | 3 horas | ON FM: notícias locais e comunicados da Câmara republicados (nível 2) |
```

The paragraph around line 299 of the same file also describes this feed.

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Install | `npm ci` | exit 0 |
| Typecheck | `npm run typecheck` | exit 0 |
| Lint | `npm run lint` | exit 0 |
| Tests | `npm test` | all pass |

## Scope

**In scope**: `ingestion/sources/index.ts`, `src/lib/source-catalog.ts` (entries `onfm-torres-vedras` and `rtv-oeste` only), `docs/desenvolvimento.md`, `tests/news-sources.test.ts`.
**Out of scope**: `concelhoImplied`, `maxPages`, tiers, `data/snapshot`.

## Git workflow

- Branch `advisor/030-onfm-tag-feed` from an up-to-date `origin/main` that contains plans 027-029.
- Plain-sentence English commit messages. Do not push or open a PR unless instructed.

## Steps

### Step 1: Switch the URL and raise versions

- In `index.ts` and in the catalog `baseUrl`: `https://onfm.pt/tag/torres-vedras/feed/`.
- `access`: «Feed RSS público da etiqueta Torres Vedras, que o robots.txt permite.»
- `version: 3` on `onfm-torres-vedras` and on `rtv-oeste` (so the corrected parsing applies at once).
- In the docs table and paragraph, say «etiqueta» instead of «categoria» for ON FM.

**Verify**: `npm run typecheck && npm test` → exit 0.

### Step 2: Guard the URL

In `tests/news-sources.test.ts`, in the tests about the catalog entries of the news sources, assert that the `onfm-torres-vedras` entry's `baseUrl` is the tag feed URL.

**Verify**: `npm test` → all pass.

### Step 3: Check the live feed (needs network)

Against a throwaway database, never `data/voz-torres-vedras.db` (bash):

```bash
export DATABASE_URL="file:$(pwd -W 2>/dev/null || pwd)/data/build-check.db"
npx prisma migrate deploy && npm run data:bootstrap && npm run update:data -- --source onfm-torres-vedras --force
npm run diagnose:incidents
```

**Verify**: the `onfm-torres-vedras` row shows result `OK` and more than 1 article. Delete `data/build-check.db` afterwards. Without network, report the step as not run.

## Test plan

The URL assertion in step 2 and the live check in step 3.

## Done criteria

- [ ] `npm run typecheck`, `npm run lint`, `npm test` exit 0
- [ ] `git grep -n "category/torres-vedras" -- ingestion/sources/index.ts src/lib/source-catalog.ts docs` returns nothing
- [ ] The live check result is reported
- [ ] `git status` shows only in-scope files (and `plans/README.md`)

## STOP conditions

- The tag feed is not RSS, is refused by robots.txt, or has nothing newer than 7 days.
- Plans 027-029 are not in your branch.

## Maintenance notes

- `concelhoImplied: true` assumes ON FM tags only local news with «torres vedras». Review the first week of results.
- Plan 031 adds a warning so the next silent move is noticed.
