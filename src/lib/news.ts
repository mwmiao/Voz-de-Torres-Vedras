import type { NewsTopic } from "@prisma/client";

/** Janela das notícias recentes: o que é mais antigo não aparece e é apagado. */
export const NEWS_HOURS = 48;

export const NEWS_TOPIC_LABEL: Record<NewsTopic, string> = {
  SEGURANCA: "Segurança e emergências",
  PERTURBACOES: "Cortes e perturbações",
};
