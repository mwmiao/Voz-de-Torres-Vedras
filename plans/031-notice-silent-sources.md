# Plan 031: A quiet news source is reported, and the page says honestly when news was read

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before the next step. If a STOP condition occurs, stop and report. When done, update this plan's row in `plans/README.md` (if that file or row is missing on your branch, report the status instead).
>
> **Drift check (run first)**: `git diff --stat 142ee9b..HEAD -- ingestion/types.ts ingestion/sources/incidentes.ts ingestion/run.ts ingestion/select.ts src/lib/source-catalog.ts src/lib/queries/incidents.ts src/components/IncidentSection.tsx`. Only plan 030's version and URL changes in `source-catalog.ts` are expected.

## Status

- **Priority**: P1
- **Effort**: M
- **Risk**: LOW
- **Depends on**: 030
- **Category**: bug
- **Planned at**: commit `142ee9b` (remote `main`), 2026-12-04

## Why this matters

The ON FM feed stopped receiving items for about two weeks while `/estado-das-fontes` kept saying OK. On `/seguranca`, «Fontes consultadas pela última vez a …» also counts `ocorrencias-curadas`, a local file read on every cycle, so it looks fresh even if every news source fails. An empty map then reads as «nothing happened».

## Current state

`ingestion/types.ts` (around line 177):

```ts
export type CollectStats = { found: number; considered: number };
```

`ingestion/sources/incidentes.ts:44-65`, `articleCollector`:

```ts
const stats = { found: 0, considered: 0 };
for (const stub of await adapter.list(input)) {
  if (seen.has(stub.url) || !recent(stub.published, input.now)) continue;
  seen.add(stub.url); stats.found += 1;
  if (!looksLikeIncident(stub.hint ?? stub.title, stub.categories)) continue;
  ...
```

`stub.published` is `Date | null`.

`ingestion/run.ts:86-87` (`summary.stats` is already set from the collector result):

```ts
    summary.status = summary.failed > 0 ? "PARCIAL" : "OK";
    if (errors.length > 0) summary.message = errors.slice(0, 3).join(" | ");
```

These are saved as the source's last status and error, shown on `/estado-das-fontes`.

`ingestion/select.ts` holds pure helpers (`selectSources`, `isDue`).

`src/components/IncidentSection.tsx`:

```tsx
// line 27
const INCIDENT_SOURCES = SOURCE_CATALOG.filter((source) => source.group === "ocorrencias").map((source) => source.id);
// line 94
{lastRun ? <p>Fontes consultadas pela última vez a {formatDateTime(lastRun.retrievalDate)}.</p> : <p>As fontes de ocorrências ainda não foram consultadas.</p>}
```

`lastRun` comes from `findLastIncidentRun(INCIDENT_SOURCES)` (`src/lib/queries/incidents.ts:24-27`): the latest `db.dataUpdateLog` row of those sources whose status is not `ERRO`. Per-source state is in `db.dataSourceState` (fields `id`, `lastStatus`).

Conventions: comments, UI text and test names in European Portuguese; database queries live in `src/lib/queries/`.

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Install | `npm ci` | exit 0 |
| Typecheck | `npm run typecheck` | exit 0 |
| Lint | `npm run lint` | exit 0 |
| Tests | `npm test` | all pass |

## Scope

**In scope**: `ingestion/types.ts`, `ingestion/sources/incidentes.ts`, `ingestion/run.ts`, `ingestion/select.ts`, `src/lib/source-catalog.ts`, `src/lib/queries/incidents.ts`, `src/components/IncidentSection.tsx`, `tests/news-sources.test.ts`.
**Out of scope**: database schema, the `/estado-das-fontes` page, the ingestion exit code.

## Git workflow

- Branch `advisor/031-silent-sources` from an up-to-date `origin/main` containing plan 030.
- Plain-sentence English commit messages. Do not push or open a PR unless instructed.

## Steps

### Step 1: Record the newest article date

- `CollectStats`: add `newestAt?: Date`.
- In `articleCollector`, over **all** stubs returned by `adapter.list` (before the window filter), keep the largest `published` and put it in `stats.newestAt` when there is one.

**Verify**: `npm run typecheck && npm test` → exit 0. An existing test that compares `stats` exactly may need `newestAt` added to its expectation.

### Step 2: Warn when a source is quiet

- `SourceDefinition` in `source-catalog.ts`: add `/** Sem artigos novos há mais dias do que isto, a origem é assinalada. */ staleAfterDays?: number;`. Set `3` on `rtv-oeste` and `4` on `onfm-torres-vedras`; no others.
- `ingestion/select.ts`: add `staleMessage(source: Pick<SourceDefinition, "staleAfterDays">, stats: CollectStats | undefined, now: Date): string | null`. `null` when there is no `staleAfterDays` or no `stats`. Without `stats.newestAt`: «a origem não devolveu artigos com data». When older than the limit: «sem artigos novos há N dias» (N = whole days). Otherwise `null`.
- `ingestion/run.ts`: after the two excerpted lines, if `staleMessage` returns text, set `summary.status = "PARCIAL"` and `summary.message` to that text, followed by ` | ` and the earlier message if any.

**Verify**: `npm run typecheck && npm run lint` → exit 0.

### Step 3: Honest last-read line on `/seguranca`

- `INCIDENT_SOURCES`: also require `source.mode === "automatic"` and `source.method !== "TRANSCRICAO"`.
- In `src/lib/queries/incidents.ts` add `countTroubledSources(sourceIds: string[])` returning `db.dataSourceState.count({ where: { id: { in: sourceIds }, lastStatus: { in: ["ERRO", "PARCIAL"] } } })`.
- In `IncidentSection`, add it to the `Promise.all`, and after the line-94 paragraph, when the count is above 0, render a paragraph «1 fonte teve problemas na última recolha: podem faltar ocorrências.» or «N fontes tiveram problemas na última recolha: podem faltar ocorrências.», followed by `<ExternalLink href="/estado-das-fontes">Ver estado das fontes</ExternalLink>` (already imported in that file).

**Verify**: `npm run typecheck && npm run lint && npm test` → exit 0.

### Step 4: Tests

In `tests/news-sources.test.ts`:

- `staleMessage`: no `staleAfterDays` → `null`; newest 1 day old with limit 3 → `null`; 13 days old → contains «13 dias»; no `newestAt` → the «artigos com data» text;
- a `newsFeedCollector` run using the existing `fakeInput` helper whose only item is older than 14 days: `stats.found` is 0 and `stats.newestAt` equals that item's date.

**Verify**: `npm test` → all pass, 5 new tests.

## Test plan

The five tests of step 4.

## Done criteria

- [ ] `npm run typecheck`, `npm run lint`, `npm test` exit 0
- [ ] The five tests exist and pass
- [ ] `git status` shows only in-scope files (and `plans/README.md`)

## STOP conditions

- `articleCollector` or the status lines in `run.ts` do not match the excerpts.
- The change appears to need a database migration.

## Maintenance notes

- Thresholds come from the observed volume (RTV several items a day, ON FM tag about two). Raise them if holidays cause false warnings.
- A new feed source should set `staleAfterDays`.
