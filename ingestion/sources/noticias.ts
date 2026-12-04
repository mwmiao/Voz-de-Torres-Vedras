import { NEWS_HOURS } from "@/lib/news";
import { newsTopic } from "../parsers/noticias-topicos";
import type { CollectStats, IngestRecord } from "../types";
import { newestPublished, readFeed } from "./feeds";
import type { Collector } from "./types";

type HeadlineFeed = {
  feedUrl: string;
  sourceId: string;
  sourceName: string;
  /** Feed de uma etiqueta só de Torres Vedras. */
  concelhoImplied?: boolean;
};

/**
 * Títulos recentes de um feed RSS sobre segurança e cortes. Só pede o próprio feed, nunca os artigos.
 * O texto do feed serve só para escolher: ficam o título e a ligação.
 */
export function headlineCollector({ feedUrl, sourceId, sourceName, concelhoImplied }: HeadlineFeed): Collector {
  return async ({ http, now }) => {
    const items = await readFeed(http, feedUrl, sourceName);
    const records: IngestRecord[] = [];
    /** Artigos recentes que não entram: se já tinham sido guardados, o título mudou e têm de sair. */
    const dropped: string[] = [];
    const stats: CollectStats = { found: 0, considered: 0, newestAt: newestPublished(items) };
    const since = now.getTime() - NEWS_HOURS * 3_600_000;
    for (const item of items) {
      const { url, title, published } = item;
      if (!published || published.getTime() < since) continue;
      stats.found += 1;
      const topic = newsTopic({ ...item, concelhoImplied });
      if (!topic) {
        dropped.push(url);
        continue;
      }
      stats.considered += 1;
      records.push({ kind: "news", sourceUrl: url, title, sourceName, sourceId, topic, publishedAt: published });
    }
    if (dropped.length > 0) records.push({ kind: "news-dropped", sourceUrls: dropped });
    return { records, stats };
  };
}
