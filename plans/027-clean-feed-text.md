# Plan 027: Feed text contains only the article, without scripts or site boilerplate

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before the next step. If a STOP condition occurs, stop and report. When done, update this plan's row in `plans/README.md` (if that file or row is missing on your branch, report the status instead).
>
> **Drift check (run first)**: `git diff --stat 142ee9b..HEAD -- ingestion/parsers/noticias-rss.ts tests/news-sources.test.ts`. Expected: no output. Otherwise compare the excerpts below with the live code; on a mismatch, STOP.

## Status

- **Priority**: P1
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none
- **Category**: bug
- **Planned at**: commit `142ee9b` (remote `main`), 2026-12-04

## Why this matters

The text of each RSS item is used to detect type, place, date and whether an article is about Torres Vedras. On ON FM it can contain JavaScript from a slider widget (`setREVStartSize({...});if (window.RS_MODULES...)`), and some items start with «On Fm – Torres Vedras | Região Oeste», which alone makes an unrelated story pass the «mentions Torres Vedras» check. ON FM and RTV Oeste end items with «O conteúdo <title> aparece primeiro em <site>.», which repeats the title.

## Current state

`ingestion/parsers/noticias-rss.ts:25`:

```ts
const textOf = (html: string) => cleanText(cheerio.load(html).text());
```

`parseRssFeed` (lines 27-46) takes `content:encoded`, or else `description`, as `body` and returns `text: textOf(body)`. `cheerio.load(html).text()` includes the contents of `<script>` and `<style>`. `cleanText` (`ingestion/normalizers/index.ts`) collapses whitespace and trims.

Conventions: comments, UI text and test names are in European Portuguese; tests use Vitest. Exemplar: `tests/news-sources.test.ts`, with helpers `item(...)` and `feed(...)`.

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Install | `npm ci` | exit 0 |
| Typecheck | `npm run typecheck` | exit 0 |
| Lint | `npm run lint` | exit 0 |
| Tests | `npm test` | all pass |

## Scope

**In scope**: `ingestion/parsers/noticias-rss.ts`, `tests/news-sources.test.ts`.
**Out of scope**: other parsers, the source catalog.

## Git workflow

- Branch `advisor/027-clean-feed-text` from `origin/main` (at least `142ee9b`; run `git fetch origin` first, local checkouts may be behind).
- Plain-sentence English commit messages. Do not push or open a PR unless instructed.

## Steps

### Step 1: Strip non-text elements and boilerplate

Replace `textOf` with a function that:

1. loads the HTML, removes `script, style, noscript, iframe`, takes `.text()` and applies `cleanText`;
2. removes a trailing footer matching `/\s*O conteúdo [\s\S]{1,400}? aparece primeiro em [^.]{1,40}\.?$/`;
3. removes a leading `/^On Fm\s*[–-]\s*Torres Vedras\s*\|\s*Região Oeste\s*/i` (widened in review: real items also write «On Fm-Torres Vedras» without spaces; test both forms).

Add a short Portuguese comment: the sites put code and their own area names around the article.

**Verify**: `npm run typecheck && npm test` → exit 0.

### Step 2: Tests

Add to the feed parsing tests in `tests/news-sources.test.ts`:

- `<script>setREVStartSize({a:1})</script>Texto.<style>.a{}</style>` as the item content gives `text` `"Texto."`;
- `Texto. O conteúdo Um título. Com ponto aparece primeiro em ON FM.` gives `"Texto."`;
- `On Fm – Torres Vedras | Região Oeste A concorrente emocionou-se.` gives `"A concorrente emocionou-se."`;
- `O conteúdo do contentor ardeu. Ninguém ficou ferido.` is unchanged.

**Verify**: `npm test` → all pass, 4 new tests.

## Test plan

The four cases in step 2.

## Done criteria

- [ ] `npm run typecheck`, `npm run lint`, `npm test` exit 0
- [ ] The four tests exist and pass
- [ ] `git status` shows only in-scope files (and `plans/README.md`)

## STOP conditions

- `textOf` does not look as excerpted.
- An existing test fails after step 1.

## Maintenance notes

- A new feed source may add its own boilerplate: inspect a real item before adding it.
