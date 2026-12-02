# Plan 015: Summary cards state each fact once, status first

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving on. If anything in "STOP conditions" occurs, stop and report. When done, update this plan's row in `plans/README.md`, unless a reviewer told you they maintain the index.
>
> **Drift check (run first)**: `git diff --stat 72ec49d..HEAD -- src/components/civic.tsx tests/components.test.ts`
> Plan 014 changes `MetricCard` in `civic.tsx`; that is expected. If `SummaryBlock` differs from the excerpt, stop.

## Status

- **Priority**: P1
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none (run before 016)
- **Category**: dx (readability)
- **Planned at**: commit `72ec49d`, 2026-12-02

## Why this matters

Each summary card shows a title, a "Resumo simples" subheading, a paragraph, then a four-row list ("Quem decidiu", "Estado", "Data", "Fonte oficial") that mostly repeats the paragraph. On a phone one card is about 560 px tall. A single meta line above the title carries the same facts once.

## Current state

`src/components/civic.tsx:138-177`:
```tsx
/** As seis partes de um resumo, com o contexto separado dos factos. */
export function SummaryBlock({ summary, heading = true }: { summary: Summary; heading?: boolean }) {
  return (
    <article className="notice">
      {heading ? (
        <>
          <p className="text-xs font-semibold text-muted">{SUMMARY_TYPE_LABEL[summary.entityType] ?? "Registo"}</p>
          <h3 className="mt-1 font-semibold leading-snug">
            {summary.href ? <Link href={summary.href} className="underline">{displayTitle(summary.title)}</Link> : displayTitle(summary.title)}
          </h3>
        </>
      ) : null}
      {summary.available ? (
        <>
          <p className="mt-3 text-sm font-semibold">Resumo simples</p>
          <p className="text-sm">{summary.simple}</p>
          {summary.meaning ? (
            <>
              <p className="mt-3 text-sm font-semibold">O que significa</p>
              <p className="text-sm">{summary.meaning}</p>
              <p className="mt-0.5 text-xs text-muted">Contexto geral escrito por esta plataforma, não retirado do documento.</p>
            </>
          ) : null}
        </>
      ) : (
        <p className="mt-3 text-sm">{SUMMARY_UNAVAILABLE}</p>
      )}
      <dl className="mt-3 grid gap-x-3 gap-y-0.5 text-sm sm:grid-cols-[auto_1fr]">
        <dt className="font-medium text-muted">Quem decidiu</dt>
        <dd>{summary.decidedBy}</dd>
        <dt className="font-medium text-muted">Estado</dt>
        <dd>{summary.status}</dd>
        <dt className="font-medium text-muted">Data</dt>
        <dd>{summary.date ? formatDate(summary.date) : "Não indicada na fonte"}</dd>
        <dt className="font-medium text-muted">Fonte oficial</dt>
        <dd><ExternalLink href={summary.sourceUrl}>Abrir documento<span className="sr-only">: {summary.title}</span></ExternalLink></dd>
      </dl>
    </article>
  );
}
```
It is used on `/resumos` (with heading) and inside decision rows, contract rows and the meeting page with `heading={false}`.

Project rules (from `README.md`): the official record and the platform's own context stay separate, so the "Contexto geral escrito por esta plataforma…" line must remain; every item links to its official source; the site is in European Portuguese.

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Install (fresh worktree) | `npm ci` | exit 0 |
| Typecheck | `npm run typecheck` | exit 0 |
| Tests | `npm test` | all pass |
| Lint | `npm run lint` | exit 0 |

## Scope

**In scope**: `src/components/civic.tsx` (`SummaryBlock` only), `tests/components.test.ts`.
**Out of scope**: `src/lib/summaries.ts` (plan 016), `src/app/dados/resumos.csv/route.ts`, the Prisma schema.

## Git workflow

Branch `advisor/015-summary-card`. Message style: one imperative English sentence. Do not push or merge.

## Steps

### Step 1: Rewrite `SummaryBlock`
```tsx
/** Um resumo: estado e origem numa linha, o texto, o contexto separado dos factos e a fonte. */
export function SummaryBlock({ summary, heading = true }: { summary: Summary; heading?: boolean }) {
  const meta = [
    heading ? SUMMARY_TYPE_LABEL[summary.entityType] ?? "Registo" : null,
    summary.status,
    summary.date ? formatDate(summary.date) : "Data não indicada na fonte",
    summary.decidedBy,
  ].filter(Boolean).join(" · ");
  return (
    <article className="notice">
      <p className="text-xs font-semibold text-muted">{meta}</p>
      {heading ? (
        <h3 className="mt-1 font-semibold leading-snug">
          {summary.href ? <Link href={summary.href} className="underline">{displayTitle(summary.title)}</Link> : displayTitle(summary.title)}
        </h3>
      ) : null}
      <p className="mt-2 text-sm">{summary.available ? summary.simple : SUMMARY_UNAVAILABLE}</p>
      {summary.available && summary.meaning ? (
        <>
          <p className="mt-3 text-sm font-semibold">O que significa</p>
          <p className="text-sm">{summary.meaning}</p>
          <p className="mt-0.5 text-xs text-muted">Contexto geral escrito por esta plataforma, não retirado do documento.</p>
        </>
      ) : null}
      <p className="mt-3 text-sm">
        <ExternalLink href={summary.sourceUrl}>Abrir documento oficial<span className="sr-only">: {summary.title}</span></ExternalLink>
      </p>
    </article>
  );
}
```
**Verify**: `npm run typecheck && npm run lint` → exit 0.

### Step 2: Test
In `tests/components.test.ts`, following the existing `renderToStaticMarkup(createElement(...))` pattern used for `StackedTable`, add `describe("SummaryBlock", …)`. Build a fixture cast `as unknown as Summary` with `entityType: "contrato"`, `title`, `status: "Celebrado"`, `date`, `decidedBy: "Município de Torres Vedras"`, `available: true`, `simple`, `meaning`, `href: null`, `sourceUrl: "https://example.test/x"`. Assert:
- `decidedBy` appears exactly once when `simple` does not contain it;
- the markup has no `Quem decidiu` and no `<dl`;
- it contains `Abrir documento oficial` and `Contexto geral escrito por esta plataforma`;
- with `available: false` it contains `SUMMARY_UNAVAILABLE` and not the `meaning` text.

**Verify**: `npm test` → all pass.

## Done criteria

- [ ] `npm run typecheck`, `npm run lint`, `npm test` exit 0
- [ ] `git grep -n "Quem decidiu" -- src/components` returns nothing
- [ ] `git status` shows only the in-scope files (plus `plans/README.md`)

## STOP conditions

- `SummaryBlock` does not match the excerpt.
- An existing test or `e2e/` spec depends on the removed labels.

## Maintenance notes

The CSV export keeps its "Quem decidiu" and "Estado" columns on purpose. Reviewer: check the unavailable state still shows status, date and source.
