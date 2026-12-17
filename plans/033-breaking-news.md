# Plan 033: The home page shows recent Torres Vedras news about safety and disruptions

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before the next step. If a STOP condition occurs, stop and report. When done, update this plan's row in `plans/README.md` (if that file or row is missing on your branch, report the status instead).
>
> **Drift check (run first)**: `git diff --stat 142ee9b..HEAD -- ingestion src/lib prisma src/app/page.tsx src/app/privacidade/page.tsx`. Changes from plans 027-031 are expected. Changes to `src/app/page.tsx`, `prisma/schema.prisma` or `ingestion/snapshot.ts` mean: compare with the excerpts, and STOP on a mismatch.

## Status

- **Priority**: P2
- **Effort**: L
- **Risk**: MED (third-party headlines appear without human review)
- **Depends on**: 027, 029, 030, 031
- **Category**: direction
- **Planned at**: commit `142ee9b` (remote `main`), 2026-12-04

## Why this matters

The operator wants breaking news, limited to what is relevant and happening in Torres Vedras. Today the site shows incidents as generated neutral lines, and official alerts, but no news.

**Operator decisions (4 December 2026)**:

1. Each item shows the **original headline**, source name, time and a link. No article text, summary or image is stored or shown.
2. Only two topics: **safety and emergencies** (fires, accidents, crime, civil protection, severe weather) and **disruptions** (road closures, transport, water and power cuts, works that close roads). No celebrity, national, sport, culture, event or council news.

This is a deliberate exception to the rule that press headlines are never stored. It applies only to the new table; incidents keep their rules.

Expected volume, from a trial of similar rules on two weeks of real feeds: about 4 to 6 items. The section will often be empty and must say so.

## Current state

- Sources: RTV Oeste `https://www.rtvon.pt/feed/` (regional, so Torres Vedras must be checked) and ON FM `https://onfm.pt/tag/torres-vedras/feed/` (local). Both allowed by `robots.txt`.
- `ingestion/parsers/noticias-rss.ts`: `parseRssFeed(xml)` returns items `{ url, title, author, published, categories, text }`.
- `ingestion/parsers/ocorrencias.ts` exports `classifyIncident(title, text)` (`{ category, ... } | null`), `detectPlace(text)` (`{ place, concelho, otherConcelhos, ... }`), `detectFlags(text)` (array that may include `"menores"`), `mentionsConcelho(text)` and, after plan 029, `NOT_AN_INCIDENT`. If one of these is not exported, adding `export` is allowed.
- `src/lib/source-tiers.ts:96` exports `detectPersonalData(text)`, returning a list of problems. `src/lib/search.ts` exports `searchKey` (lowercase, no accents).
- `ingestion/types.ts`: union `IngestRecord`, `Collected`, `CollectStats` (`found`, `considered`, `newestAt` after plan 031).
- `ingestion/validators/index.ts`: `validateRecord` has one `case` per record kind, using `need(...)`; it also exports `assertContains`.
- `ingestion/updaters/apply.ts` (around line 232): `applyRecord` switches on `record.kind` and returns `"NEW" | "UPDATED" | "UNCHANGED"`.
- `ingestion/groups.ts`: `AFTER_GROUP: Partial<Record<SourceGroup, (db, run: { startedAt }) => Promise<string>>>` runs after a group.
- `ingestion/sources/index.ts`: `COLLECTORS` maps source id to collector. `ingestion/sources/types.ts`: `CollectorInput = { http, db, revision, now }`.
- `src/lib/source-catalog.ts`: line 10 `export type SourceGroup = "alertas" | "ocorrencias";`, line 15 `FREQUENT_GROUPS = ["alertas", "ocorrencias"]` (run by the hourly `run.ts --alertas` cycle). Entries have `id, name, baseUrl, method, frequencyHours, group, mode, tier, coverage, version, description, validation, access`, plus `staleAfterDays` after plan 031. `tests/ingestion.test.ts` requires each automatic source to have a collector, an https `baseUrl`, `validation` and `access`.
- `ingestion/snapshot.ts`: `exportSnapshot` writes **every** table returned by `tables(db)` (lines 7-12, 23-33) to `data/snapshot/`, which is committed to a public repository.
- `ingestion/updaters/incidents.ts:305`: `readReviewDecisions(file = path.join(process.cwd(), "prisma", "data", "revisoes-ocorrencias.json"))` is the exemplar for a hand-edited JSON file. The `Dockerfile` copies `prisma/` into the image.
- `src/app/page.tsx`: server component, `export const dynamic = "force-dynamic"`; data loads in a `Promise.all`; the section `aria-labelledby="alertas-ativos"` follows the hero, then `<div className="mx-auto max-w-6xl px-4 pt-8"><TileRule /></div>`.
- `@/components/civic`: `SectionHead({ id, title, children, action })`, `ExternalLink({ href, children, className })`. `@/lib/format`: `formatDateTime`. Queries live in `src/lib/queries/` and use `db` from `@/lib/db`.
- `src/app/privacidade/page.tsx`: array `SECTIONS` of `{ title, body }`.

Conventions: comments, UI text and test names in European Portuguese. The site is independent, neutral and uses no AI summaries.

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Install | `npm ci` | exit 0 |
| Typecheck | `npm run typecheck` | exit 0 |
| Lint | `npm run lint` | exit 0 |
| Tests | `npm test` | all pass |
| Throwaway DB (bash) | `export DATABASE_URL="file:$(pwd -W 2>/dev/null \|\| pwd)/data/build-check.db"` | — |

Never point `DATABASE_URL` at `data/voz-torres-vedras.db`.

## Scope

**In scope**: `prisma/schema.prisma`; new `prisma/migrations/20261204120000_noticias/migration.sql`, `prisma/data/noticias-ocultas.json`, `ingestion/parsers/noticias-topicos.ts`, `ingestion/sources/noticias.ts`, `ingestion/updaters/news.ts`, `src/lib/news.ts`, `src/lib/queries/news.ts`, `src/components/BreakingNews.tsx`, `tests/noticias.test.ts`; edits to `ingestion/sources/index.ts`, `ingestion/types.ts`, `ingestion/validators/index.ts`, `ingestion/updaters/apply.ts`, `ingestion/groups.ts`, `ingestion/snapshot.ts`, `ingestion/parsers/ocorrencias.ts` (only to add `export`), `src/lib/source-catalog.ts`, `src/app/page.tsx`, `src/app/privacidade/page.tsx`, `src/app/metodo/page.tsx`, `docs/desenvolvimento.md`, `README.md`.

**Out of scope**: incident rules and tables, alerts, new source sites, fetching article pages, images, notifications, client-side refresh, `data/snapshot`.

## Git workflow

- Branch `advisor/033-breaking-news` from an up-to-date `origin/main` containing plans 027-031.
- Plain-sentence English commit messages. Do not push or open a PR unless instructed.

## Steps

### Step 1: Table

In `schema.prisma`:

```prisma
enum NewsTopic {
  SEGURANCA
  PERTURBACOES
}

// Título e ligação de notícias recentes. Nunca o texto. Apagados ao fim de 48 horas e fora da cópia publicada.
model NewsItem {
  url           String    @id
  title         String
  sourceName    String
  sourceId      String    @map("source_id")
  topic         NewsTopic
  publishedAt   DateTime  @map("published_at")
  retrievalDate DateTime  @map("retrieval_date")

  @@index([publishedAt])
  @@map("news_items")
}
```

Write the migration by hand:

```sql
CREATE TABLE "news_items" (
    "url" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "sourceName" TEXT NOT NULL,
    "source_id" TEXT NOT NULL,
    "topic" TEXT NOT NULL,
    "published_at" DATETIME NOT NULL,
    "retrieval_date" DATETIME NOT NULL
);
CREATE INDEX "news_items_published_at_idx" ON "news_items"("published_at");
```

**Verify** (bash, throwaway DB): `npx prisma generate && npx prisma migrate deploy && npx prisma migrate diff --from-url "$DATABASE_URL" --to-schema-datamodel prisma/schema.prisma --exit-code` → exit 0.

### Step 2: Relevance rules

Create `ingestion/parsers/noticias-topicos.ts` exporting `newsTopic(input: { title: string; text: string; categories: string[]; concelhoImplied?: boolean }): "SEGURANCA" | "PERTURBACOES" | null`, with:

```ts
const DISRUPTION = /\b(cortes?|cortad[ao]s?)\b.*\b(transito|estrada|rua|via|agua|energia|eletricidade|luz)\b|\b(transito|estrada|rua|via|agua)\b.*\b(cortad[ao]|encerrad[ao]|condicionad[ao]|interrompid[ao])|condicionament|interrupcao|interrompid[ao]|encerramento ao transito|\bgreve\b|linha do oeste|falta de (agua|luz|energia)|circulacao .{0,30}(suspensa|interrompida|restabelecida|retomada)/;
const WEATHER = /mau tempo|\bvento\b|aviso (amarelo|laranja|vermelho)|queda de (arvore|muro|estrutura)/;
```

Rules in this order, with `head = searchKey(title)` and ``full = `${title}. ${text}` ``:

1. `NOT_AN_INCIDENT.test(head)` → `null`.
2. `tags = searchKey(categories.join(" | "))`; if it matches `/celebridades|\bfama\b|desporto/` and not `/\blocal\b/` → `null`.
3. `t = detectPlace(title)`; if `!t.place && t.otherConcelhos.length > 0` → `null`.
4. Unless `concelhoImplied`: require `(mentionsConcelho(title) || t.place) && mentionsConcelho(full)`.
5. `category = classifyIncident(title, "")?.category` (title only). Topic: `PERTURBACOES` if `DISRUPTION.test(head)` or `category === "TRANSITO"`; else `SEGURANCA` if `category` exists or `WEATHER.test(head)`; else `null`.
6. Sensitive → `null`: `/violencia domestica/.test(searchKey(full))`; `/violac|abuso sexual|suicid/.test(head)`; `detectPersonalData(title).length > 0`; or `category` is `ROUBO`, `FURTO`, `AGRESSAO` or `SEGURANCA_PUBLICA` and `detectFlags(title).includes("menores")`.

Create `tests/noticias.test.ts` (`text` is «Em Torres Vedras.» in every row):

| title | categories | implied | expected |
|---|---|---|---|
| Incêndio deflagra em lavandaria em Torres Vedras | Sociedade | no | SEGURANCA |
| Corte de Trânsito na Rua Leonel Trindade em Torres Vedras | Local | yes | PERTURBACOES |
| Fornecimento de energia elétrica interrompido na freguesia de São Pedro da Cadeira | Local | yes | PERTURBACOES |
| Linha do Oeste com circulação restabelecida em Torres Vedras | Local | yes | PERTURBACOES |
| Vento arranca claraboia de edifício em Torres Vedras | Sociedade | no | SEGURANCA |
| Concorrente recorda mentira sobre agressão | Celebridades, Nacional | yes | null |
| Família de Torres Vedras que perdeu casa em incêndio pede ajuda | Sociedade | no | null |
| Primeiro crematório do Oeste inaugurado em Torres Vedras | Local | yes | null |
| Torreense volta ao Jamor para medir forças | Desporto | no | null |
| Colisão faz um ferido na Lourinhã | Sociedade | no | null |
| Detido por violência doméstica em Torres Vedras | Sociedade | no | null |
| Agressão a aluno em escola de Torres Vedras | Sociedade | no | null |

**Verify**: `npm run typecheck && npm test` → exit 0. A failing «expected» row may be fixed in `DISRUPTION`, `WEATHER` or the order of checks, never by weakening rule 6.

### Step 3: Collection

- `ingestion/types.ts`: `export type NewsRecord = { kind: "news"; sourceUrl: string; title: string; sourceName: string; sourceId: string; topic: "SEGURANCA" | "PERTURBACOES"; publishedAt: Date };` added to `IngestRecord`.
- `src/lib/news.ts`: `export const NEWS_HOURS = 48;` and `NEWS_TOPIC_LABEL` = `{ SEGURANCA: "Segurança e emergências", PERTURBACOES: "Cortes e perturbações" }`.
- `ingestion/sources/noticias.ts`: `headlineCollector({ feedUrl, sourceId, sourceName, concelhoImplied }): Collector`. Fetch **only** `feedUrl` with `input.http.text`, check `assertContains(body, /<rss[\s>]/, ...)` as `newsFeedCollector` in `ingestion/sources/incidentes.ts` does, parse, keep items published within `NEWS_HOURS` whose `newsTopic` is not null. Return records plus `stats: { found, considered, newestAt }` (`found`: items in the window; `considered`: kept; `newestAt`: newest of all parsed items).
- Register `noticias-rtv` and `noticias-onfm` (`concelhoImplied: true`) in `COLLECTORS`, with catalog entries: `method: "API"`, `frequencyHours: 1`, `group: "noticias"`, `mode: "automatic"`, `tier: "IMPRENSA"`, `staleAfterDays` 3 and 4. Descriptions say that only headline and link of safety and disruption news are kept, for 48 hours.
- Add `"noticias"` to `SourceGroup` and `FREQUENT_GROUPS`. Fix any exhaustive map over `SourceGroup` that the typecheck reports.
- `validateRecord`, `case "news"`: http `sourceUrl`, `title` of at least 5 characters, `sourceName`.
- `ingestion/updaters/news.ts`: apply by `url`: create → `"NEW"`; title or topic differ → update, `"UPDATED"`; else refresh `retrievalDate`, `"UNCHANGED"`. Add the `case` to `applyRecord`.
- `AFTER_GROUP.noticias`: delete items with `publishedAt` older than `NEWS_HOURS`; return «Notícias antigas apagadas: N.»
- `ingestion/snapshot.ts`: `exportSnapshot` skips the table `news_items` (comment: headlines are temporary and stay out of the public copy). Do not change `normalizeDates` or `loadSnapshot`.

**Verify**: `npm run typecheck && npm run lint && npm test` → exit 0.

### Step 4: Display

- `prisma/data/noticias-ocultas.json`: `[]`. A person adds an article URL to hide it at once.
- `src/lib/news.ts`: pure `dedupeHeadlines(items)`: input newest first; drop an item whose title overlaps an already kept one with word Jaccard similarity of at least 0.6, using `searchKey` words of 4+ letters, after removing a leading `[...]` tag.
- `src/lib/queries/news.ts`: `listRecentNews(now)`: items from the last `NEWS_HOURS`, newest first, without hidden URLs (missing file means none), then `dedupeHeadlines`, at most 5.
- `src/components/BreakingNews.tsx` (server component, receives `items`): section with `aria-labelledby="noticias-recentes"`, `SectionHead` «Última hora em Torres Vedras», text «Títulos dos próprios meios sobre segurança e cortes, das últimas 48 horas. Não são confirmação oficial.» Each item: topic label, `formatDateTime(publishedAt)`, the headline as `ExternalLink`, source name. Empty: «Sem notícias de segurança ou cortes nas últimas 48 horas nas fontes acompanhadas.»
- `src/app/page.tsx`: add `listRecentNews(now)` to the `Promise.all` and render the section **after** the alerts section (the phone test in `e2e/leitura.spec.ts` needs alerts on the first screen). Use the same container classes as the alerts section.

**Verify**: `npm run typecheck && npm run lint && npm test` → exit 0.

### Step 5: Say what is published

- `privacidade/page.tsx`, new section «Notícias recentes»: «Mostramos o título original, o nome do meio, a hora e a ligação de notícias sobre segurança e cortes em Torres Vedras. Não guardamos o texto nem imagens. Os títulos são apagados ao fim de 48 horas e não entram na cópia pública dos dados.»
- `metodo/page.tsx`: one short section saying how items are chosen (the two topics, keyword rules, no human review, sensitive subjects left out).
- `docs/desenvolvimento.md`: two rows in the sources table and how to hide an item. `README.md`: one feature bullet.
- Tests: `dedupeHeadlines` keeps only one of «Corte de Trânsito na Rua Leonel Trindade em Torres Vedras» and «[ATUALIZAÇÃO] Corte de Trânsito na Rua Leonel Trindade em Torres Vedras», and keeps both «Incêndio em lavandaria em Torres Vedras» and «Incêndio em habitação deixa casal desalojado». `exportSnapshot` on a test database, following how existing tests create one, writes no `news_items.jsonl`.

**Verify**: `npm run typecheck && npm run lint && npm test` → exit 0.

### Step 6: End to end (bash, throwaway DB)

`npx prisma migrate deploy && npm run data:bootstrap && npm run update:data -- --source noticias-rtv --source noticias-onfm --force && npm run build && npm run test:e2e`. Without network, skip the `update:data` part and report it. Do not run `data:export` into the repository. Delete `data/build-check.db`.

**Verify**: build and browser tests pass; list the collected headlines in your report.

## Test plan

The twelve rows of step 2, and the tests of step 5, all in `tests/noticias.test.ts`.

## Done criteria

- [ ] `npm run typecheck`, `npm run lint`, `npm test` exit 0; build and `npm run test:e2e` pass
- [ ] All twelve rows are tests and pass
- [ ] `git grep -n news_items -- ingestion/snapshot.ts` matches
- [ ] `NewsItem` has no field for article text or image
- [ ] Nothing under `data/snapshot` changed; `git status` shows only in-scope files (and `plans/README.md`)

## STOP conditions

- A «null» row can only pass by removing a source or changing incident rules.
- The existing phone test about alerts on the first screen fails.
- The feature seems to need article text, images or article-page requests.

## Maintenance notes

- **Residual risk**: a headline can contain a person's name that `detectPersonalData` does not recognise. Remove it with `noticias-ocultas.json`.
- Reviewer: read every headline collected in the first week and tune the two expressions.
- Deployment: the NAS needs the new image; the table starts empty and fills at the first hourly cycle. The scheduled GitHub data job does not publish headlines, by design, so only a running container shows them. If the public site is built only from `data/snapshot`, STOP and tell the operator before building the feature.
- Deferred: a news page, a feed, council and culture topics (not selected).
