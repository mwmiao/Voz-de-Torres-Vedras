# Plan 019: Crime categories show totals with their subcategories nested

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving on. If anything in "STOP conditions" occurs, stop and report. When done, update this plan's row in `plans/README.md`, unless a reviewer told you they maintain the index.
>
> **Drift check (run first)**: `git diff --stat 72ec49d..HEAD -- src/lib/safety.ts src/app/seguranca/page.tsx tests/civic.test.ts ingestion/parsers/ine.ts`
> Changes to `tests/civic.test.ts` from plan 016 are expected. Otherwise compare with the excerpts; on a mismatch, stop.

## Status

- **Priority**: P2
- **Effort**: M
- **Risk**: MED (a wrong hierarchy would misinform)
- **Depends on**: none
- **Category**: dx (readability)
- **Planned at**: commit `72ec49d`, 2026-12-02

## Why this matters

`/seguranca` shows all crime categories as equal cards: "Crimes contra as pessoas 636", "…integridade física 385", "Ofensa… 155" side by side. The later ones are contained in the earlier ones, so a reader who adds them counts crimes several times.

## Current state

Category codes and names, from `ingestion/parsers/ine.ts:26-43` (`CRIME_CATEGORIES`): `T` total; `1` pessoas; `12` integridade física; `127` ofensa simples; `12194` violência doméstica; `111` homicídio; `2` património; `28211_2840` roubo na via pública; `2831_2832` furto de veículo; `41682` condução com álcool; `646` condução sem habilitação; `4` vida em sociedade; `5` Estado; `3` identidade cultural; `10` animais; `6` legislação avulsa.

Hierarchy (child → parent): `12→1`, `111→1`, `127→12`, `12194→12`, `28211_2840→2`, `2831_2832→2`, `41682→4`, `646→6`. Check on 2025 data: the top-level codes `1, 2, 4, 5, 3, 10, 6` are 636 + 1130 + 273 + 47 + 5 + 8 + 145 = 2244, which equals the total `T`. At planning time, no parent in any of the 15 years of `data/snapshot/crime_records.jsonl` was smaller than the sum of its children. In some earlier years the top-level sum differs from `T` by 1 to 5, so do not write text claiming the top-level cards add up to the total.

`src/app/seguranca/page.tsx:70-75` builds `trends`: one `{ category, current, trend }` per non-`T` category with a record for the latest year, in `category.order`. Lines 118-129 render it:
```tsx
            <section aria-labelledby="categorias">
              <SectionHead id="categorias" title={`Categorias em ${latest}`}>Variação face a {previous}. {FREGUESIA_NOTICE}</SectionHead>
              <ul className="mt-3 grid gap-3 md:grid-cols-2">
                {trends.map(({ category, current, trend }) => (
                  <li key={category.code} className="rounded-lg border border-line bg-surface p-3">
                    <p className="font-medium">{category.name}</p>
                    <p className="text-sm">{current.confidential ? "Valor oculto pelo INE" : `${formatNumber(current.count ?? 0)} registos`}</p>
                    <TrendText trend={trend} />
                  </li>
                ))}
              </ul>
            </section>
```
`src/lib/safety.ts` holds the page's pure helpers (`rateOf`, `panorama`). A rule of this page (see `tests/civic.test.ts`, `describe("segurança")`): describe neutrally; never evaluate or explain causes.

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Install (fresh worktree) | `npm ci` | exit 0 |
| Typecheck / lint / tests | `npm run typecheck && npm run lint && npm test` | exit 0 |
| Browser tests | `npm run build && npm run test:e2e` | all pass |

## Scope

**In scope**: `src/lib/safety.ts`, `src/app/seguranca/page.tsx` (the "categorias" section only), `tests/civic.test.ts`.
**Out of scope**: `ingestion/`, Prisma schema, the detailed table, the CSV, `panorama`.

## Git workflow

Branch `advisor/019-crime-hierarchy`. Message style: one imperative English sentence. Do not push or merge.

## Steps

### Step 1: Pure helper in `src/lib/safety.ts`
```ts
/** Categorias que o INE apresenta dentro de outra: o valor da categoria acima já as inclui. */
export const CATEGORY_PARENT: Record<string, string> = {
  "12": "1", "111": "1", "127": "12", "12194": "12",
  "28211_2840": "2", "2831_2832": "2", "41682": "4", "646": "6",
};

export type CategoryNode<T> = { item: T; children: CategoryNode<T>[] };

/** Árvore pela ordem recebida. Sem o pai na lista, a categoria fica no topo. */
export function categoryTree<T extends { category: { code: string } }>(items: T[]): CategoryNode<T>[] {
  const nodes = new Map<string, CategoryNode<T>>(items.map((item) => [item.category.code, { item, children: [] }]));
  const roots: CategoryNode<T>[] = [];
  for (const node of nodes.values()) {
    const parent = nodes.get(CATEGORY_PARENT[node.item.category.code]);
    (parent ? parent.children : roots).push(node);
  }
  return roots;
}
```
**Verify**: `npm run typecheck` → exit 0.

### Step 2: Test
In `describe("segurança", …)`: pass items for codes `1, 12, 127, 12194, 111, 2, 28211_2840, 646` (as `{ category: { code } }`), and assert: roots are `1, 2, 646` (646's parent `6` is absent); children of `1` are `12, 111`; children of `12` are `127, 12194`. Also assert every key and value of `CATEGORY_PARENT` is a code in `CRIME_CATEGORIES` imported from `../ingestion/parsers/ine`.

**Verify**: `npm test -- civic` → all pass.

### Step 3: Render nested
One card per root, in the existing grid (add `items-start`). Inside a card: name, value, trend as today, then its children as an indented list (`<ul className="mt-2 space-y-2 border-l-2 border-line pl-3 text-sm">`), recursively. Write a small local component `CategoryEntry` in the page file for the recursion. Change the section description to:
`Variação face a {previous}. O valor de cada categoria já inclui as que aparecem por baixo dela: não os some. {FREGUESIA_NOTICE}`

**Verify**: `npm run typecheck && npm run lint && npm test && npm run build && npm run test:e2e` → exit 0.

## Done criteria

- [ ] All commands exit 0; new tests pass
- [ ] `git grep -n "categoryTree" -- src/app/seguranca/page.tsx` returns hits
- [ ] Only in-scope files changed (plus `plans/README.md`)

## STOP conditions

- `CRIME_CATEGORIES` has codes not listed above.
- In any year of `data/snapshot/crime_records.jsonl`, the non-confidential children of a parent add up to more than the parent. Check this with a throwaway script outside the repo before Step 3; report any violating year and category.

## Maintenance notes

A new INE category needs a decision about its parent in `CATEGORY_PARENT`. Reviewer: compare the nesting with the INE indicator's classification (https://www.ine.pt/xurl/indx/0012261/PT); the 2025 sum above is evidence for the top level, not proof for each child.
