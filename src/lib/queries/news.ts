import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { db } from "@/lib/db";
import { NEWS_HOURS, parseHiddenUrls, visibleHeadlines } from "@/lib/news";

const HOME_NEWS = 5;

/**
 * Ligações que uma pessoa mandou esconder, em prisma/data/noticias-ocultas.json. Sem ficheiro, nenhuma.
 * `null` quando o ficheiro não se consegue ler: não se sabe o que esconder.
 */
function hiddenUrls(): Set<string> | null {
  // O caminho fica escrito aqui: com um caminho variável, a compilação junta o projeto inteiro à aplicação.
  const file = path.join(process.cwd(), "prisma", "data", "noticias-ocultas.json");
  try {
    return existsSync(file) ? parseHiddenUrls(readFileSync(file, "utf8")) : new Set();
  } catch (error) {
    console.error("Notícias recentes ocultadas: não foi possível ler noticias-ocultas.json.", error);
    return null;
  }
}

/** As notícias a mostrar, ou `null` quando a secção não deve aparecer. */
export async function listRecentNews(now: Date) {
  const hidden = hiddenUrls();
  if (!hidden) return null;
  const items = await db.newsItem.findMany({
    where: { publishedAt: { gte: new Date(now.getTime() - NEWS_HOURS * 3_600_000) } },
    orderBy: { publishedAt: "desc" },
  });
  return visibleHeadlines(items, hidden).slice(0, HOME_NEWS);
}
