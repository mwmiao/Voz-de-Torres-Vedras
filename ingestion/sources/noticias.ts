import { NEWS_HOURS } from "@/lib/news";
import { parseRssFeed } from "../parsers/noticias-rss";
import { newsTopic } from "../parsers/noticias-topicos";
import type { CollectStats, IngestRecord } from "../types";
import { assertContains } from "../validators";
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
    const { body } = await http.text(feedUrl);
    assertContains(body, /<rss[\s>]/, `feed de ${sourceName}`);
    const records: IngestRecord[] = [];
    const stats: CollectStats = { found: 0, considered: 0 };
    const since = now.getTime() - NEWS_HOURS * 3_600_000;
    for (const item of parseRssFeed(body)) {
      const { url, title, published } = item;
      if (!published) continue;
      if (!stats.newestAt || published > stats.newestAt) stats.newestAt = published;
      if (published.getTime() < since) continue;
      stats.found += 1;
      const topic = newsTopic({ ...item, concelhoImplied });
      if (!topic) continue;
      stats.considered += 1;
      records.push({ kind: "news", sourceUrl: url, title, sourceName, sourceId, topic, publishedAt: published });
    }
    return { records, stats };
  };
}
