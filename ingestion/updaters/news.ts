import type { PrismaClient, UpdateStatus } from "@prisma/client";
import { NEWS_HOURS } from "@/lib/news";
import type { NewsRecord } from "../types";
import type { ApplyContext } from "./context";

/**
 * Grava uma notícia pelo seu URL. Não cria atualizações nem histórico de alterações: essas tabelas
 * entram na cópia pública, e os títulos são temporários.
 *
 * As mensagens de erro da recolha também entram na cópia pública, e as do Prisma podem citar os dados
 * pedidos. Por isso, uma falha é substituída por uma mensagem fixa, sem o erro original.
 */
export async function applyNews(context: ApplyContext, record: NewsRecord): Promise<UpdateStatus> {
  try {
    return await saveNews(context, record);
  } catch (error) {
    const code = (error as { code?: unknown } | null)?.code;
    const detail = typeof code === "string" && /^P\d+$/.test(code) ? `, ${code}` : "";
    throw new Error(`Falha ao gravar uma notícia (${record.sourceId}${detail}).`);
  }
}

async function saveNews({ db, now }: ApplyContext, record: NewsRecord): Promise<UpdateStatus> {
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

/** Apaga as notícias que saíram da janela e devolve quantas eram. */
export async function deleteOldNews(db: PrismaClient, now: Date): Promise<number> {
  const { count } = await db.newsItem.deleteMany({ where: { publishedAt: { lt: new Date(now.getTime() - NEWS_HOURS * 3_600_000) } } });
  return count;
}
