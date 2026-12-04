import { parseRssFeed } from "../parsers/noticias-rss";
import { assertContains } from "../validators";
import type { CollectorInput } from "./types";

/** Pede um feed RSS e lê os seus artigos. Falha se a resposta não for um feed. */
export async function readFeed(http: CollectorInput["http"], url: string, sourceName: string) {
  const { body } = await http.text(url);
  assertContains(body, /<rss[\s>]/, `feed de ${sourceName}`);
  return parseRssFeed(body);
}

/** Data do artigo mais recente de uma lista, para assinalar origens caladas. */
export function newestPublished(items: { published: Date | null }[]): Date | undefined {
  return items.reduce<Date | undefined>((newest, { published }) => (published && (!newest || published > newest) ? published : newest), undefined);
}
