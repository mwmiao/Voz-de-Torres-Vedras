# Plan 025: The map comes first, and every click on it is predictable and reversible

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md` — unless a reviewer dispatched you and told you they
> maintain the index.
>
> **Drift check (run first)**: this plan requires plan 024. Confirm that
> `src/components/IncidentList.tsx` exists, that `IncidentPopup.tsx` does not,
> and that `IncidentExplorer.tsx` exports a type `Selection` with fields
> `key`, `title`, `location`, `ids`. If not, STOP. Then run
> `git diff --stat ad3a8d6..HEAD -- src/components/IncidentFilters.tsx src/components/MapLegend.tsx src/components/IncidentSection.tsx`
> (expected: no output).

## Status

- **Priority**: P1
- **Effort**: M
- **Risk**: LOW
- **Depends on**: plans/024-map-selection-panel-and-compact-list.md
- **Category**: bug / UX
- **Planned at**: commit `ad3a8d6`, 2026-12-02

## Why this matters

Measured on the production build with example data:

- The map starts 1025 px down on a 1366×768 desktop and 1691 px down on a 390×664 phone: section intro, filter form, status box and legend all come first.
- Clicking anywhere inside a freguesia silently filters the whole page by that freguesia. Two of three test clicks left «0 ocorrências visíveis».
- A grouped marker (a grey number) only zooms. It shows no list, and nothing returns to the full view; zooming back is manual.

## Current state

- `src/components/IncidentSection.tsx` renders, in order: the «Só os últimos 14 dias» pill, `<h2>`, `<p>{METHOD_INTRO}</p>`, then `<IncidentExplorer>`.
- `src/components/IncidentExplorer.tsx` renders, in order: `<IncidentFilters>`, the status box (`role="status"`, «N ocorrências visíveis» plus the active filters), `<MapLegend />`, then the grid with `#mapa-ocorrencias` (the `LOCATION_DISCLAIMER` paragraph, then the map) and the list column.
- `src/components/IncidentFilters.tsx` — a GET form (works without JavaScript) with four selects (`area`, `tipo`, `estado`, `fonte`), period chips, a `<details>` «Escolher outras datas», and «Limpar filtros».
- `src/components/MapLegend.tsx` — a bordered `<section>` with seven legend items and a `<details>` «O que significa cada estado».
- `src/components/IncidentMap.tsx` — after plan 024 it has `onSelect(selection)`, `onFreguesia(slug)`, `selectedIds`.

Area click (in the `L.geoJSON` setup):

```ts
          onEachFeature: (feature, layer) => {
            layer.bindTooltip(String(feature.properties?.name ?? ""), { sticky: true, direction: "top" });
            layer.on("click", () => callbacks.current.onFreguesia(String(feature.properties?.slug ?? "")));
          },
```

and in the explorer: `onFreguesia={(slug) => update({ area: slug === filters.area ? "" : slug })}`.

Cluster marker (in `drawMarkers`):

```ts
        const marker = L.marker(bounds.getCenter(), { icon: markerIcon(null, all.length), keyboard: true })
          .on("click", () => instance.fitBounds(bounds.pad(0.6), { maxZoom: 14 }))
          .addTo(markers.current);
        label(marker, `${plural(all.length)} em ${names.join(", ")} (${statusBreakdown(all)}). Aproximar o mapa`);
        // Uma ocorrência num grupo abre-se depois de aproximar: o redesenho regista o marcador próprio.
        for (const incident of all) {
          openers.current.set(incident.id, () => {
            instance.once("zoomend", () => openers.current.get(incident.id)?.());
            instance.setView([incident.latitude, incident.longitude], 14);
          });
        }
```

If the map is already at zoom 14 and two places are still grouped, `setView` fires no `zoomend`: nothing happens and a listener stays registered.

Notes added after reviewing plan 024 (branch `advisor/024-map-selection-panel`, 42581e8):
- The map of reveal functions is now called `reveals`, not `openers`, and the cluster marker registers itself in `drawn` for highlighting. The excerpts above predate this.
- Reproduced in a browser: after «Mostrar no mapa» on an incident that stays grouped at zoom 14, pressing zoom out leaves the map at zoom 14, because the leftover listener sets the view again. The reveal fix in step 4 must stop this; add a browser test for it.
- Leaflet does not turn Enter on a marker into `click`. Single markers got a `keypress` handler in plan 024; give the cluster marker the same, or Enter on a group does nothing.
- In the build command below, use `$(pwd -W)` instead of `$PWD`: in Git Bash on Windows, `$PWD` made Prisma write the database outside the project.

`fitArea()` frames the selected freguesia or the whole concelho; it runs only when the `freguesia` filter changes.

**Rules that must survive**: `LOCATION_DISCLAIMER` stays visible next to the map (locations must stay visibly approximate); `METHOD_INTRO` stays on the page, visible without opening anything; status is never conveyed by colour alone; the filter form keeps working without JavaScript; UI text in European Portuguese.

## Commands you will need

| Purpose   | Command             | Expected on success |
|-----------|---------------------|---------------------|
| Install   | `npm ci`            | exit 0              |
| Typecheck | `npm run typecheck` | exit 0              |
| Lint      | `npm run lint`      | exit 0              |
| Tests     | `npm test`          | all pass            |
| Browser   | `npm run test:e2e`  | all pass (after a build) |

Build with a throwaway database (bash), never `data/voz-torres-vedras.db`:

```bash
export DATABASE_URL="file:$(pwd -W)/data/build-check.db"
npx prisma migrate deploy && npm run data:bootstrap && npm run build
```

If the build stops with a message asking you to run an upgrade command, do not run it: retry once and mention it in your report.

## Scope

**In scope**:
- `src/components/IncidentSection.tsx` (order of intro only)
- `src/components/IncidentExplorer.tsx`
- `src/components/IncidentFilters.tsx`
- `src/components/MapLegend.tsx`
- `src/components/IncidentMap.tsx`
- `src/components/incidents.css`
- `e2e/seguranca.spec.ts`, `e2e/seed.ts`

**Out of scope**:
- `src/app/seguranca/page.tsx` and the annual statistics below.
- Filtering logic (`filterIncidents`, URL parameters): same parameters, same results.
- Marker icons by incident type.
- `src/lib/**`, `ingestion/**`.

## Git workflow

- Branch: `advisor/025-map-first`, from the branch or `main` that contains plan 024.
- Commit per step; plain sentence messages. Do NOT push or open a PR unless instructed.

## Steps

### Step 1: Compact filters

In `IncidentFilters.tsx`, keep one `<form>` and the same field `name`s. Layout:

- Always visible: «A minha área», «Tipo de ocorrência», and the period chips.
- Inside `<details>` with summary «Mais filtros»: «Estado de verificação», «Fonte», «Escolher outras datas» (its contents directly, no nested `<details>`). Open it initially when `filters.estado`, `filters.fonte` or `initiallyCustom` is set.
- The «Aplicar filtros» button (no JavaScript) and «Limpar filtros» stay outside the `<details>`.
- Reduce padding to `p-3`.

**Verify**: `npm run typecheck && npm run lint` → exit 0.

### Step 2: New order

- `IncidentExplorer.tsx`: filters, then the status text as a single unboxed line (keep `role="status"` and `aria-live`, keep «Saltar o mapa e ver a lista» and the `concelhoOnly` note), then the map grid, then `<MapLegend />`.
- Directly under the map (inside `#mapa-ocorrencias`, after the map): the `LOCATION_DISCLAIMER` paragraph with its icon.
- Move `<p>{METHOD_INTRO}</p>` out of the header in `IncidentSection.tsx` to just after the explorer (or the empty state), as ordinary `text-sm` text.
- `MapLegend.tsx`: show the four statuses and «Localização aproximada» inline; move the «Concelho inteiro» and «14 dias» explanations into the existing `<details>` (their `<dt>/<dd>` pairs are already there), and delete their two inline items.

**Verify**: `npm run typecheck && npm test` → exit 0.

### Step 3: Area clicks select instead of filtering

- In `IncidentMap.tsx`, the polygon click calls `onSelect` with `{ key: "area:" + slug, title: "Freguesia de " + name, location: "freguesia", ids }`, where `ids` are the incidents currently on the map with `freguesiaSlug === slug`. Clicking the already selected area calls `onClear`. Remove the `onFreguesia` prop.
- In the explorer's list column, when `place.key` starts with `"area:"`: show a button «Filtrar por esta freguesia» that calls `update({ area: slug })`; when `ids` is empty show «Sem ocorrências nesta freguesia com os filtros atuais.» Make sure the existing "no results" block is not shown instead.
- Highlight the selected area boundary with the style `styleBoundaries` already uses for the filtered freguesia (weight 3, `fillOpacity` 0.12), without greying the others.

**Verify**: `grep -n "onFreguesia" src/components/*.tsx` → no matches; `npm run typecheck` → exit 0.

### Step 4: Groups list their incidents, and there is a way back

- Cluster click: call `onSelect({ key: "grupo:" + members.map((m) => m.key).join("|"), title: names.join(", "), location: "vários lugares", ids })` and then `fitBounds` as today. Label ends «Mostrar na lista e aproximar». The selection survives the redraw because it is by ids; `data-selection` must be set on the new cluster marker so focus can return (if the group no longer exists after zoom, focus goes to the map container: give it `tabIndex={-1}`).
- A cluster `location` must still read as approximate: the list shows «Localização aproximada (vários lugares)».
- Fix the reveal logic: if `instance.getZoom() >= 14`, just `instance.panTo([incident.latitude, incident.longitude])`; only register `once("zoomend", …)` when `setView` will change the zoom.
- Add a Leaflet control under the zoom buttons (`position: "topright"`): a `button` with text «Ver tudo», `type="button"`, `aria-label="Ver o concelho inteiro"`, at least 44×44 px. On click: `onClear()` and fit the concelho bounds (or the filtered freguesia, via `fitArea()`). Use `L.DomEvent.disableClickPropagation`.

**Verify**: `npm run typecheck && npm run lint && npm test` → exit 0.

### Step 5: Browser tests

In `e2e/seed.ts`, add a second incident in the same area so a group exists: same fields as the first but `key`/`sourceUrl` `https://example.test/ocorrencia-2`, `contentHash: "e2e-hash-2"`, `category: "ACIDENTE"`, `placeName: "Cambelas"`, `latitude: 39.1005`, `longitude: -9.3005` (about 70 m from the first, so they group at the initial zoom).

Update `e2e/seguranca.spec.ts` for two incidents (marker counts, the type filter now leaves «0 ocorrências visíveis» for `FURTO` still). Tests from plan 024 that click "the" marker must click the group, then use the list. Add:

- «o grupo mostra a lista»: click `.incident-marker--cluster`; both «Assenta» and «Cambelas» rows are visible.
- «Ver tudo limpa a seleção»: after that, click «Ver o concelho inteiro»; heading «Lista de ocorrências» is back.
- «clicar numa freguesia não filtra»: click an empty part of a polygon (`page.locator("path.leaflet-interactive").first().click({ force: true })`); the URL has no `area=` parameter and «2 ocorrências visíveis» is still shown.
- «o mapa aparece cedo»: at 1366×768, the top of `.incident-map` (bounding box y with scroll 0) is below 700 px; at 390×664, below 1000 px.

**Verify**: build, then `npm run test:e2e` → all pass.

## Done criteria

- [ ] `npm run typecheck`, `npm run lint`, `npm test`, build, `npm run test:e2e` exit 0
- [ ] The new browser tests exist, including the two height limits
- [ ] `grep -n "LOCATION_DISCLAIMER" src/components/IncidentExplorer.tsx` still matches
- [ ] `grep -n "METHOD_INTRO" src/components/IncidentSection.tsx` still matches
- [ ] `git status` shows only in-scope files (plus `plans/README.md`)

## STOP conditions

- Plan 024 is not present as described.
- The height limits cannot be met without removing the disclaimer, the method text, or content from `src/app/seguranca/page.tsx`. Report the measured heights.
- The two seeded incidents do not group at the initial zoom.
- A verification fails twice after a reasonable fix attempt.

## Maintenance notes

- Reviewer: check on a real phone that dragging the map does not select areas by accident.
- Deferred: the mouse wheel still scrolls the page, not the map (a deliberate existing choice); one-finger drag on touch still pans the map.
- Deferred: showing incident type on markers.
