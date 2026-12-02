# Plan 017: Remove doubled labels on incident cards and per-row update dates

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving on. If anything in "STOP conditions" occurs, stop and report. When done, update this plan's row in `plans/README.md`, unless a reviewer told you they maintain the index.
>
> **Drift check (run first)**: `git diff --stat 72ec49d..HEAD -- src/components/IncidentCard.tsx src/components/DecisionTable.tsx`
> On any change, compare with the excerpts; on a mismatch, stop.

## Status

- **Priority**: P2
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none
- **Category**: dx (readability)
- **Planned at**: commit `72ec49d`, 2026-12-02

## Why this matters

Incident cards read "Fonte — Fonte: X", "Onde — Localização aproximada: X" and "Verificado — Última verificação: …". The decisions table repeats "Última atualização: …" under every row although the list already shows it once above. Both add words without information.

## Current state

`src/components/IncidentCard.tsx:66-78`:
```tsx
        <dt className="text-muted">Onde</dt>
        <dd>
          Localização aproximada: {incident.placeName}
          ...
        <dt className="text-muted">Fonte</dt>
        <dd>
          Fonte: {incident.sourceName} <span className="text-muted">(nível ...)</span>, publicado a {formatShortDate(incident.publicationDate)}
          ...
        <dt className="text-muted">Verificado</dt>
        <dd>Última verificação: {formatDateTime(new Date(incident.lastCheckedAt))}</dd>
```
That locations are approximate is a stated safety rule of the project: the word "aproximado" must stay visible on every card.

`src/components/DecisionTable.tsx:45`, inside the "Decisão" column cell:
```tsx
            <LastUpdated date={decision.updatedAt} className="mt-1 font-normal" />
```
`LastUpdated` is imported on line 5: `import { LastUpdated, OutcomeBadge } from "./labels";`. `/reunioes` shows a list-level `LastUpdated`, and the meeting and dossier pages show one in their page head.

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Install (fresh worktree) | `npm ci` | exit 0 |
| Typecheck / lint / tests | `npm run typecheck && npm run lint && npm test` | exit 0 |
| Browser tests | `npm run build && npm run test:e2e` | all pass (uses a throwaway `data/e2e.db`) |

## Scope

**In scope**: `src/components/IncidentCard.tsx`, `src/components/DecisionTable.tsx`.
**Out of scope**: `IncidentPopup.tsx` and `MapLegend.tsx` (their "Localização aproximada" is not duplicated); CSV column names.

## Git workflow

Branch `advisor/017-repeated-labels`. Message style: one imperative English sentence. Do not push or merge.

## Steps

### Step 1: Incident card
- Change the `Onde` term to `Local aproximado` and delete the text `Localização aproximada: ` from its `dd` (keep everything else, including the precision in parentheses).
- Delete the text `Fonte: ` at the start of the `Fonte` `dd`.
- Change the `Verificado` `dd` to just `{formatDateTime(new Date(incident.lastCheckedAt))}`.

### Step 2: Decision table
Delete line 45 (`<LastUpdated … />`) and remove `LastUpdated` from the import.

**Verify**: `npm run typecheck && npm run lint && npm test` → exit 0.

### Step 3: Browser tests
**Verify**: `npm run build && npm run test:e2e` → all pass. If Chromium is missing, run `npx playwright install chromium` first.

## Done criteria

- [ ] All commands above exit 0
- [ ] `git grep -n "Fonte: {incident\|Última verificação\|LastUpdated" -- src/components/IncidentCard.tsx src/components/DecisionTable.tsx` returns nothing
- [ ] `git grep -n "Local aproximado" -- src/components/IncidentCard.tsx` returns one line
- [ ] Only in-scope files changed (plus `plans/README.md`)

## STOP conditions

- The excerpts do not match.
- A test relies on one of the removed strings.

## Maintenance notes

If a decision list is ever rendered on a page with no list-level or page-level update date, add the date there, not per row.
