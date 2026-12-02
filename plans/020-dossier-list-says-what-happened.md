# Plan 020: The dossier list says what happened on each subject

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving on. If anything in "STOP conditions" occurs, stop and report. When done, update this plan's row in `plans/README.md`, unless a reviewer told you they maintain the index.
>
> **Drift check (run first)**: `git diff --stat 72ec49d..HEAD -- src/app/dossies/page.tsx src/lib/queries/issues.ts`

## Status

- **Priority**: P2
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none
- **Category**: dx (readability)
- **Planned at**: commit `72ec49d`, 2026-12-02

## Why this matters

`/dossies` cards show category, title, stage and counts. To learn what happened a reader must open each one, although every dossier already has a one- or two-sentence summary.

## Current state

`src/lib/queries/issues.ts` — `listIssues()` uses `findMany` with `include`, so `issue.summary` (a required string) is already returned.

`src/app/dossies/page.tsx:19-24`:
```tsx
          <li key={issue.id} className="rounded-lg border border-line bg-surface p-5">
            <p className="text-xs font-semibold text-muted">{issue.category}</p>
            <h2 className="mt-1 font-serif text-lg font-semibold"><Link href={`/dossies/${issue.slug}`} className="underline">{issue.title}</Link></h2>
            <p className="mt-1 text-sm text-muted">Fase: {issue.stage}</p>
            <p className="mt-1 text-sm text-muted">{...decisões} · {...fontes}</p>
          </li>
```
The page head already carries the "Contexto editorial" label, which covers these summaries.

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Install (fresh worktree) | `npm ci` | exit 0 |
| Typecheck / lint / tests / build | `npm run typecheck && npm run lint && npm test && npm run build` | exit 0 |

## Scope

**In scope**: `src/app/dossies/page.tsx`. **Out of scope**: dossier detail page, queries, dossier texts in `prisma/data/`.

## Git workflow

Branch `advisor/020-dossier-list`. Message style: one imperative English sentence. Do not push or merge.

## Steps

### Step 1: Add the summary
Between the `<h2>` and the "Fase" paragraph add `<p className="mt-2 text-sm">{issue.summary}</p>`, and change the "Fase" paragraph's `mt-1` to `mt-2`. Show the full text; do not truncate.

**Verify**: `npm run typecheck && npm run lint && npm test && npm run build` → exit 0.

## Done criteria

- [ ] Commands above exit 0
- [ ] `git grep -n "issue.summary" -- src/app/dossies/page.tsx` returns one line
- [ ] Only that file changed (plus `plans/README.md`)

## STOP conditions

- `listIssues` no longer returns `summary`.

## Maintenance notes

Dossier summaries are now list copy too: keep them to one or two sentences.
