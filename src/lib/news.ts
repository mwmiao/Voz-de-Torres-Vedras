import type { NewsTopic } from "@prisma/client";
import { searchKey } from "@/lib/search";

/** Janela das notícias recentes: o que é mais antigo não aparece e é apagado. */
export const NEWS_HOURS = 48;

export const NEWS_TOPIC_LABEL: Record<NewsTopic, string> = {
  SEGURANCA: "Segurança e emergências",
  PERTURBACOES: "Cortes e perturbações",
};

/** Semelhança a partir da qual dois títulos contam como a mesma notícia. */
const SAME_HEADLINE = 0.6;

/** Palavras de quatro ou mais letras, sem a etiqueta inicial, como «[ATUALIZAÇÃO]». */
const headlineWords = (title: string) => new Set(searchKey(title.replace(/^\s*\[[^\]]*\]/, "")).split(/[^a-z0-9]+/).filter((word) => word.length >= 4));

/** Índice de Jaccard: palavras em comum sobre o total de palavras diferentes. */
function similarity(a: Set<string>, b: Set<string>): number {
  const common = [...a].filter((word) => b.has(word)).length;
  const total = a.size + b.size - common;
  return total === 0 ? 0 : common / total;
}

/** A mesma notícia em dois meios, ou uma atualização, aparece uma vez. A lista chega com as mais recentes primeiro. */
export function dedupeHeadlines<T extends { title: string }>(items: T[]): T[] {
  const kept: { item: T; words: Set<string> }[] = [];
  for (const item of items) {
    const words = headlineWords(item.title);
    if (!kept.some((other) => similarity(words, other.words) >= SAME_HEADLINE)) kept.push({ item, words });
  }
  return kept.map(({ item }) => item);
}
