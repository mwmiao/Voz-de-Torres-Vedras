# Plan 028: Detour and alternative routes never decide where an incident is

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before the next step. If a STOP condition occurs, stop and report. When done, update this plan's row in `plans/README.md` (if that file or row is missing on your branch, report the status instead).
>
> **Drift check (run first)**: `git diff --stat 142ee9b..HEAD -- ingestion/parsers/ocorrencias.ts tests/incidents.test.ts`. Expected: no output. Otherwise compare the excerpts below with the live code; on a mismatch, STOP.

## Status

- **Priority**: P1
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none
- **Category**: bug
- **Planned at**: commit `142ee9b` (remote `main`), 2026-12-04

## Why this matters

A real article about a road closure on Rua Leonel Trindade, in the city of Torres Vedras, is placed in **Ponte do Rol**, because it says drivers «devem preferencialmente usar a A8 como alternativa ou alternativas como a Variante da Ponte do Rol (a Oeste) ou por Ermegeira, Abrunheira e Ramalhal (a Este)». That puts a wrong location on a public map. Without that sentence the article resolves to the municipality only, which is correct.

## Current state

`ingestion/parsers/ocorrencias.ts`:

```ts
// line 105
const withoutNonPlaces = (key: string) => NON_PLACES.reduce((text, regex) => text.replace(regex, (match) => " ".repeat(match.length)), key);
// line 150
export function detectPlace(text: string): PlaceDetection {
  const key = searchKey(text).replaceAll("-", " ");
  const concelho = mentions(key, "torres vedras");
  const found: { index: number; place: IncidentPlace }[] = [];
  const located = withoutNonPlaces(key);
```

Replacements keep the same length so positions do not move. `searchKey` (`src/lib/search.ts`) lowercases and removes accents but keeps punctuation. Places are searched in `located`; `otherConcelhos` is computed from `key`.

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
**Out of scope**: the lists of localities, freguesias and non-places; category rules.

## Git workflow

- Branch `advisor/028-detour-routes` from `origin/main` (at least `142ee9b`; run `git fetch origin` first).
- Plain-sentence English commit messages. Do not push or open a PR unless instructed.

## Steps

### Step 1: Blank detour clauses before looking for places

Next to `withoutNonPlaces` add:

```ts
/** O que vem depois de «desvio» ou «alternativa», até ao fim da frase, é o percurso a seguir: não é onde aconteceu. */
const DETOUR = /\b(?:alternativas?|desvios?|desviad[oa]s?)\b[^.!?]*/g;
const withoutDetours = (key: string) => key.replace(DETOUR, (match) => " ".repeat(match.length));
```

and change the last excerpted line to `const located = withoutDetours(withoutNonPlaces(key));`. Leave `concelho` and `otherConcelhos` as they are.

**Verify**: `npm run typecheck && npm test` → exit 0.

### Step 2: Tests

In `tests/incidents.test.ts`, next to the other `detectPlace` tests:

- «Corte de trânsito na Rua Leonel Trindade, em Torres Vedras. Os pesados devem usar a A8 como alternativa ou a Variante da Ponte do Rol ou por Ermegeira e Ramalhal.» → `place` is `null`, `concelho` is `true`;
- «Acidente em Runa obriga a desvio pela Ventosa.» → `place.placeName` is `"Runa"`, `multipleFreguesias` is `false`;
- «Há desvios em vigor. O incêndio foi no Turcifal.» → `place.placeName` is `"Turcifal"`.

**Verify**: `npm test` → all pass, 3 new tests.

## Test plan

The three cases in step 2.

## Done criteria

- [ ] `npm run typecheck`, `npm run lint`, `npm test` exit 0
- [ ] The three tests exist and pass
- [ ] `git status` shows only in-scope files (and `plans/README.md`)

## STOP conditions

- An existing place or regression test fails.
- `detectPlace` does not look as excerpted. (Plan 026, if merged, may have changed the matching in the same function; applying the extra blanking to `located` is still compatible.)

## Maintenance notes

- The rule errs towards less precision: a real location written after «desvio» in the same sentence is lost and the record falls back to the municipality.
- Stored records still present in a feed are corrected when the source is re-read; plan 030 raises the source versions so this happens at once.
