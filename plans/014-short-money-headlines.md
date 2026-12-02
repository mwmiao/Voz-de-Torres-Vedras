# Plan 014: Headline amounts read at a glance, with the exact value kept underneath

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving on. If anything in "STOP conditions" occurs, stop and report. When done, update this plan's row in `plans/README.md`, unless a reviewer told you they maintain the index.
>
> **Drift check (run first)**: `git diff --stat 72ec49d..HEAD -- src/lib/format.ts src/components/civic.tsx src/components/BudgetFigure.tsx src/app/page.tsx src/app/contratos/page.tsx src/app/metricas/page.tsx src/app/orcamento/page.tsx tests/components.test.ts`
> Changes made by earlier plans in `plans/README.md` are expected. Compare the excerpts below with the live code; if the lines this plan edits no longer match, stop.

## Status

- **Priority**: P1
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none
- **Category**: dx (readability)
- **Planned at**: commit `72ec49d`, 2026-12-02

## Why this matters

Large headline figures print to the cent ("46 883 543,37 €"), so a reader has to count digits to learn it is about 47 million. Approximate budget values read "Cerca de 116 000 000,00 €", which claims a precision they do not have. Headline cards should show a short form first and keep the exact figure visible below. Tables, lists, bar charts and CSV exports are records and stay exact.

## Current state

The site is in European Portuguese (`pt-PT`). Code comments and test names are in Portuguese; match that.

`src/lib/format.ts:21-23`:
```ts
export function formatEur(value: number | string | { toString(): string }): string {
  return new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR", useGrouping: "always" }).format(Number(value.toString()));
}
```

`src/components/civic.tsx:117-136` — `MetricCard` takes `label, value, trend, note, source, updated, href`; renders:
```tsx
      <dd className="mt-1 numeral text-3xl font-semibold">{href ? <Link href={href} className="no-underline hover:underline">{value}</Link> : value}</dd>
      {trend ? <dd className="mt-1"><TrendText trend={trend} /></dd> : null}
```

`src/components/BudgetFigure.tsx` — props `label, value, note, sources, updatedAt`; line 10 renders `value`.

Headline call sites:
- `src/app/page.tsx:164` — `value={formatEur(latestMetric(contractValue, lastYear) ?? 0)}` ("Valor dos contratos de …").
- `src/app/contratos/page.tsx` — `MetricCard` labelled `Valor contratual somado …`, `value={formatEur(stats._sum.priceEur ?? 0)}`.
- `src/app/metricas/page.tsx:79-80` — `MetricCard`s "Valor total em …" (`formatEur(latestMetric(contractsValue, complete) ?? 0)`) and "Valor médio em …" (`formatEur(average(complete) ?? 0)`).
- `src/app/orcamento/page.tsx:36-37`:
```ts
  const amount = (entry: { approximate: boolean; amountEur: { toString(): string } }) =>
    `${entry.approximate ? "Cerca de " : ""}${formatEur(entry.amountEur)}`;
```
  `amount` is used both by the `BudgetFigure` list over `summary` (about line 66) and by the `StackedTable` "Valor" column further down. About line 102: `facts.map((fact) => <BudgetFigure ... value={formatEur(fact.amountEur)} .../>)`.

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Install (fresh worktree) | `npm ci` | exit 0 |
| Typecheck | `npm run typecheck` | exit 0 |
| Tests | `npm test` | all pass (225 at planning time, plus new) |
| Lint | `npm run lint` | exit 0 |

## Scope

**In scope**: `src/lib/format.ts`, `src/components/civic.tsx` (`MetricCard` only), `src/components/BudgetFigure.tsx`, `src/app/page.tsx`, `src/app/contratos/page.tsx`, `src/app/metricas/page.tsx`, `src/app/orcamento/page.tsx`, `tests/components.test.ts`.

**Out of scope**: `formatEur` behaviour; `src/lib/summaries.ts`; `src/lib/budget-copy.ts`; `ContractList`, `Bars`, any table or list of records; CSV routes under `src/app/dados/`; `data/`.

## Git workflow

Branch `advisor/014-short-money`. Commit message style: one imperative English sentence, e.g. "Add brand mark, edital masthead and tile-bordered footer". Do not push or merge.

## Steps

### Step 1: Add `formatEurShort`
In `src/lib/format.ts`, after `formatEur`:
```ts
/** Para números em destaque: sem cêntimos a partir de 10 000 € e em milhões a partir de um milhão. O valor exato mostra-se ao lado. */
export function formatEurShort(value: number | string | { toString(): string }): string {
  const amount = Number(value.toString());
  if (Math.abs(amount) >= 1_000_000) {
    const millions = new Intl.NumberFormat("pt-PT", { maximumFractionDigits: 1 }).format(amount / 1_000_000);
    return `${millions} ${millions === "1" || millions === "-1" ? "milhão" : "milhões"} €`;
  }
  if (Math.abs(amount) >= 10_000) {
    return new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR", useGrouping: "always", minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(amount);
  }
  return formatEur(amount);
}
```
**Verify**: `npm run typecheck` → exit 0.

### Step 2: Show the exact value on the cards
Add an optional `exact?: string` prop to `MetricCard` and `BudgetFigure`. Render it directly after the value `<dd>`, only when it differs from `value`:
```tsx
{exact && exact !== value ? <dd className="mt-0.5 text-xs text-muted">Valor exato: {exact}</dd> : null}
```
**Verify**: `npm run typecheck` → exit 0.

### Step 3: Use it at the headline sites
- `page.tsx`, `contratos/page.tsx`, `metricas/page.tsx` (both cards): `value={formatEurShort(X)}` and `exact={formatEur(X)}` with the same `X`.
- `orcamento/page.tsx`: keep `amount` unchanged for the table. For the `summary` BudgetFigures use `value={`${entry.approximate ? "Cerca de " : ""}${formatEurShort(entry.amountEur)}`}` and `exact={entry.approximate ? undefined : formatEur(entry.amountEur)}`. For `facts` BudgetFigures use `value={formatEurShort(fact.amountEur)}` and `exact={formatEur(fact.amountEur)}`; if a fact has `approximate` true, apply the same rule as for `summary`.

**Verify**: `npm run typecheck && npm run lint` → exit 0.

### Step 4: Tests
In `tests/components.test.ts` add `describe("formatEurShort", …)`. `Intl` uses non-breaking spaces, so normalise with `.replace(/\s/g, " ")`. Cases:
- `46_883_543.37` → `"46,9 milhões €"`
- `1_000_000` → `"1 milhão €"`
- `116_000_000` → `"116 milhões €"`
- `149_594.97` → `"149 595 €"`
- `5_460` → equals `formatEur(5460)`

**Verify**: `npm test` → all pass, 5 new assertions.

## Done criteria

- [ ] `npm run typecheck`, `npm run lint`, `npm test` exit 0
- [ ] `git grep -n "formatEurShort" -- src/app` shows hits in `page.tsx`, `contratos`, `metricas`, `orcamento`
- [ ] `git status` shows no files outside Scope (plus `plans/README.md`)

## STOP conditions

- The excerpts do not match the live code.
- A test expects a different string from the one listed after one reasonable fix (report the actual `Intl` output; do not weaken the test).

## Maintenance notes

New headline cards with money should use the same pair of props. Reviewer: confirm no table, list or export lost its cents.
