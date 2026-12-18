import type { NewsItem } from "@prisma/client";
import { ExternalLink, SectionHead } from "@/components/civic";
import { formatDateTime } from "@/lib/format";
import { NEWS_TOPIC_LABEL } from "@/lib/news";

/** Notícias recentes sobre segurança e cortes, com o título do próprio meio e a ligação. */
export function BreakingNews({ items }: { items: NewsItem[] | null }) {
  if (!items) return null;
  return (
    <section aria-labelledby="noticias-recentes" className="mx-auto max-w-shell px-4 pt-6">
      <div className="tile-frame p-5">
        <SectionHead id="noticias-recentes" title="Última hora em Torres Vedras">
          Títulos dos próprios meios sobre segurança e cortes, das últimas 48 horas. Não são confirmação oficial.
        </SectionHead>
        {items.length > 0 ? (
          <ul className="ruled mt-3">
            {items.map((item) => (
              <li key={item.url} className="px-4 py-3 text-sm">
                <p className="text-xs font-semibold text-muted">{NEWS_TOPIC_LABEL[item.topic]} · {formatDateTime(item.publishedAt)}</p>
                <p className="mt-1 font-semibold leading-snug"><ExternalLink href={item.url}>{item.title}</ExternalLink></p>
                <p className="mt-1 text-muted">{item.sourceName}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-muted">Sem notícias de segurança ou cortes nas últimas 48 horas nas fontes acompanhadas.</p>
        )}
      </div>
    </section>
  );
}
