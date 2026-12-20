import type { ContentKind, Outcome } from "@prisma/client";
import type { ReactNode } from "react";
import { formatDate, OUTCOME_LABEL } from "@/lib/format";

const KIND = {
  REGISTO_OFICIAL: { label: "Registo oficial", className: "bg-record-soft text-record", path: "M4 2h5l3 3v9H4zM9 2v3h3M6 8h4M6 11h4" },
  CONTEXTO_EDITORIAL: { label: "Contexto editorial", className: "bg-editorial-soft text-editorial", path: "M11 2.5l2.5 2.5L6 12.5 3 13l.5-3zM9.5 4l2.5 2.5" },
} as const;

/** Separa o que é registo oficial do que é contexto escrito por esta plataforma. */
export function KindLabel({ kind }: { kind: ContentKind }) {
  const { label, className, path } = KIND[kind];
  return (
    <span className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs font-semibold ${className}`}>
      <svg aria-hidden="true" viewBox="0 0 16 16" className="size-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d={path} /></svg>
      {label}
    </span>
  );
}

/** `label` diz a que se refere a data, quando a página junta dados de origens diferentes. */
export function LastUpdated({ date, className = "", label = "Última atualização" }: { date: Date | null | undefined; className?: string; label?: string }) {
  if (!date) return null;
  return <p className={`text-xs text-muted ${className}`}>{label}: {formatDate(date)}</p>;
}

export function CsvLink({ href, label = "Descarregar CSV" }: { href: string; label?: string }) {
  return <a href={href} className="btn-quiet no-underline" download>{label}</a>;
}

export function OutcomeBadge({ outcome }: { outcome: Outcome }) {
  const pending = outcome === "POR_PUBLICAR";
  return (
    <span className={`inline-block rounded border px-2 py-0.5 text-xs font-semibold ${pending ? "border-dashed border-muted text-muted" : "border-record/40 text-record"}`}>
      {OUTCOME_LABEL[outcome]}
    </span>
  );
}

export type PageSection = { href: string; label: string };

/**
 * Âncoras de uma página, escritas uma só vez: `nav` vai para `PageHead` e `id` dá o nome de cada secção
 * aos títulos (`id.resumo`). Uma âncora sem título, ou o inverso, deixa de compilar.
 */
export function pageSections<K extends string>(labels: Record<K, string>): { nav: PageSection[]; id: { [P in K]: P } } {
  const ids = Object.keys(labels) as K[];
  return {
    nav: ids.map((key) => ({ href: `#${key}`, label: labels[key] })),
    id: Object.fromEntries(ids.map((key) => [key, key])) as { [P in K]: P },
  };
}

/** `sections` cria a linha «Nesta página», para saltar para cada parte de uma página longa. */
export function PageHead({ kicker, title, children, sections }: { kicker?: ReactNode; title: string; children?: ReactNode; sections?: PageSection[] }) {
  return (
    <div className="edital-rule-b bg-surface">
      <div className="mx-auto max-w-shell px-4 py-5 sm:py-8 md:py-10">
        {kicker ? <div className="mb-2">{kicker}</div> : null}
        <h1 className="font-serif text-3xl font-semibold md:text-4xl">{title}</h1>
        {children ? <div className="mt-3 max-w-3xl text-muted">{children}</div> : null}
        {sections && sections.length > 1 ? (
          <nav aria-label="Nesta página" className="page-nav mt-4">
            <ul className="flex flex-wrap items-center gap-2">
              <li className="text-sm font-semibold text-muted">Nesta página:</li>
              {sections.map((section) => <li key={section.href}><a href={section.href}>{section.label}</a></li>)}
            </ul>
          </nav>
        ) : null}
      </div>
    </div>
  );
}
