# Plan 021: Page introductions state the content first and keep caveats short

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving on. If anything in "STOP conditions" occurs, stop and report. When done, update this plan's row in `plans/README.md`, unless a reviewer told you they maintain the index.
>
> **Drift check (run first)**: `git diff --stat 72ec49d..HEAD -- src/app/resumos/page.tsx src/app/reunioes/page.tsx src/app/metricas/page.tsx`
> Plan 018 reorders sections in `reunioes/page.tsx` and plan 014 changes money cards in `metricas/page.tsx`; both are expected. If the quoted sentences differ, stop.

## Status

- **Priority**: P3
- **Effort**: S
- **Risk**: LOW
- **Depends on**: plans/018-content-before-navigation.md (same file)
- **Category**: docs (readability)
- **Planned at**: commit `72ec49d`, 2026-12-02

## Why this matters

Resumos, Reuniões and Métricas open with how the data was produced before saying what the reader gets. The caveats matter and stay, but shorter and after the point.

## Current state

- `src/app/resumos/page.tsx`, in `PageHead`:
  `<p>Pesquise em decisões, reuniões, contratos, concursos e documentos. Cada resultado tem uma explicação curta, gerada por regras a partir de dados oficiais, que não substitui o documento. Em caso de dúvida, prevalece a fonte.</p>`
- `src/app/reunioes/page.tsx`, children of the "Decisões" `SectionHead`:
  `As deliberações do Executivo Municipal ainda não estão transcritas ponto a ponto, porque o site da Câmara exclui os seus PDF do acesso automático. As atas estão ligadas em cada reunião.`
- `src/app/metricas/page.tsx`, in `PageHead`:
  `<p>Indicadores simples sobre a atividade municipal. Descrevem valores e variações, sem os avaliar. O ano em curso está incompleto, por isso as comparações usam o último ano fechado.</p>`
  The variables `complete` and `previous` (last two closed years, strings) are defined above the `return`.
- Same file, children of the "Reuniões e decisões" `SectionHead`:
  `Inclui apenas o que foi transcrito de documentos oficiais. As decisões do Executivo Municipal estão incompletas, porque constam de PDF de acesso restrito a robôs.`

Project rules: neutral wording; summaries are rule-based and never replace the official document; text is European Portuguese.

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Install (fresh worktree) | `npm ci` | exit 0 |
| Typecheck / lint / tests / build | `npm run typecheck && npm run lint && npm test && npm run build` | exit 0 |

## Scope

**In scope**: the three page files. **Out of scope**: `/privacidade`, `/metodo`, `CRIME_DISCLAIMER`, the contracts "não implica qualquer juízo" sentence.

## Git workflow

Branch `advisor/021-short-intros`. Message style: one imperative English sentence. Do not push or merge.

## Steps

### Step 1: Replace the four texts exactly
- Resumos:
```tsx
<p>Decisões, reuniões, contratos, concursos e documentos em poucas frases, com a fonte oficial.</p>
<p className="mt-1 text-sm">Os resumos são gerados por regras e não substituem o documento. Em caso de dúvida, prevalece a fonte.</p>
```
- Reuniões, "Decisões" note: `Faltam aqui, ponto a ponto, as decisões do Executivo Municipal: consulte a ata de cada reunião. O site da Câmara exclui esses PDF do acesso automático.`
- Métricas intro: `<p>Contratos, reuniões, orçamento e documentos em números, sem avaliações. As variações comparam o último ano fechado, {complete}, com {previous}.</p>`
- Métricas "Reuniões e decisões" note: `Faltam decisões do Executivo Municipal, que constam de PDF de acesso restrito a robôs. Só conta o que foi transcrito de documentos oficiais.`

**Verify**: `npm run typecheck && npm run lint && npm test && npm run build` → exit 0.

## Done criteria

- [ ] Commands above exit 0
- [ ] `git grep -n "prevalece a fonte" -- src/app/resumos/page.tsx` returns one line
- [ ] Only in-scope files changed (plus `plans/README.md`)

## STOP conditions

- Any quoted current sentence is not found verbatim.

## Maintenance notes

If the Câmara's decisions are ever transcribed, remove both "Faltam…" notes.
