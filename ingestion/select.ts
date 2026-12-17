import type { DataSourceState } from "@prisma/client";
import { FREQUENT_GROUPS, type SourceDefinition } from "@/lib/source-catalog";
import type { CollectStats } from "./types";

/** `frequentOnly`: só os grupos frequentes, avisos e ocorrências. */
export type SelectOptions = { only: string[]; disabled: string[]; frequentOnly: boolean };

/**
 * Origens a recolher nesta execução. Uma origem desativada no catálogo, sem recolhedor ou desligada
 * por INGEST_DISABLED_SOURCES nunca corre, mesmo quando é pedida pelo nome.
 */
export function selectSources(catalog: SourceDefinition[], collectors: Record<string, unknown>, { only, disabled, frequentOnly }: SelectOptions): SourceDefinition[] {
  return catalog.filter(
    (source) =>
      source.mode === "automatic" &&
      Boolean(collectors[source.id]) &&
      !disabled.includes(source.id) &&
      (only.length === 0 || only.includes(source.id)) &&
      (!frequentOnly || (source.group !== undefined && FREQUENT_GROUPS.includes(source.group))),
  );
}

/**
 * Uma origem corre quando passou a sua frequência, quando é forçada, ou quando o recolhedor mudou de
 * versão desde a última recolha com sucesso: uma atualização da aplicação tem efeito logo.
 */
export function isDue(source: Pick<SourceDefinition, "frequencyHours" | "version">, state: Pick<DataSourceState, "lastSuccessAt" | "configVersion"> | null, now: Date, force = false): boolean {
  if (force || !state?.lastSuccessAt) return true;
  if (source.version !== undefined && state.configVersion !== source.version) return true;
  return state.lastSuccessAt.getTime() + source.frequencyHours * 3_600_000 <= now.getTime();
}

/**
 * Aviso de uma origem calada: responde, mas deixou de publicar artigos novos. `null` quando não há
 * nada a assinalar, ou quando a origem não tem limite ou a recolha não deu contagens.
 */
export function staleMessage(source: Pick<SourceDefinition, "staleAfterDays">, stats: CollectStats | undefined, now: Date): string | null {
  if (source.staleAfterDays === undefined || !stats) return null;
  if (!stats.newestAt) return "a origem não devolveu artigos com data";
  const days = (now.getTime() - stats.newestAt.getTime()) / 86_400_000;
  return days > source.staleAfterDays ? `sem artigos novos há ${Math.floor(days)} dias` : null;
}
