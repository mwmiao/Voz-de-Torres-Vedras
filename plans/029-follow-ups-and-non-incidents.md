# Plan 029: Appeals for help and prevention events are not incidents

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before the next step. If a STOP condition occurs, stop and report. When done, update this plan's row in `plans/README.md` (if that file or row is missing on your branch, report the status instead).
>
> **Drift check (run first)**: `git diff --stat 142ee9b..HEAD -- ingestion/parsers/ocorrencias.ts tests/incidents.test.ts`. A `DETOUR` rule from plan 028 is expected. Any change to `NOT_AN_INCIDENT` or `buildIncident` is a STOP condition.

## Status

- **Priority**: P1
- **Effort**: S
- **Risk**: MED (a stricter title rule can drop a real incident)
- **Depends on**: none (apply after 028 to avoid merge conflicts)
- **Category**: bug
- **Planned at**: commit `142ee9b` (remote `main`), 2026-12-04

## Why this matters

The published data shows one house fire twice: from the news of the fire (19 November) and from the later «Família de Torres Vedras que perdeu casa em incêndio pede ajuda para recomeçar a vida». «Prevenção de incêndios no Centro Histórico em destaque em Encontro sobre Riscos Urbanos» is also read as a fire.

## Current state

`ingestion/parsers/ocorrencias.ts:43-44`:

```ts
/** Iniciativas, balanços e campanhas não são ocorrências. */
const NOT_AN_INCIDENT = /\bcampanha\b|sensibiliza|\bbalanco\b|atividade operacional|acao de formacao|\bexercicio\b|\bsimulacro\b|dia (mundial|nacional|internacional)/;
```

In `buildIncident` (line 439):

```ts
  if (NOT_AN_INCIDENT.test(searchKey(title))) return reject(url, "não descreve uma ocorrência (campanha, balanço ou iniciativa)");
```

`searchKey` lowercases and removes accents.

**Already measured, do not retry**: merging the duplicate by word similarity does not work. With `titleFingerprint` and `fingerprintSimilarity`, the two reports of the same fire score about 0.07 on titles and 0.13 on text, while two *different* fires of the same day score 0.11 and 0.21. Do not change `src/lib/verification.ts`.

Conventions: comments and test names in European Portuguese; tests use Vitest.

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Install | `npm ci` | exit 0 |
| Typecheck | `npm run typecheck` | exit 0 |
| Lint | `npm run lint` | exit 0 |
| Tests | `npm test` | all pass |

## Scope

**In scope**: `ingestion/parsers/ocorrencias.ts`, `tests/incidents.test.ts`.
**Out of scope**: `src/lib/verification.ts`, category rules, stored records.

## Git workflow

- Branch `advisor/029-non-incidents` from `origin/main` (at least `142ee9b`; run `git fetch origin` first).
- Plain-sentence English commit messages. Do not push or open a PR unless instructed.

## Steps

### Step 1: Extend the title rule

Append these alternatives to `NOT_AN_INCIDENT` and `export` the constant (plan 033 reuses it):

```
pedem? ajuda|angaria|recolha de fundos|\bprevencao d[aeo]s?\b|\bencontro sobre\b|\bseminario\b|\bconferencia sobre\b|\bworkshop\b|\bpalestra\b
```

Update the comment to mention appeals for help and events.

**Verify**: `npm run typecheck && npm test` → exit 0.

### Step 2: Tests

Use `buildIncident` the way the existing tests in `tests/incidents.test.ts` do, each with a body describing a fire or theft in Torres Vedras:

- rejected (`kind: "incident-rejected"`): both titles quoted in «Why this matters»;
- accepted: «Incêndio em habitação deixa casal e dois filhos desalojados em Torres Vedras»;
- accepted: «PJ revela em conferência de imprensa detenção em Torres Vedras»;
- accepted: «Encontrado carro furtado em Torres Vedras».

**Verify**: `npm test` → all pass, 5 new cases.

## Test plan

The five cases in step 2.

## Done criteria

- [ ] `npm run typecheck`, `npm run lint`, `npm test` exit 0
- [ ] The five cases exist and pass
- [ ] `git status` shows only in-scope files (and `plans/README.md`)

## STOP conditions

- An existing regression test fails.
- One of the three «accepted» titles is rejected.

## Maintenance notes

- Rejection does not remove a record already stored; it leaves the 14-day window by itself. A person can remove one sooner with an `arquivar` decision in `prisma/data/revisoes-ocorrencias.json`.
- Follow-ups worded differently can still slip through. Review titles with `npm run diagnose:incidents`.
