import type { Decision, Source } from "@prisma/client";

type MeetingEvidence = {
  sources: Pick<Source, "type" | "title" | "official">[];
  decisions: Pick<Decision, "outcome">[];
};

/**
 * Há registo oficial de que a reunião se realizou: ata, minuta, gravação, edital de deliberações ou
 * um ponto com resultado. Um edital de convocação só mostra que foi marcada.
 */
export function tookPlace({ sources, decisions }: MeetingEvidence): boolean {
  return (
    decisions.some((decision) => decision.outcome !== "POR_PUBLICAR") ||
    sources.some((source) => source.official && (["ATA", "MINUTA", "VIDEO"].includes(source.type) || (source.type === "EDITAL" && /delibera/i.test(source.title))))
  );
}
