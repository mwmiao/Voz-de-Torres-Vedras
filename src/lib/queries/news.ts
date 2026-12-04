import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { db } from "@/lib/db";
import { dedupeHeadlines, NEWS_HOURS } from "@/lib/news";

const HOME_NEWS = 5;

/** Ligações que uma pessoa mandou esconder, em prisma/data/noticias-ocultas.json. Sem ficheiro, nenhuma. */
function hiddenUrls(): string[] {
  // O caminho fica escrito aqui: com um caminho variável, a compilação junta o projeto inteiro à aplicação.
  const file = path.join(process.cwd(), "prisma", "data", "noticias-ocultas.json");
  return existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as string[]) : [];
}

export async function listRecentNews(now: Date) {
  const items = await db.newsItem.findMany({
    where: { publishedAt: { gte: new Date(now.getTime() - NEWS_HOURS * 3_600_000) }, url: { notIn: hiddenUrls() } },
    orderBy: { publishedAt: "desc" },
  });
  return dedupeHeadlines(items).slice(0, HOME_NEWS);
}
