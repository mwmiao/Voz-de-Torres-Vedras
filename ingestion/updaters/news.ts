import type { PrismaClient, UpdateStatus } from "@prisma/client";
import { NEWS_HOURS } from "@/lib/news";
import type { NewsDropped, NewsRecord } from "../types";
import type { ApplyContext } from "./context";

/**
 * Grava uma notícia pelo seu URL. Não cria atualizações nem histórico de alterações: essas tabelas
 * entram na cópia pública, e os títulos são temporários.
 */
export async function applyNews({ db, now }: ApplyContext, record: NewsRecord): Promise<UpdateStatus> {
  const { sourceUrl: url, title, topic, sourceName, sourceId, publishedAt } = record;
  const existing = await db.newsItem.findUnique({ where: { url } });
  if (!existing) {
    await db.newsItem.create({ data: { url, title, topic, sourceName, sourceId, publishedAt, retrievalDate: now } });
    return "NEW";
  }
  const changed = existing.title !== title || existing.topic !== topic;
  await db.newsItem.update({ where: { url }, data: { title, topic, retrievalDate: now } });
  return changed ? "UPDATED" : "UNCHANGED";
}

/** Retira as notícias guardadas cujo título deixou de cumprir as regras. */
export async function applyNewsDropped({ db }: ApplyContext, { sourceUrls }: NewsDropped): Promise<UpdateStatus> {
  const { count } = await db.newsItem.deleteMany({ where: { url: { in: sourceUrls } } });
  return count > 0 ? "UPDATED" : "UNCHANGED";
}

/** Apaga as notícias que saíram da janela e devolve quantas eram. */
export async function deleteOldNews(db: PrismaClient, now: Date): Promise<number> {
  const { count } = await db.newsItem.deleteMany({ where: { publishedAt: { lt: new Date(now.getTime() - NEWS_HOURS * 3_600_000) } } });
  return count;
}
