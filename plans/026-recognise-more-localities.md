# Plan 026: Reports that name a village or neighbourhood are placed there

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md` — unless a reviewer dispatched you and told you they
> maintain the index.
>
> **Drift check (run first)**: `git diff --stat ad3a8d6..HEAD -- src/lib/incidents.ts ingestion/parsers/ocorrencias.ts`
> Changes from plans 022 and 023 are expected (a new flag and
> `isDomesticViolence`; a mask applied in `detectPlace`). Anything else that
> touches `LOCALIDADES` or the loops in `detectPlace` is a STOP condition.

## Status

- **Priority**: P2
- **Effort**: M
- **Risk**: MED (more names means more chances of a same-name mistake)
- **Depends on**: plans/022-domestic-violence-parish-only.md, plans/023-no-pins-from-institutions-or-residence.md
- **Category**: direction
- **Planned at**: commit `ad3a8d6`, 2026-12-02

## Why this matters

The parser knows 15 localities and the freguesia names. A report that names any other village or neighbourhood, such as «no Bairro Perna de Pau, em Torres Vedras» or «na praia Azul», falls back to «Concelho inteiro», which has no marker. In the owner's local database 3 of 4 records were municipality-only (a very small sample). More recognised names give more incidents an approximate, honest place.

This stays within the site's rules: a locality is shown only as a 900 m circle around the centre of a named place, never a street or building.

## Current state

`src/lib/incidents.ts`:

```ts
/**
 * Localidades com nome próprio dentro de uma freguesia. O ponto é o centro do lugar no OpenStreetMap,
 * arredondado, e é sempre mostrado com um raio: nunca aponta uma rua ou um edifício.
 * `patterns` é texto sem acentos, como em searchKey.
 */
export const LOCALIDADES = [
  { name: "Torres Vedras (cidade)", patterns: ["cidade de torres vedras", "centro de torres vedras", "centro da cidade de torres vedras"], freguesia: "santa-maria-sao-pedro-matacaes", point: [39.0915, -9.259] },
  { name: "Santa Cruz", patterns: ["santa cruz"], freguesia: "silveira", point: [39.1351, -9.3817] },
  ...
] as const satisfies readonly { name: string; patterns: readonly string[]; freguesia: string; point: readonly [number, number] }[];
```

The 15 entries: Torres Vedras (cidade), Santa Cruz, Porto Novo, Póvoa de Penafirme, Assenta, Cambelas, Matacães, Varatojo, Maxial, Monte Redondo, Ermegeira, Campelos, Outeiro da Cabeça, Carvoeira, Carmões. All 15 points fall inside their stated freguesia polygon (checked at planning time).

`public/geo/freguesias-torres-vedras.json` is a GeoJSON `FeatureCollection` of 15 `MultiPolygon` features with `properties.slug`, `properties.name` (CAOP 2025). Coordinates are `[longitude, latitude]`.

`ingestion/parsers/ocorrencias.ts`: `detectPlace` matches each pattern after a preposition:

```ts
const LOCATIVE = "(?:em|na|no|nas|nos|de|da|do|das|dos|freguesia d[aeo]|localidade d[aeo]|lugar d[aeo]|zona d[aeo])";
```

`de|da|do` also precede surnames («António da Costa»). The key text has hyphens replaced by spaces and no accents.

**Conventions**: comments and UI text in European Portuguese. OpenStreetMap data is under ODbL and must be attributed; the map already shows «© OpenStreetMap».

## Commands you will need

| Purpose   | Command             | Expected on success |
|-----------|---------------------|---------------------|
| Install   | `npm ci`            | exit 0              |
| Typecheck | `npm run typecheck` | exit 0              |
| Lint      | `npm run lint`      | exit 0              |
| Tests     | `npm test`          | all pass            |

## Scope

**In scope**:
- `src/lib/localidades.ts` (create)
- `src/lib/incidents.ts` (move `LOCALIDADES` out and re-export it)
- `ingestion/parsers/ocorrencias.ts` (stricter preposition for new single-word names)
- `src/components/IncidentSection.tsx` (one attribution sentence)
- `tests/localidades.test.ts` (create)

**Out of scope**:
- Streets, house numbers, individual buildings, any geocoding service called at run time.
- Beaches, ports, industrial parks and roads as places (separate idea, not selected).
- `FREGUESIA_POINTS`, `FREGUESIAS` patterns, `PRECISION_RADIUS_M`.
- Database schema.

## Git workflow

- Branch: `advisor/026-localities`, from the branch or `main` that contains plans 022 and 023.
- Plain sentence commit messages. Do NOT push or open a PR unless instructed.

## Steps

### Step 1: Move the list, unchanged

Create `src/lib/localidades.ts` containing the `LOCALIDADES` constant (with its comment and `satisfies` clause). In `src/lib/incidents.ts` replace it with `export { LOCALIDADES } from "./localidades";` and import it where `incidents.ts` itself needs it.

**Verify**: `npm run typecheck && npm test` → exit 0.

### Step 2: A test that guards every entry

Create `tests/localidades.test.ts` (Vitest, import style as `tests/incidents.test.ts`). Implement a small ray-casting point-in-polygon over the GeoJSON (read with `readFileSync`; handle holes in `MultiPolygon`). Assert for every entry:

1. the point lies inside the polygon whose `slug` equals `freguesia`;
2. `name` and each pattern are unique across the list;
3. each pattern equals its own `searchKey(...)` with hyphens replaced by spaces;
4. latitude and longitude have at most 4 decimals.

**Verify**: `npm test` → all pass.

### Step 3: Get the source data (needs the operator's permission)

The coordinates must come from OpenStreetMap. **Never write a coordinate from memory or estimate one.**

Ask the operator for permission to download, stating: source `overpass-api.de` (OpenStreetMap), a JSON file, expected well under 1 MB. Query:

```
[out:json][timeout:60];
area["boundary"="administrative"]["admin_level"="7"]["name"="Torres Vedras"]->.c;
node["place"~"^(town|village|suburb|quarter|neighbourhood|hamlet)$"]["name"](area.c);
out;
```

Save it outside the repository (a temporary directory). If permission is refused or no network is available, STOP with the plan marked BLOCKED.

**Verify**: the file parses as JSON and `elements.length` is greater than 20. Otherwise STOP and report (the area filter may be wrong).

### Step 4: Add entries by these rules

Write a throwaway script outside the repository that, for each element, finds the freguesia polygon containing it and prints a candidate list. Add to `localidades.ts` those that pass **all** rules:

- `place` is `town`, `village`, `suburb`, `quarter` or `neighbourhood`. **Not** `hamlet`: very small places can identify people. List the skipped hamlets in your report so the operator can pick some later.
- The point falls inside exactly one of the 15 polygons.
- The name is not already an entry, and is not any pattern in `FREGUESIAS` (`src/lib/alerts.ts`) nor a freguesia's name: naming a freguesia must keep giving freguesia precision.
- The name is not «Torres Vedras» and not one of `OTHER_CONCELHOS` in `ocorrencias.ts`.
- The name does not appear twice in the result (two places with the same name: skip both and report them).

Round points to 4 decimals. Each new entry: `name` as in OSM, `patterns: [<searchKey of name, hyphens to spaces>]`, `freguesia`, `point`. Add a header comment: «Pontos: OpenStreetMap (ODbL), extraídos a <data>.»

**Verify**: `npm test` → all pass (step 2 guards the new entries).

### Step 5: Stricter matching for single-word new names

Add an optional boolean `estrito` to the entry type. Set it on every **new** entry whose pattern is a single word. In `detectPlace`, for such entries use a preposition list without bare `de|da|do|das|dos`:

```ts
const STRICT_LOCATIVE = "(?:em|na|no|nas|nos|localidade d[aeo]|lugar d[aeo]|zona d[aeo]|bairro d[aeo])";
```

For multi-word names starting with «bairro», no change is needed: «no bairro x» matches the pattern itself.

**Verify**: `npm run typecheck && npm test` → exit 0.

### Step 6: Behaviour tests and attribution

In `tests/localidades.test.ts`, pick two real entries from the list you added (one single-word, one multi-word) and assert with `detectPlace`:

- `"Incêndio em <Nome>, Torres Vedras"` → `precision: "LOCALIDADE"`, `radiusM: 900`;
- for the single-word one, `"O comandante Rui de <Nome> falou em Torres Vedras"` → `place: null`;
- a category of violence domestic through `buildIncident` with that locality → `precision: "FREGUESIA"` (model on `tests/incidents.test.ts` «em violência doméstica mostra apenas a freguesia»).

In `IncidentSection.tsx`, in the «Como verificamos» disclosure, after «Mapa de fundo: OpenStreetMap.» add «Pontos das localidades: OpenStreetMap (ODbL).»

**Verify**: `npm run typecheck && npm run lint && npm test` → exit 0.

## Done criteria

- [ ] `npm run typecheck`, `npm run lint`, `npm test` exit 0
- [ ] `tests/localidades.test.ts` checks every entry against the polygons
- [ ] The list has more than 15 entries, all new ones from the downloaded file
- [ ] The report lists: how many added, which names were skipped and why
- [ ] No downloaded file or script is inside the repository (`git status`)

## STOP conditions

- Permission to download is refused (mark BLOCKED).
- One of the 15 existing entries fails the polygon test.
- `tests/incident-regressions.test.ts` fails after adding names.
- More than 150 entries pass the rules: report the count and ask before adding.

## Maintenance notes

- Reviewer: read the whole list of added names for ones that are common words in Portuguese or surnames («Paço», «Serra», «Boavista»). Remove doubtful ones: a missing pin is better than a wrong one.
- The 15-day window means only recent articles benefit; older records are not re-placed.
- `LOCALIDADES` is bundled into client code through `incidents.ts` imports; if the list grows large, import it only in server and ingestion code.
