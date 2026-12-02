# Plan 022: Domestic violence cases are never located more precisely than the parish

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md` — unless a reviewer dispatched you and told you they
> maintain the index.
>
> **Drift check (run first)**: `git diff --stat ad3a8d6..HEAD -- ingestion/parsers/ocorrencias.ts ingestion/updaters/incidents.ts src/lib/incidents.ts tests/incidents.test.ts tests/updaters.test.ts`
> If any in-scope file changed since this plan was written, compare the
> "Current state" excerpts against the live code before proceeding; on a
> mismatch, treat it as a STOP condition.

## Status

- **Priority**: P1
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none
- **Category**: bug (privacy)
- **Planned at**: commit `ad3a8d6`, 2026-12-02

## Why this matters

The site promises, on `/privacidade` and in the method text of `/seguranca`: "Em casos de violência doméstica, só é indicada a freguesia." The code only keeps that promise when domestic violence is the **main category** of a **single** report. Two paths break it:

1. A case whose main category is something else but which carries the tag «Violência doméstica» (for example a weapons seizure inside a domestic violence case) keeps a named locality with a 900 m circle.
2. When a second source is matched to an existing case and adds detail, the updater copies that source's place onto the case. It only checks the second source's category. A domestic violence case located at parish level receives the locality from a source that calls it «Agressão». This was reproduced during the audit.

A small locality can identify the people involved.

## Current state

- `ingestion/parsers/ocorrencias.ts` — turns text into an incident record. `safePlace` applies place policy.
- `ingestion/updaters/incidents.ts` — writes records to the database, matches second sources, and reconciles.
- `src/lib/incidents.ts` — shared constants, including `INCIDENT_FLAGS`.

`ingestion/parsers/ocorrencias.ts:323-329`:

```ts
/** Políticas de lugar: violência doméstica só ao nível da freguesia, áreas públicas só de fontes fiáveis. */
function safePlace(place: IncidentPlace, category: IncidentCategory, tier: SourceTier): IncidentPlace {
  // Em violência doméstica, uma localidade pequena pode identificar as pessoas: fica a freguesia.
  const tooPrecise = category === "VIOLENCIA_DOMESTICA" || (place.precision === "AREA_PUBLICA" && !isReliable(tier));
  if (!tooPrecise || place.precision === "FREGUESIA" || place.precision === "CONCELHO") return place;
  return freguesiaPlace(place.freguesiaSlug) ?? place;
}
```

and inside `assembleIncident` (around line 343 and 366-379):

```ts
  const place = safePlace(facts.place, facts.category, source.sourceTier);
  ...
    summary: neutralSummary(facts.category, place),
  ...
    tags: facts.tags,
  ...
    flags: facts.incidentStart ? facts.flags : [...facts.flags, "data-da-publicacao"],
```

`facts.tags` holds Portuguese labels from `INCIDENT_CATEGORY_LABEL` (the domestic violence label is `"Violência doméstica"`). Hand-curated records may type tags by hand.

`ingestion/parsers/ocorrencias.ts` also exports `freguesiaPlace(slug)` and `neutralSummary(category, place)`.

`ingestion/updaters/incidents.ts:111-114`:

```ts
    // Só autoridades e imprensa podem tornar a localização ou a hora mais precisas.
    if (match.agreement === "ACRESCENTA" && !isUnofficial(record.sourceTier) && record.category !== "VIOLENCIA_DOMESTICA") {
      await db.incident.update({ where: { id: incident.id }, data: { ...placeFields(record), geographicArea: record.placeName, hasTime: record.hasTime || incident.hasTime, incidentStart: record.hasTime ? start : incident.incidentStart } });
    }
```

Note this update changes the place but not `summary`, which names the place.

`updatePrimary` in the same file (around lines 183-217) rewrites `flags: encodeList("flags", record.flags)` and `...placeFields(record)` from the primary source when its content hash changes, so a marker stored in `flags` must be carried over there.

`reconcileIncidents` in the same file runs at the end of each collection and only loads incidents that are not archived and fall within the last 15 days.

`src/lib/incidents.ts`, near the end:

```ts
/** Indícios que a extração encontra no texto, guardados como palavras-chave e nunca como texto. */
export const INCIDENT_FLAGS = ["grave", "menores", "violencia", "desmentido", "em-desenvolvimento", "data-da-publicacao"] as const;
```

`flags` is a stored string. It is not part of the public type (`toPublicIncident` only reads `data-da-publicacao`) and not in the CSV export, so adding a flag value needs no schema migration and exposes nothing.

`IncidentReference.claim` is a stored string built by `structuredClaim`: `"<category label> · <place> · <day>"`, prefixed with `"Desmente: "` when the source denies. It is not shown publicly.

**Conventions**: code comments and UI text are in European Portuguese. `searchKey()` from `src/lib/search.ts` strips accents and lowercases. Comments explain why, briefly.

## Commands you will need

| Purpose   | Command             | Expected on success |
|-----------|---------------------|---------------------|
| Install   | `npm ci`            | exit 0              |
| Typecheck | `npm run typecheck` | exit 0              |
| Lint      | `npm run lint`      | exit 0              |
| Tests     | `npm test`          | all pass (239 tests before this plan) |

## Scope

**In scope**:
- `src/lib/incidents.ts`
- `ingestion/parsers/ocorrencias.ts`
- `ingestion/updaters/incidents.ts`
- `tests/incidents.test.ts`
- `tests/updaters.test.ts`

**Out of scope**:
- `prisma/schema.prisma` and migrations: none are needed.
- `src/components/**`, `src/app/**`: the public texts already state the rule.
- `src/lib/verification.ts`: matching and review rules do not change.
- The text of existing tags. Do not add a «Violência doméstica» tag to a case that lacks it: tags are shown publicly.

## Git workflow

- Branch: `advisor/022-domestic-violence-precision` from `origin/main`.
- Commit messages are plain sentences, e.g. `State in the Métricas intro that the current year is still incomplete.`
- Do NOT push or open a PR unless instructed.

## Steps

### Step 1: One definition of "this is a domestic violence case"

In `src/lib/incidents.ts`:

1. Add `"violencia-domestica"` to `INCIDENT_FLAGS`.
2. Add and export a pure function:

```ts
/** Violência doméstica como tipo, etiqueta ou indício guardado: nestes casos o lugar nunca passa da freguesia. */
export function isDomesticViolence(item: { category: IncidentCategory; tags?: readonly string[]; flags?: readonly string[] }): boolean {
  return (
    item.category === "VIOLENCIA_DOMESTICA" ||
    Boolean(item.flags?.includes("violencia-domestica")) ||
    Boolean(item.tags?.some((tag) => searchKey(tag) === "violencia domestica"))
  );
}
```

`searchKey` is imported from `./search`.

**Verify**: `npm run typecheck` → exit 0.

### Step 2: Apply it when a record is assembled

In `ingestion/parsers/ocorrencias.ts`:

- Change `safePlace` to receive a boolean `domestic` instead of the category, with `const tooPrecise = domestic || (place.precision === "AREA_PUBLICA" && !isReliable(tier));`.
- In `assembleIncident`, compute `const domestic = isDomesticViolence(facts);` (facts has `category`, `tags`, `flags`), pass it to `safePlace`, and when `domestic` is true make sure the returned record's `flags` include `"violencia-domestica"` exactly once.

**Verify**: `npm test` → all pass. If an existing test fails only because it compares an exact `flags` array of a domestic violence record, update that expectation.

### Step 3: Enforce it on stored cases

In `ingestion/updaters/incidents.ts` add one helper and use it everywhere a stored place can change:

```ts
/**
 * Violência doméstica em qualquer fonte da ocorrência: o lugar guardado desce para a freguesia,
 * com o resumo refeito, e o indício fica gravado para as próximas recolhas.
 */
async function enforceDomesticPrecision(db: PrismaClient, incidentId: string): Promise<boolean>
```

Behaviour:

1. Load the incident with its references (include removed references: a removed source still told us what the case is).
2. It is domestic when `isDomesticViolence({ category, tags: decodeList("tags", incident.tags), flags: decodeFlags(incident.flags) })`, **or** any `reference.claim`, after removing a leading `"Desmente: "`, starts with `INCIDENT_CATEGORY_LABEL.VIOLENCIA_DOMESTICA + " ·"`.
3. If not domestic, return `false` without writing.
4. Add the flag `"violencia-domestica"` if missing.
5. If `precision` is not `FREGUESIA` and not `CONCELHO`, replace the place fields with `freguesiaPlace(incident.freguesiaSlug)`, set `geographicArea` to that `placeName`, and set `summary` to `neutralSummary(incident.category, place)`.
6. Write only if something changed; return whether it did. Do **not** change `contentHash`.

Call sites:

- `applyIncident`, matched-source branch: after the reference is created. Replace the `ACRESCENTA` condition so that nothing is refined when either side is domestic: skip the place copy when `isDomesticViolence(record)` or the existing incident is domestic (same test as above). The time refinement (`hasTime`, `incidentStart`) may still apply.
- If the new record is domestic but its tags caused it (its category differs), the helper needs to know: before calling it, when `isDomesticViolence(record)` is true, add the flag `"violencia-domestica"` to the existing incident's `flags`.
- When a non-domestic `ACRESCENTA` source does refine the place, also set `summary: neutralSummary(incident.category, record)` in that same update, so the summary names the same place as the card.
- `updatePrimary`: if the existing incident already has the flag `"violencia-domestica"`, keep it in the new `flags` and pass the new place through `freguesiaPlace` (when it is more precise than the parish) before building `data` and before `hashOf(data)`. Build `summary` from the coarsened place.
- `reconcileIncidents`: before assessing, run the helper over every incident whose `precision` is `LOCALIDADE`, `AREA_PUBLICA` or `ZONA_APROXIMADA`, **without** the date or archive filter, so older and archived rows (which appear in the older list and in the CSV) are corrected too. Then load the incidents for assessment as today. For each corrected row, call `logIncident(context, "ATUALIZADO", incident.key, "lugar reduzido à freguesia: violência doméstica")`.

**Verify**: `npm run typecheck && npm run lint` → exit 0.

### Step 4: Tests

Add the tests below.

**Verify**: `npm test` → all pass, with at least 5 more tests than before.

## Test plan

In `tests/incidents.test.ts`, inside `describe("montagem única de relatos", ...)` (it already has `facts()` and `source()` builders):

1. `category: "SEGURANCA_PUBLICA", tags: ["Violência doméstica"]` with the LOCALIDADE place from that block, source tier `IMPRENSA` → `precision: "FREGUESIA"`, `placeName: "Silveira"`, `flags` contains `"violencia-domestica"`.
2. A non-domestic `FURTO` with the same place keeps `precision: "LOCALIDADE"`.

In `tests/updaters.test.ts` (it creates a real temporary SQLite database with `database()`; follow that pattern and clear `incident`, `incidentReference` and `incidentLog` first). Build records with `buildIncident` from `../ingestion/parsers/ocorrencias`, using `sourceTier: "IMPRENSA"`, different URLs on different hosts, and `now` equal to `published`:

3. Record A: title `"Violência doméstica na Silveira, Torres Vedras"`, text `"Caso registado hoje na freguesia da Silveira, Torres Vedras."`. Record B: title `"Agressão em Santa Cruz, Torres Vedras"`, text `"Hoje em Santa Cruz, Torres Vedras, uma agressão."`. Apply A then B → one incident, `precision: "FREGUESIA"`, `placeName: "Silveira"`, one reference with agreement `ACRESCENTA`.
4. Reverse order (B then A) → the incident ends with `precision: "FREGUESIA"`, and `summary` contains `"Silveira"` and not `"Santa Cruz"`.
5. Continue from 4: apply B again with a changed title so `updatePrimary` rewrites it → still `FREGUESIA`.
6. Insert directly a row with `category: "VIOLENCIA_DOMESTICA"`, `precision: "LOCALIDADE"`, `incidentStart` 40 days before `now`, run `reconcileIncidents(db, { now, runStartedAt: now, decisions: new Map() })` → the row is `FREGUESIA`.

If case 3 or 4 does not produce a match (two separate incidents), STOP and report the `matchClaim` result rather than changing `src/lib/verification.ts`.

## Done criteria

- [ ] `npm run typecheck`, `npm run lint`, `npm test` exit 0
- [ ] `grep -n "record.category !== \"VIOLENCIA_DOMESTICA\"" ingestion/updaters/incidents.ts` returns nothing
- [ ] `grep -n "isDomesticViolence" ingestion/parsers/ocorrencias.ts ingestion/updaters/incidents.ts` shows uses in both files
- [ ] The new tests exist and pass
- [ ] `git status` shows no changes outside the in-scope list (plus `plans/README.md`)

## STOP conditions

- The excerpts above do not match the live code.
- The fix appears to need a schema migration.
- A verification fails twice after a reasonable fix attempt.

## Maintenance notes

- After merging, the next data collection run (`npm run update:data`) corrects rows already stored on the deployed instance. Until it runs, old rows keep their old place.
- Anything new that writes `latitude`, `placeName` or `precision` on an incident must go through `enforceDomesticPrecision`.
- Reviewer: check that no public field gained a hint of domestic violence that was not there before.
