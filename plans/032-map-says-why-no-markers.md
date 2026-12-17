# Plan 032: The map says why it has no markers

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before the next step. If a STOP condition occurs, stop and report. When done, update this plan's row in `plans/README.md` (if that file or row is missing on your branch, report the status instead).
>
> **Drift check (run first)**: `git diff --stat 142ee9b..HEAD -- src/components/IncidentExplorer.tsx src/lib/incident-format.ts tests/components.test.ts`. Expected: no output. Otherwise compare the excerpts below; on a mismatch, STOP.

## Status

- **Priority**: P2
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none
- **Category**: direction (usability)
- **Planned at**: commit `142ee9b` (remote `main`), 2026-12-04

## Why this matters

Incidents that name only the municipality get no marker, by design. In the data published on 3 December all records were of this kind, so the map showed boundaries and one small corner button while the list had entries. It looks broken or empty.

## Current state

`src/components/IncidentExplorer.tsx`, around lines 180-198 (abridged):

```tsx
<div className="text-sm">
  <div role="status" aria-live="polite" className="inline"> ... </div>
  {visible.length > 0 ? <>{" "}<a href="#lista-ocorrencias" className="ml-2 whitespace-nowrap underline">Saltar o mapa e ver a lista</a></> : null}
  {concelhoOnly > 0 ? (<p className="mt-1">...<button type="button" className="underline" onClick={() => update({ area: "" })}>Ver todo o concelho</button></p>) : null}
</div>
```

`visible` is the filtered array of `PublicIncident`; each has `precision`, where `"CONCELHO"` means municipality only. `src/lib/incident-format.ts` holds pure text helpers and already imports the `PublicIncident` type.

Conventions: comments, UI text and test names in European Portuguese. `tests/components.test.ts` uses Vitest and `@/...` imports. Rules to keep: the location disclaimer under the map stays; no marker is added for a municipality-only incident.

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Install | `npm ci` | exit 0 |
| Typecheck | `npm run typecheck` | exit 0 |
| Lint | `npm run lint` | exit 0 |
| Tests | `npm test` | all pass |
| Browser (bash) | `export DATABASE_URL="file:$(pwd -W 2>/dev/null \|\| pwd)/data/build-check.db" && npx prisma migrate deploy && npm run data:bootstrap && npm run build && npm run test:e2e` | all pass |

Never point `DATABASE_URL` at `data/voz-torres-vedras.db`.

## Scope

**In scope**: `src/lib/incident-format.ts`, `src/components/IncidentExplorer.tsx`, `tests/components.test.ts`.
**Out of scope**: `IncidentMap.tsx`, `e2e/**`, map size.

## Git workflow

- Branch `advisor/032-no-marker-note` from `origin/main` (at least `142ee9b`; run `git fetch origin` first).
- Plain-sentence English commit messages. Do not push or open a PR unless instructed.

## Steps

### Step 1: A pure helper

In `incident-format.ts`:

```ts
/** Aviso quando nada do que está visível pode ter marcador: um mapa vazio não quer dizer que não há ocorrências. */
export function noMarkerNote(items: Pick<PublicIncident, "precision">[]): string | null {
  if (items.length === 0 || items.some((item) => item.precision !== "CONCELHO")) return null;
  return items.length === 1
    ? "A ocorrência visível não indica a freguesia na fonte: o mapa não tem marcador. Está na lista."
    : "Nenhuma das ocorrências visíveis indica a freguesia na fonte: o mapa não tem marcadores. Estão todas na lista.";
}
```

**Verify**: `npm run typecheck` → exit 0.

### Step 2: Show it

In `IncidentExplorer.tsx`, inside the excerpted `<div className="text-sm">`, after the `concelhoOnly` paragraph, render `<p className="mt-1 font-medium">` with `noMarkerNote(visible)` when it is not `null`.

**Verify**: `npm run typecheck && npm run lint` → exit 0.

### Step 3: Tests

In `tests/components.test.ts`: empty list → `null`; one `CONCELHO` → contains «Está na lista»; two `CONCELHO` → contains «Estão todas na lista»; one `CONCELHO` plus one `FREGUESIA` → `null`.

**Verify**: `npm test` → all pass. Then run the browser command → all pass.

## Test plan

The four cases of step 3, plus the existing browser tests.

## Done criteria

- [ ] `npm run typecheck`, `npm run lint`, `npm test` exit 0; browser tests pass
- [ ] `git grep -n noMarkerNote -- src/components/IncidentExplorer.tsx` matches
- [ ] `git status` shows only in-scope files (and `plans/README.md`)

## STOP conditions

- The excerpted block is not there.
- A browser test about the height above the map fails.

## Maintenance notes

- Plan 026 (more recognised places) will make this note rarer, not unnecessary.
