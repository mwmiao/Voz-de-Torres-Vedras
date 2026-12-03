# Plan 023: Institution names and residences no longer place an incident on the map

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md` — unless a reviewer dispatched you and told you they
> maintain the index.
>
> **Drift check (run first)**: `git diff --stat ad3a8d6..HEAD -- ingestion/parsers/ocorrencias.ts tests/incidents.test.ts tests/incident-regressions.test.ts`
> Plan 022 is expected to have changed `ocorrencias.ts` (`safePlace`,
> `assembleIncident`) and `tests/incidents.test.ts`. Compare only the
> `detectPlace` excerpts below; on a mismatch there, STOP.

## Status

- **Priority**: P1
- **Effort**: S
- **Risk**: MED (some incidents will move from a locality to the whole municipality)
- **Depends on**: plans/022-domestic-violence-parish-only.md (same file)
- **Category**: bug (correctness, privacy)
- **Planned at**: commit `ad3a8d6`, 2026-12-02

## Why this matters

The place of an incident is the first known place name in the report that follows a preposition. That includes names that say nothing about where it happened. All three of these were reproduced:

| Text | Placed at today |
|---|---|
| `Incêndio em Torres Vedras combatido pelos Bombeiros Voluntários do Maxial` | locality Maxial |
| `GNR do posto da Silveira deteve um homem em Torres Vedras` | parish Silveira |
| `Homem residente no Turcifal detido em Torres Vedras` | parish Turcifal |

The first two draw a false location. The third points the map at where a person lives. The site's rule is that a place is only shown when the source says the incident happened there; with doubt, show less (the whole municipality).

## Current state

`ingestion/parsers/ocorrencias.ts`:

```ts
/** Concelhos vizinhos: uma notícia que também os refere pode não ser sobre Torres Vedras. */
const OTHER_CONCELHOS = ["lourinha", "mafra", "sobral de monte agraco", "cadaval", "alenquer", "bombarral", "arruda dos vinhos", "caldas da rainha", "peniche", "obidos", "sintra", "loures"];
/** Só conta um nome de lugar precedido de uma preposição: «Silveira» também é um apelido. */
const LOCATIVE = "(?:em|na|no|nas|nos|de|da|do|das|dos|freguesia d[aeo]|localidade d[aeo]|lugar d[aeo]|zona d[aeo])";

const placeRegex = (pattern: string) => new RegExp(`(?:^|[^a-z0-9])${LOCATIVE}\\s+${pattern.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?=$|[^a-z0-9])`, "g");
```

```ts
export function detectPlace(text: string): PlaceDetection {
  const key = searchKey(text).replaceAll("-", " ");
  const concelho = mentions(key, "torres vedras");
  const found: { index: number; place: IncidentPlace }[] = [];
  for (const localidade of LOCALIDADES) {
    for (const pattern of localidade.patterns) {
      // A cidade só conta com expressões como «cidade de Torres Vedras», que já incluem a preposição.
      const regex = localidade.name.startsWith("Torres Vedras") ? new RegExp(pattern, "g") : placeRegex(pattern);
      for (const match of key.matchAll(regex)) found.push({ index: match.index, place: localidadePlace(localidade.name)! });
    }
  }
  for (const freguesia of FREGUESIAS) {
    for (const pattern of freguesia.patterns) {
      for (const match of key.matchAll(placeRegex(pattern))) found.push({ index: match.index, place: freguesiaPlace(freguesia.slug)! });
    }
  }
  ...
  const otherConcelhos = OTHER_CONCELHOS.filter((name) => mentionsAsPlace(key, name));
```

`searchKey` (from `src/lib/search.ts`) strips accents and lowercases. Commas and full stops stay in `key`. `LOCALIDADES` (`src/lib/incidents.ts`) and `FREGUESIAS` (`src/lib/alerts.ts`) each have a `patterns` array of accent-free names.

A similar idea already exists for neighbouring municipalities: the comment above `otherConcelhos` says a neighbour only counts as a place, not when it is part of an institution's name.

**Conventions**: comments in European Portuguese; tests in Vitest with Portuguese descriptions. Pattern to follow: `describe("área geográfica", ...)` in `tests/incidents.test.ts`.

## Commands you will need

| Purpose   | Command             | Expected on success |
|-----------|---------------------|---------------------|
| Install   | `npm ci`            | exit 0              |
| Typecheck | `npm run typecheck` | exit 0              |
| Lint      | `npm run lint`      | exit 0              |
| Tests     | `npm test`          | all pass            |

## Scope

**In scope**:
- `ingestion/parsers/ocorrencias.ts`
- `tests/incidents.test.ts`

**Out of scope**:
- `ingestion/parsers/alertas.ts` (`detectFreguesias`): official notices, different rules.
- `src/lib/incidents.ts`, `src/lib/alerts.ts`: no changes to the name lists here (plan 026 extends them).
- The existing `concelho` and `otherConcelhos` detection: both must keep reading the unmasked text.

## Git workflow

- Branch: `advisor/023-place-mentions`, from the branch or `main` that contains plan 022.
- Commit messages are plain sentences. Do NOT push or open a PR unless instructed.

## Steps

### Step 1: Mask the phrases that do not locate anything

In `ingestion/parsers/ocorrencias.ts`, add a function `withoutNonPlaces(key: string): string` that returns `key` with certain phrases replaced by **the same number of spaces** (match positions must not move, because `found` is sorted by index).

Build it from:

- `NAME`: an alternation of every pattern in `LOCALIDADES` and `FREGUESIAS`, plus `OTHER_CONCELHOS` and `"torres vedras"`, each regex-escaped, **sorted longest first**.
- `OF`: `(?:d[aeo]s?\s+(?:freguesia\s+d[aeo]\s+)?)`
- `NAMES`: `${OF}(?:NAME)(?:\s*(?:,|\se)\s*${OF}?(?:NAME))*` (so «Bombeiros de Runa e do Maxial» is masked whole).
- Institutions: `(?:bombeiros(?:\s+(?:voluntarios|municipais|sapadores))?|corporacao(?:\s+de\s+bombeiros)?|posto(?:\s+territorial)?(?:\s+d[ae]\s+gnr)?|destacamento(?:\s+territorial)?|esquadra(?:\s+d[ae]\s+psp)?|gnr|psp|centro\s+de\s+saude|hospital|junta(?:\s+de)?)\s+` followed by `NAMES`.
- Residence: `(?:residentes?|moradora?s?|moradores|natural|naturais|reside|residem|residia|com\s+residencia)\s+` followed by an optional `(?:em|na|no|nas|nos)\s+freguesia\s+` or `(?:em|na|no|nas|nos|de|da|do)\s+(?:freguesia\s+d[aeo]\s+|localidade\s+d[aeo]\s+)?`, then `(?:NAME)`.

Anchor both on a non-alphanumeric boundary before the first word and after the last name, as `mentions()` does.

Then, in `detectPlace`, run the two `matchAll` loops over `withoutNonPlaces(key)` instead of `key`. `concelho` and `otherConcelhos` keep using `key`.

Add a one-line comment: «Nomes de instituições («Bombeiros do Maxial») e moradas de pessoas («residente no Turcifal») não dizem onde aconteceu.»

**Verify**: `npm run typecheck && npm test` → exit 0, all existing tests pass.

### Step 2: Tests

**Verify**: `npm test` → all pass, including the new cases.

## Test plan

In `tests/incidents.test.ts`, inside `describe("área geográfica", ...)`, one test `"ignora nomes de instituições e moradas de pessoas"`:

| Input | Expected `detectPlace(input)` |
|---|---|
| `Incêndio em Torres Vedras combatido pelos Bombeiros Voluntários do Maxial` | `place: null` |
| `GNR do posto da Silveira deteve um homem em Torres Vedras` | `place: null` |
| `Homem residente no Turcifal detido em Torres Vedras` | `place: null` |
| `Bombeiros de Runa e do Maxial combateram um fogo em Torres Vedras` | `place: null`, `multipleFreguesias: false` |
| `Incêndio na Silveira combatido pelos Bombeiros do Maxial, em Torres Vedras` | `place.placeName: "Silveira"`, `multipleFreguesias: false` |
| `Homem residente na Silveira detido em Santa Cruz, Torres Vedras` | `place.placeName: "Santa Cruz"` |
| `Fogo num posto de combustível na Silveira, Torres Vedras` | `place.placeName: "Silveira"` |
| `Acidente junto à escola da Silveira, Torres Vedras` | `place.placeName: "Silveira"` |

## Done criteria

- [ ] `npm run typecheck`, `npm run lint`, `npm test` exit 0
- [ ] All eight rows above are asserted and pass
- [ ] `tests/incident-regressions.test.ts` passes unchanged
- [ ] `git status` shows only the in-scope files (plus `plans/README.md`)

## STOP conditions

- An existing test in `tests/incident-regressions.test.ts` fails: those are real articles. Report which phrase was masked.
- A row of the table cannot pass without changing the name lists.
- A verification fails twice after a reasonable fix attempt.

## Maintenance notes

- The mask is deliberately narrow. When a false pin shows up, add the phrase here with a test.
- Plan 026 adds many more names; `NAME` picks them up automatically, which is why this lands first.
- Not covered: «Associação … da X», «clube de X». Add only with a real example.
- Stored incidents are corrected only when their article is read again (within the 14-day window).
