# Plan 024: Replace the map popups with a synced, compact list beside the map

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md` — unless a reviewer dispatched you and told you they
> maintain the index.
>
> **Drift check (run first)**: `git diff --stat ad3a8d6..HEAD -- src/components e2e tests/components.test.ts`
> If any in-scope file changed since this plan was written, compare the
> "Current state" excerpts against the live code before proceeding; on a
> mismatch, treat it as a STOP condition.

## Status

- **Priority**: P1
- **Effort**: M
- **Risk**: MED (rewrites the main interaction; keyboard and screen reader behaviour must survive)
- **Depends on**: none
- **Category**: dx / UX (bug)
- **Planned at**: commit `ad3a8d6`, 2026-12-02

## Why this matters

On `/seguranca`, the owner describes the map as "very non intuitive and clicking trying to find is a mess". Observed in the audit:

- A marker opens a Leaflet popup that is larger than the map on a phone (390×664). It overflows, and the «Concelho inteiro» button, drawn above it, covers «Ver fonte original» and «Ver na lista».
- On desktop (1366×768) the popup hides most of the map.
- The list beside the map shows cards about 290 px tall inside a box limited to 488 px, so fewer than two fit.
- Opening a marker does not highlight anything in the list.

After this plan there are no popups. Choosing a marker shows those incidents in the list column, open; each list row is one compact line that expands into the full card; the matching marker is highlighted.

## Current state

- `src/components/IncidentExplorer.tsx` — client component holding filters, list and map.
- `src/components/IncidentMap.tsx` — Leaflet map; draws markers, clusters, the «Concelho inteiro» button, and popups through a React portal.
- `src/components/IncidentPopup.tsx` — popup content. **To be deleted.**
- `src/components/IncidentCard.tsx` — full card; also used by the «mais de 14 dias» list in `IncidentSection.tsx`.
- `src/components/incidents.css` — marker, card and popup styles.
- `e2e/seguranca.spec.ts` — browser tests, several of which use the popup. `e2e/seed.ts` seeds one incident (`LOCALIDADE`, «Assenta», `REPORTADO`, category `ROUBO`).

`IncidentExplorer.tsx:95-107`:

```tsx
  const showInList = (id: string) => {
    setHighlighted(id);
    const card = document.getElementById(`ocorrencia-${id}`);
    card?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    card?.focus({ preventScroll: true });
  };

  const showOnMap = (id: string) => {
    setHighlighted(id);
    setFocusRequest((current) => ({ id, seq: (current?.seq ?? 0) + 1 }));
    // «start» respeita o espaço do cabeçalho fixo (scroll-padding-top).
    document.getElementById("mapa-ocorrencias")?.scrollIntoView({ block: "start", behavior: "smooth" });
  };
```

`IncidentExplorer.tsx:172-188` (the list column):

```tsx
        <section aria-labelledby="lista-ocorrencias" className="min-w-0">
          <h3 id="lista-ocorrencias" className="text-sm font-semibold">Lista de ocorrências</h3>
          {visible.length === 0 ? (
            ...
          ) : (
            <ol className="mt-2 space-y-3 lg:max-h-[488px] lg:overflow-y-auto lg:pr-1">
              {visible.map((incident) => (
                <li key={incident.id}>
                  <IncidentCard incident={incident} highlighted={highlighted === incident.id} onShowOnMap={mapFailed ? undefined : () => showOnMap(incident.id)} />
                </li>
              ))}
            </ol>
          )}
        </section>
```

`IncidentMap.tsx` props today:

```ts
type Props = {
  incidents: PublicIncident[];
  freguesia: string;
  /** Pedido da lista para mostrar uma ocorrência; `seq` permite repetir o mesmo pedido. */
  focusRequest: { id: string; seq: number } | null;
  onShowInList: (id: string) => void;
  onFreguesia: (slug: string) => void;
  onError: () => void;
};
```

Popup machinery in `IncidentMap.tsx`: `openPopup()` (lines 211-221), `openConcelho()` (228-238), the `popupclose`/`popupopen` handlers (175-186), the `createPortal` block in the returned JSX (356-370), and `openers` (a `Map<string, () => void>` from incident id to "show this one"). Marker accessibility comes from `label(marker, text)` which sets `role="button"`, `aria-label`, `title`; the labels end in «Abrir detalhes».

`IncidentCard` renders `<article id={`ocorrencia-${incident.id}`} tabIndex={-1} ...>`.

**Rules that must survive** (from the site's principles):
- Every location stays marked as approximate: the panel heading shows «Localização aproximada (…)», as the popup did.
- The verification status is always written in words, never colour alone (`StatusBadge` in `IncidentCard.tsx`).
- Incidents known only at municipality level get **no marker**; they are reached through the «Concelho inteiro» button.
- Without JavaScript, the server HTML still lets a reader open every card (use native `<details>`).
- UI text is European Portuguese, neutral wording.
- Content-Security-Policy: do not add inline event handlers or external resources.

## Commands you will need

| Purpose   | Command             | Expected on success |
|-----------|---------------------|---------------------|
| Install   | `npm ci`            | exit 0              |
| Typecheck | `npm run typecheck` | exit 0              |
| Lint      | `npm run lint`      | exit 0              |
| Tests     | `npm test`          | all pass            |
| Build     | see below           | exit 0              |
| Browser   | `npm run test:e2e`  | all pass (needs a build first) |

Build with a throwaway database (bash). Never point these commands at `data/voz-torres-vedras.db`:

```bash
export DATABASE_URL="file:$PWD/data/build-check.db"
npx prisma migrate deploy && npm run data:bootstrap && npm run build
```

If Chromium is missing: `npx playwright install chromium` (ask the operator first; it downloads a browser). If the build stops with a message asking you to run an upgrade command, do not run it: retry the build once and mention the message in your report.

## Scope

**In scope**:
- `src/components/IncidentExplorer.tsx`
- `src/components/IncidentMap.tsx`
- `src/components/IncidentPopup.tsx` (delete)
- `src/components/IncidentList.tsx` (create)
- `src/components/IncidentCard.tsx`
- `src/components/incidents.css`
- `e2e/seguranca.spec.ts`
- `tests/components.test.ts`

**Out of scope**:
- Filters, legend and page order (`IncidentFilters.tsx`, `MapLegend.tsx`, `IncidentSection.tsx`): plan 025.
- Clicking freguesia areas and cluster behaviour: plan 025. Keep both exactly as they are, apart from removing popup calls.
- Marker icons by type.
- `src/lib/**`, `ingestion/**`, `next.config.ts`.

## Git workflow

- Branch: `advisor/024-map-selection-panel` from `origin/main`.
- Commit per step; plain sentence messages, e.g. `Show each summary in the dossier list.`
- Do NOT push or open a PR unless instructed.

## Steps

### Step 1: A compact list component

Create `src/components/IncidentList.tsx` (client) exporting `IncidentList`:

```tsx
type Props = {
  incidents: PublicIncident[];
  open: ReadonlySet<string>;
  highlighted: string | null;
  onToggle: (id: string) => void;
  onShowOnMap?: (id: string) => void;
};
```

It renders an `<ol>`; each `<li>` is a `<details className="incident-row" open={open.has(id)}>` whose `<summary>` calls `event.preventDefault(); onToggle(id)` (so React owns the state once hydrated, and the native control works without JavaScript). The summary is two lines:

1. `StatusIcon` + type label (`INCIDENT_CATEGORY_LABEL`) + the status in words (`VERIFICATION_LABEL`).
2. `placeName` (for `precision === "CONCELHO"`: «Concelho, sem freguesia indicada») + « · » + the date from `formatShortDate(incident.incidentStart)`; when `incident.dateIsPublication`, prefix the date with «notícia de ».

Inside `<details>`, render the existing `<IncidentCard>` unchanged in content.

Styles go in `incidents.css`: summary `min-height: 56px`, visible focus (inherited `:focus-visible`), a left border using the status classes already defined, dashed for `status-nao-confirmado` and `status-em-apuramento`, and the highlighted row with `outline: 2px solid var(--color-record)`.

**Verify**: `npm run typecheck && npm run lint` → exit 0.

### Step 2: Selection state in the explorer

In `IncidentExplorer.tsx`:

```ts
export type Selection = { key: string; title: string; location: string; ids: string[] };
const [place, setPlace] = useState<Selection | null>(null);
const [expanded, setExpanded] = useState<string | null>(null);
```

- `shown` = `place ? visible.filter((item) => place.ids.includes(item.id)) : visible`.
- Open rows: all ids in `shown` when `place` is set (the visitor can still close one: keep a `Set` of closed ids reset whenever `place` changes); otherwise only `expanded`.
- `selectedIds` for the map = `place?.ids ?? (expanded ? [expanded] : [])`. Memoise it so it keeps identity between renders.
- `selectPlace(next)`: set `place`, then after render focus the list heading (`tabIndex={-1}`, `preventScroll: true`) and call `scrollIntoView({ block: "nearest" })` on it. Use a `useEffect` keyed on `place?.key`.
- `clearPlace()`: set `place` to null and return focus to the marker: `document.querySelector<HTMLElement>(`[data-selection="${CSS.escape(place.key)}"]`)?.focus({ preventScroll: true })`.
- `update()` (filter change) clears `place` and `expanded`.
- `showOnMap(id)`: clear `place`, set `expanded` and `highlighted` to `id`, bump `focusRequest`, and scroll to `#mapa-ocorrencias` as today.
- Delete `showInList`.

List column:

- Heading: «Lista de ocorrências» when nothing is selected. With a selection: heading `place.title`, below it «N ocorrência(s) · Localização aproximada (`place.location`)» and a button «Voltar à lista completa» (`btn-quiet btn-small`) calling `clearPlace`.
- Keep `id="lista-ocorrencias"` on the heading (the «Saltar o mapa» link targets it).
- Pressing Escape inside the list column or the map calls `clearPlace`.
- Keep the empty-state block as it is.
- Remove the fixed `lg:max-h-[488px]`; use `lg:max-h-[560px] lg:overflow-y-auto`.
- Map height on narrow screens: change `h-[58vh]` to `h-[45vh]` (in both `MapMessage` and the map container) so the list heading is visible under the map on a phone. Keep `md:h-[520px]`.

**Verify**: `npm run typecheck` → errors only about the map props changed in step 3.

### Step 3: Map without popups

In `IncidentMap.tsx`:

- Props: replace `onShowInList` with `selectedIds: string[]` and `onSelect: (selection: Selection) => void`; add `onClear: () => void`.
- Delete `POPUP_OPTIONS`, `openPopup`, the popup event handlers, the `open`/`current` state and refs, the `createPortal` block, and the `IncidentPopup` import.
- Marker click (single place): `onSelect({ key: group.key, title: first.placeName, location: PRECISION_LABEL[first.precision].toLowerCase(), ids: group.incidents.map((item) => item.id) })`.
- «Concelho inteiro» button: `onSelect({ key: "concelho", title: CONCELHO_NAME, location: "concelho: a fonte não indica a freguesia", ids })`, and fit the concelho bounds as `openConcelho` does today.
- Set `data-selection={key}` on each marker element and on the concelho button.
- Labels: end with «Mostrar na lista» instead of «Abrir detalhes».
- Add `paintSelection()`: for each marker, toggle class `is-selected` and set `aria-pressed` according to whether its incident ids intersect `selectedIds`; a cluster is selected if any member is. When every selected incident has `precision === "CONCELHO"`, apply the dashed whole-municipality boundary style that `openConcelho` uses today; otherwise call `styleBoundaries()`. Call it at the end of `drawMarkers()` and in a `useEffect` on `[selectedIds]`.
- `openers` becomes "reveal on map": single marker → `instance.panTo(group.latlng)`; concelho → fit the concelho bounds; cluster member → keep the current zoom-then-reveal logic.
- `instance.on("click", ...)` on empty map must **not** clear the selection (accidental taps while panning).
- CSS: `.incident-marker.is-selected { outline: 4px solid #f5b700; outline-offset: 2px; z-index: 1000 !important; }`.
- Remove the popup rules from `incidents.css` (`.incident-popup*`, `.leaflet-popup-*`). Keep `.incident-popup .status-badge` out as well.
- Update `#mapa-instrucoes` (in the explorer): «Enter para abrir os detalhes» becomes «Enter para mostrar as ocorrências na lista».

Delete `src/components/IncidentPopup.tsx`.

**Verify**: `npm run typecheck && npm run lint && npm test` → exit 0. `grep -rn "IncidentPopup\|incident-popup\|leaflet-popup" src/ e2e/` → matches only in `e2e/` until step 4.

### Step 4: Update the browser tests

Rewrite the popup tests in `e2e/seguranca.spec.ts`:

- «o marcador mostra a ocorrência na lista»: click `.leaflet-marker-icon`; expect a heading «Assenta», the text «Localização aproximada (localidade)», the link «Ver fonte original» with `href="https://example.test/ocorrencia"` visible, and the marker to have class `is-selected`.
- «Voltar à lista completa devolve o foco ao marcador»: click marker, click the button, expect `document.activeElement` to have class `leaflet-marker-icon`.
- «uma linha da lista abre o cartão e destaca o marcador»: click the `summary` of `.incident-row`; expect the `article` visible and the marker `is-selected`.
- Keep the hydration test and the type-filter test.
- CSP test: same flow using marker click then «Voltar à lista completa».
- Add a phone test with `test.use({ viewport: { width: 390, height: 664 } })` inside its own `describe`: after clicking the marker, «Ver fonte original» is visible and `await link.click({ trial: true })` succeeds (nothing covers it).

**Verify**: build as above, then `npm run test:e2e` → all pass (existing `leitura.spec.ts` included).

### Step 5: Unit test for the list markup

In `tests/components.test.ts`, following its `renderToStaticMarkup` + `createElement` style: render `IncidentList` with one fabricated `PublicIncident` and `open` empty; assert the markup contains `<details`, the type label, the status label in words and the place name.

**Verify**: `npm test` → all pass.

## Done criteria

- [ ] `npm run typecheck`, `npm run lint`, `npm test`, build and `npm run test:e2e` exit 0
- [ ] `src/components/IncidentPopup.tsx` does not exist
- [ ] `grep -rn "popup" src/components` returns nothing
- [ ] `git status` shows only in-scope files (plus `plans/README.md`)

## STOP conditions

- The excerpts do not match the live code.
- `IncidentList` cannot be rendered in the node test environment without adding a dependency.
- The CSP browser test reports a violation.
- Making focus or Escape work seems to require a new library.
- A verification fails twice after a reasonable fix attempt.

## Maintenance notes

- Plan 025 builds directly on `Selection` and `onSelect`: area and cluster clicks will use them.
- Reviewer: try keyboard only (Tab to a marker, Enter, read the list, «Voltar», focus returns) and a phone-sized window.
- `docs/` or README screenshots of the old popup, if any, are not updated here.
