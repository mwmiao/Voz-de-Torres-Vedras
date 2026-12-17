"use client";

import { formatLongDay } from "@/lib/incident-format";
import { INCIDENT_CATEGORIES, INCIDENT_CATEGORY_LABEL, VERIFICATION_LABEL, VERIFICATION_STATUSES, WINDOW_DAYS } from "@/lib/incidents";

export type Filters = { area: string; tipo: string; estado: string; fonte: string; de: string; ate: string };

export const PRESETS = [{ label: "Últimas duas semanas", days: WINDOW_DAYS }, { label: "Últimos 7 dias", days: 7 }, { label: "Últimos 3 dias", days: 3 }];
/** Primeiro dia de um período rápido. «Últimas duas semanas» é a janela inteira, que inclui o 14.º dia. */
export const presetStart = (bounds: { min: string; max: string }, days: number) =>
  days === WINDOW_DAYS ? bounds.min : new Date(Date.parse(`${bounds.max}T12:00:00Z`) - (days - 1) * 86_400_000).toISOString().slice(0, 10);

type Props = {
  filters: Filters;
  update: (patch: Partial<Filters>) => void;
  freguesias: { slug: string; name: string }[];
  bounds: { min: string; max: string };
  range: { from: string; to: string };
  /** Sem JavaScript, o formulário mantém o botão de aplicar. */
  hydrated: boolean;
  initiallyCustom: boolean;
  /** Abre «Mais filtros» quando o endereço já traz estado, fonte ou período. */
  initiallyMore: boolean;
  /** Quantos filtros de «Mais filtros» estão ativos. */
  moreActive: number;
  typeCounts: Record<string, number>;
  statusCounts: Record<string, number>;
  sourceOptions: string[];
};

/** Filtros da área e do tipo à vista; estado, fonte e período em «Mais filtros». Também sem JavaScript (formulário GET). */
export function IncidentFilters({ filters, update, freguesias, bounds, range, hydrated, initiallyCustom, initiallyMore, moreActive, typeCounts, statusCounts, sourceOptions }: Props) {
  const onlyConfirmed = filters.estado === "CONFIRMADO";
  return (
    <form method="get" action="/seguranca#ocorrencias" className="rounded-lg border border-line bg-surface p-3 sm:p-4" onSubmit={(event) => hydrated && event.preventDefault()}>
      <fieldset>
        <legend className="sr-only">Filtrar ocorrências</legend>
        <div className="grid grid-cols-2 gap-x-3 gap-y-2 lg:grid-cols-[1fr_1fr_auto] lg:items-end">
          <label className="min-w-0 text-sm font-medium">
            A minha área
            <select name="area" value={filters.area} onChange={(event) => update({ area: event.target.value })} className="field mt-1">
              <option value="">Todo o concelho</option>
              {freguesias.map((item) => <option key={item.slug} value={item.slug}>{item.name}</option>)}
            </select>
          </label>
          <label className="min-w-0 text-sm font-medium">
            Tipo de ocorrência
            <select name="tipo" value={filters.tipo} onChange={(event) => update({ tipo: event.target.value })} className="field mt-1">
              <option value="">Todos os tipos</option>
              {INCIDENT_CATEGORIES.map((category) => (
                <option key={category} value={category}>{INCIDENT_CATEGORY_LABEL[category]} ({typeCounts[category]})</option>
              ))}
            </select>
          </label>
          {hydrated ? (
            <button type="button" aria-pressed={onlyConfirmed} onClick={() => update({ estado: onlyConfirmed ? "" : "CONFIRMADO" })} className={`chip col-span-2 justify-self-start lg:col-span-1 ${onlyConfirmed ? "chip--active" : ""}`}>
              Só confirmadas ({statusCounts.CONFIRMADO})
            </button>
          ) : null}
        </div>
        <details className="mt-2" open={initiallyMore}>
          <summary className="inline-flex min-h-10 cursor-pointer items-center text-sm text-record underline">
            Mais filtros{moreActive > 0 ? ` (${moreActive} ativos)` : ""}
          </summary>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-medium">
              Estado de verificação
              <select name="estado" value={filters.estado} onChange={(event) => update({ estado: event.target.value })} className="field mt-1">
                <option value="">Todos</option>
                {VERIFICATION_STATUSES.map((status) => (
                  <option key={status} value={status}>{VERIFICATION_LABEL[status]} ({statusCounts[status]})</option>
                ))}
              </select>
            </label>
            <label className="text-sm font-medium">
              Fonte
              <select name="fonte" value={filters.fonte} onChange={(event) => update({ fonte: event.target.value })} className="field mt-1">
                <option value="">Todas as fontes</option>
                {sourceOptions.map((name) => <option key={name} value={name}>{name}</option>)}
                {filters.fonte && !sourceOptions.includes(filters.fonte) ? <option value={filters.fonte}>{filters.fonte}</option> : null}
              </select>
            </label>
          </div>
          <div className="mt-3">
            <p id="periodo-rotulo" className="text-sm font-medium">Período <span className="font-normal text-muted">(máximo de {WINDOW_DAYS} dias)</span></p>
            <div role="group" aria-labelledby="periodo-rotulo" className="mt-1 flex flex-wrap gap-2">
              {PRESETS.map((preset) => {
                const from = presetStart(bounds, preset.days);
                const active = range.from === from && range.to === bounds.max;
                return (
                  <button key={preset.days} type="button" aria-pressed={active} onClick={() => update({ de: from, ate: bounds.max })} className={`chip ${active ? "chip--active" : ""}`}>
                    {preset.label}
                  </button>
                );
              })}
            </div>
            <details className="mt-2" open={initiallyCustom}>
              <summary className="inline-flex min-h-10 cursor-pointer items-center text-sm text-record underline">Escolher outras datas</summary>
              <div className="mt-2 grid max-w-md grid-cols-2 gap-3">
                <label className="text-sm font-medium">
                  De
                  <input type="date" name="de" value={filters.de} min={bounds.min} max={bounds.max} onChange={(event) => update({ de: event.target.value || bounds.min })} className="field mt-1" aria-describedby="limite-datas" />
                </label>
                <label className="text-sm font-medium">
                  Até
                  <input type="date" name="ate" value={filters.ate} min={bounds.min} max={bounds.max} onChange={(event) => update({ ate: event.target.value || bounds.max })} className="field mt-1" aria-describedby="limite-datas" />
                </label>
              </div>
              <p id="limite-datas" className="mt-1 text-xs text-muted">Entre {formatLongDay(bounds.min)} e {formatLongDay(bounds.max)}. Datas anteriores não estão disponíveis no mapa.</p>
            </details>
          </div>
        </details>
        {hydrated ? null : <button type="submit" className="btn mt-3">Aplicar filtros</button>}
      </fieldset>
    </form>
  );
}
