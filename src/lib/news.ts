import type { NewsTopic } from "@prisma/client";
import { searchKey } from "@/lib/search";
import { fingerprintSimilarity } from "@/lib/verification";

/** Janela das notícias recentes: o que é mais antigo não aparece e é apagado. */
export const NEWS_HOURS = 48;

export const NEWS_TOPIC_LABEL: Record<NewsTopic, string> = {
  SEGURANCA: "Segurança e emergências",
  PERTURBACOES: "Cortes e perturbações",
};

/** Semelhança a partir da qual dois títulos contam como a mesma notícia. */
const SAME_HEADLINE = 0.6;

/** Palavras de quatro ou mais letras, sem a etiqueta inicial, como «[ATUALIZAÇÃO]». */
const headlineWords = (title: string) => searchKey(title.replace(/^\s*\[[^\]]*\]/, "")).split(/[^a-z0-9]+/).filter((word) => word.length >= 4).join(" ");

/**
 * A mesma notícia em dois meios, ou uma atualização, aparece uma vez, com o título mais recente: a lista
 * chega com as mais recentes primeiro. Esconder uma das ligações esconde a notícia inteira, para que um
 * título quase igual não tome o seu lugar.
 */
export function visibleHeadlines<T extends { url: string; title: string }>(items: T[], hidden: ReadonlySet<string>): T[] {
  const stories: { items: T[]; words: string[] }[] = [];
  for (const item of items) {
    const words = headlineWords(item.title);
    const story = stories.find((candidate) => candidate.words.some((other) => fingerprintSimilarity(words, other) >= SAME_HEADLINE));
    if (story) {
      story.items.push(item);
      story.words.push(words);
    } else {
      stories.push({ items: [item], words: [words] });
    }
  }
  return stories.filter((story) => !story.items.some((item) => hidden.has(item.url))).map((story) => story.items[0]);
}

/** Lê a lista de ligações escondidas. Falha se não for uma lista de texto. */
export function parseHiddenUrls(text: string): Set<string> {
  const value: unknown = JSON.parse(text);
  if (!Array.isArray(value) || !value.every((item) => typeof item === "string")) throw new Error("esperada uma lista de ligações");
  return new Set(value);
}
