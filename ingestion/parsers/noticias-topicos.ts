import type { NewsTopic } from "@prisma/client";
import { searchKey } from "@/lib/search";
import { detectPersonalData } from "@/lib/source-tiers";
import { classifyIncident, detectFlags, detectPlace, mentionsConcelho, NOT_AN_INCIDENT } from "./ocorrencias";

const anyOf = (rules: RegExp[]) => new RegExp(rules.map((rule) => rule.source).join("|"));

/** Cortes de estrada, água ou energia, greves e circulação suspensa. */
const DISRUPTION = anyOf([
  /\b(cortes?|cortad[ao]s?)\b.*\b(transito|estrada|rua|via|agua|energia|eletricidade|luz)\b/,
  /\b(transito|estrada|rua|via|agua)\b.*\b(cortad[ao]|encerrad[ao]|condicionad[ao]|interrompid[ao])/,
  /condicionament/,
  /interrupcao|interrompid[ao]/,
  /encerramento ao transito/,
  /\bgreve\b/,
  /linha do oeste/,
  /falta de (agua|luz|energia)/,
  /circulacao .{0,30}(suspensa|interrompida|restabelecida|retomada)/,
]);
/** Tempo severo e os seus estragos. */
const WEATHER = anyOf([/mau tempo/, /\bvento\b/, /aviso (amarelo|laranja|vermelho)/, /queda de (arvore|muro|estrutura)/]);

/**
 * Tema de uma notícia que pode aparecer na página inicial, ou `null` quando fica de fora. Só entram
 * segurança e emergências, e cortes e perturbações, no concelho. O título é o que é mostrado: os assuntos
 * sensíveis ficam de fora.
 */
export function newsTopic(input: { title: string; text: string; categories: string[]; concelhoImplied?: boolean }): NewsTopic | null {
  const { title, text, categories, concelhoImplied } = input;
  const head = searchKey(title);
  const full = `${title}. ${text}`;

  if (NOT_AN_INCIDENT.test(head)) return null;
  const tags = searchKey(categories.join(" | "));
  if (/celebridades|\bfama\b|desporto/.test(tags) && !/\blocal\b/.test(tags)) return null;
  const inTitle = detectPlace(title);
  if (!inTitle.place && inTitle.otherConcelhos.length > 0) return null;
  if (!concelhoImplied && !((mentionsConcelho(title) || inTitle.place) && mentionsConcelho(full))) return null;

  const category = classifyIncident(title, "")?.category;
  const topic = DISRUPTION.test(head) || category === "TRANSITO" ? "PERTURBACOES" : category || WEATHER.test(head) ? "SEGURANCA" : null;
  if (!topic) return null;

  const minors = (category === "ROUBO" || category === "FURTO" || category === "AGRESSAO" || category === "SEGURANCA_PUBLICA") && detectFlags(title).includes("menores");
  if (/violencia domestica/.test(searchKey(full)) || /violac|abuso sexual|suicid/.test(head) || detectPersonalData(title).length > 0 || minors) return null;
  return topic;
}
