"use client";

import type { VerificationStatus } from "@prisma/client";
import "./incidents.css";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { formatLongDay } from "@/lib/incident-format";
import { EMPTY_MESSAGE, filterIncidents, INCIDENT_CATEGORIES, INCIDENT_CATEGORY_LABEL, LOCATION_DISCLAIMER, sourceNamesOf, VERIFICATION_LABEL, VERIFICATION_STATUSES, type PublicIncident } from "@/lib/incidents";
import { IncidentFilters, PRESETS, presetStart, type Filters } from "./IncidentFilters";
import { IncidentList } from "./IncidentList";
import { MapLegend } from "./MapLegend";

const IncidentMap = dynamic(() => import("./IncidentMap"), {
  ssr: false,
  loading: () => <MapMessage>A carregar o mapa…</MapMessage>,
});

/** Um lugar escolhido no mapa: a lista mostra só estas ocorrências, abertas. */
export type Selection = { key: string; title: string; location: string; ids: string[] };

type Props = {
  incidents: PublicIncident[];
  freguesias: { slug: string; name: string }[];
  initial: Filters;
  bounds: { min: string; max: string };
};

function MapMessage({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-[45vh] min-h-[320px] items-center justify-center rounded-lg border border-line bg-paper p-6 text-center text-sm text-muted md:h-[520px]" role="status">
      {children}
    </div>
  );
}

const subscribeNothing = () => () => {};
const plural = (count: number) => (count === 1 ? "1 ocorrência visível" : `${count} ocorrências visíveis`);

export function IncidentExplorer({ incidents, freguesias, initial, bounds }: Props) {
  const [filters, setFilters] = useState<Filters>(initial);
  // Falso no HTML do servidor: sem JavaScript, o formulário mantém o botão de aplicar.
  const hydrated = useSyncExternalStore(subscribeNothing, () => true, () => false);
  const [mapFailed, setMapFailed] = useState(false);
  const [focusRequest, setFocusRequest] = useState<{ id: string; seq: number } | null>(null);
  const [highlighted, setHighlighted] = useState<string | null>(null);
  const [place, setPlace] = useState<Selection | null>(null);
  /** Linha aberta na lista completa. */
  const [expanded, setExpanded] = useState<string | null>(null);
  /** Linhas que o visitante fechou num lugar escolhido, onde todas começam abertas. */
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set());
  const listHeading = useRef<HTMLHeadingElement>(null);
  // Datas que não correspondem a um período rápido abrem logo a escolha de datas.
  const [initiallyCustom] = useState(() => initial.ate !== bounds.max || !PRESETS.some((preset) => presetStart(bounds, preset.days) === initial.de));
  // «Mais filtros» abre logo quando o endereço traz um filtro que lá vive (só «Confirmado» tem botão à vista).
  const [initiallyMore] = useState(() => Boolean(initial.fonte) || (Boolean(initial.estado) && initial.estado !== "CONFIRMADO") || initial.ate !== bounds.max || initial.de !== bounds.min);

  // O endereço acompanha os filtros, para se poder partilhar ou voltar atrás.
  useEffect(() => {
    if (!hydrated) return;
    const url = new URL(window.location.href);
    const set = (key: string, value: string, fallback: string) => (value && value !== fallback ? url.searchParams.set(key, value) : url.searchParams.delete(key));
    set("area", filters.area, "");
    set("tipo", filters.tipo, "");
    set("estado", filters.estado, "");
    set("fonte", filters.fonte, "");
    set("de", filters.de, bounds.min);
    set("ate", filters.ate, bounds.max);
    window.history.replaceState(null, "", url);
  }, [filters, hydrated, bounds]);

  const range = useMemo(() => {
    const from = filters.de < bounds.min ? bounds.min : filters.de;
    const to = filters.ate > bounds.max ? bounds.max : filters.ate;
    return from <= to ? { from, to } : { from: to, to: from };
  }, [filters.de, filters.ate, bounds]);

  // As contagens de cada filtro consideram os outros filtros, mas não o próprio.
  const base = useMemo(() => filterIncidents(incidents, { area: filters.area, range }), [incidents, filters.area, range]);
  const visible = useMemo(() => filterIncidents(base, { tipo: filters.tipo, estado: filters.estado, fonte: filters.fonte }), [base, filters.tipo, filters.estado, filters.fonte]);
  // Fontes presentes nas ocorrências das duas semanas, pela ordem do nome.
  const sourceOptions = useMemo(() => [...new Set(incidents.flatMap(sourceNamesOf))].sort((a, b) => a.localeCompare(b, "pt")), [incidents]);
  const typeCounts = useMemo(() => {
    const pool = filterIncidents(base, { estado: filters.estado, fonte: filters.fonte });
    return Object.fromEntries(INCIDENT_CATEGORIES.map((category) => [category, pool.filter((item) => item.category === category).length]));
  }, [base, filters.estado, filters.fonte]);
  const statusCounts = useMemo(() => {
    const pool = filterIncidents(base, { tipo: filters.tipo, fonte: filters.fonte });
    return Object.fromEntries(VERIFICATION_STATUSES.map((status) => [status, pool.filter((item) => item.verificationStatus === status).length]));
  }, [base, filters.tipo, filters.fonte]);

  const shown = useMemo(() => (place ? visible.filter((item) => place.ids.includes(item.id)) : visible), [visible, place]);
  const open = useMemo(
    () => new Set(place ? shown.map((item) => item.id).filter((id) => !closed.has(id)) : expanded ? [expanded] : []),
    [place, shown, closed, expanded],
  );
  const selectedIds = useMemo(() => place?.ids ?? (expanded ? [expanded] : []), [place, expanded]);

  // Depois de escolher um lugar no mapa, o foco passa para o título da lista.
  useEffect(() => {
    if (!place?.key) return;
    listHeading.current?.focus({ preventScroll: true });
    listHeading.current?.scrollIntoView({ block: "nearest" });
  }, [place?.key]);

  const update = (patch: Partial<Filters>) => {
    setHighlighted(null);
    setPlace(null);
    setExpanded(null);
    setFilters((current) => ({ ...current, ...patch }));
  };
  const selectedName = freguesias.find((item) => item.slug === filters.area)?.name;
  const areaName = selectedName ? `Freguesia de ${selectedName}` : "Todo o concelho";
  const changed = filters.area || filters.tipo || filters.estado || filters.fonte || range.from !== bounds.min || range.to !== bounds.max;
  const fullWindow = range.from === bounds.min && range.to === bounds.max;
  const moreActive = (filters.estado ? 1 : 0) + (filters.fonte ? 1 : 0) + (fullWindow ? 0 : 1);
  // Ocorrências só com o concelho não pertencem a nenhuma freguesia: o filtro de área deixa-as de fora.
  const concelhoOnly = useMemo(
    () => (filters.area ? filterIncidents(incidents, { range, tipo: filters.tipo, estado: filters.estado, fonte: filters.fonte }).filter((item) => item.precision === "CONCELHO").length : 0),
    [incidents, range, filters.area, filters.tipo, filters.estado, filters.fonte],
  );
  const unconfirmedVisible = visible.filter((item) => item.verificationStatus === "NAO_CONFIRMADO" || item.verificationStatus === "EM_APURAMENTO").length;

  const clearFilters = () => update({ area: "", tipo: "", estado: "", fonte: "", de: bounds.min, ate: bounds.max });

  const selectPlace = (next: Selection) => {
    setPlace(next);
    setClosed(new Set());
    setExpanded(null);
    setHighlighted(null);
  };

  const clearPlace = () => {
    if (!place) return;
    setPlace(null);
    const marker = document.querySelector<HTMLElement>(`[data-selection="${CSS.escape(place.key)}"]`);
    // Se o marcador entretanto se juntou a um grupo, o foco fica no título da lista.
    (marker ?? listHeading.current)?.focus({ preventScroll: true });
  };

  const toggle = (id: string) => {
    if (place) {
      setClosed((current) => {
        const next = new Set(current);
        if (!next.delete(id)) next.add(id);
        return next;
      });
      return;
    }
    const next = expanded === id ? null : id;
    setExpanded(next);
    setHighlighted(next);
  };

  const closeOnEscape = (event: React.KeyboardEvent) => {
    if (event.key === "Escape") clearPlace();
  };

  const showOnMap = (id: string) => {
    setPlace(null);
    setExpanded(id);
    setHighlighted(id);
    setFocusRequest((current) => ({ id, seq: (current?.seq ?? 0) + 1 }));
    // «start» respeita o espaço do cabeçalho fixo (scroll-padding-top).
    document.getElementById("mapa-ocorrencias")?.scrollIntoView({ block: "start", behavior: "smooth" });
  };

  return (
    <div className="space-y-3">
      <IncidentFilters
        filters={filters}
        update={update}
        freguesias={freguesias}
        bounds={bounds}
        range={range}
        hydrated={hydrated}
        initiallyCustom={initiallyCustom}
        initiallyMore={initiallyMore}
        moreActive={moreActive}
        typeCounts={typeCounts}
        statusCounts={statusCounts}
        sourceOptions={sourceOptions}
      />

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-lg border border-line bg-record-soft px-4 py-2.5">
        <div role="status" aria-live="polite">
          <p className="font-semibold">
            {plural(visible.length)}
            {unconfirmedVisible > 0 ? <span className="font-normal">, das quais {unconfirmedVisible} sem confirmação</span> : null}
          </p>
          <p className="text-sm">
            {areaName} · {filters.tipo ? INCIDENT_CATEGORY_LABEL[filters.tipo as keyof typeof INCIDENT_CATEGORY_LABEL] : "todos os tipos"} ·{" "}
            {filters.estado ? VERIFICATION_LABEL[filters.estado as VerificationStatus] : "todos os estados"} ·{" "}
            {filters.fonte ? `fonte: ${filters.fonte}` : "todas as fontes"} ·{" "}
            {range.from === range.to ? formatLongDay(range.from) : `${formatLongDay(range.from)} a ${formatLongDay(range.to)}`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-x-4">
          {changed ? (
            <a href="/seguranca#ocorrencias" className="inline-flex min-h-10 items-center text-sm font-medium underline" onClick={(event) => { event.preventDefault(); clearFilters(); }}>
              Limpar filtros
            </a>
          ) : null}
          {visible.length > 0 ? <a href="#lista-ocorrencias" className="inline-flex min-h-10 items-center text-sm underline">Saltar o mapa e ver a lista</a> : null}
        </div>
        {concelhoOnly > 0 ? (
          <p className="w-full text-sm">
            {concelhoOnly === 1 ? "1 ocorrência não tem freguesia indicada na fonte e só aparece" : `${concelhoOnly} ocorrências não têm freguesia indicada na fonte e só aparecem`} com «Todo o concelho».{" "}
            <button type="button" className="underline" onClick={() => update({ area: "" })}>Ver todo o concelho</button>
          </p>
        ) : null}
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div id="mapa-ocorrencias" className="space-y-2">
          <p className="flex gap-2 text-sm text-muted">
            <svg aria-hidden="true" viewBox="0 0 16 16" className="mt-0.5 size-4 shrink-0 text-record" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="8" cy="8" r="6.5" /><path d="M8 7.5v4M8 4.8v.2" /></svg>
            <span>{LOCATION_DISCLAIMER}</span>
          </p>
          <p id="mapa-instrucoes" className="sr-only">
            Mapa interativo. Use a tecla Tab para percorrer os marcadores e Enter para mostrar as ocorrências na lista. Cada marcador indica o estado de verificação. A lista de ocorrências, a seguir ao mapa, tem a mesma informação.
          </p>
          {mapFailed ? (
            <MapMessage>Não foi possível carregar o mapa. A lista de ocorrências continua disponível.</MapMessage>
          ) : (
            <IncidentMap
              incidents={visible}
              freguesia={filters.area}
              focusRequest={focusRequest}
              selectedIds={selectedIds}
              onSelect={selectPlace}
              onClear={clearPlace}
              onFreguesia={(slug) => update({ area: slug === filters.area ? "" : slug })}
              onError={() => setMapFailed(true)}
            />
          )}
          <MapLegend />
        </div>

        <section aria-labelledby="lista-ocorrencias" className="min-w-0" onKeyDown={closeOnEscape}>
          <h3 ref={listHeading} id="lista-ocorrencias" tabIndex={-1} className="text-sm font-semibold">{place ? place.title : "Lista de ocorrências"}</h3>
          {place ? (
            <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-muted">
                {shown.length === 1 ? "1 ocorrência" : `${shown.length} ocorrências`} · Localização aproximada ({place.location})
              </p>
              <button type="button" className="btn-quiet btn-small" onClick={clearPlace}>Voltar à lista completa</button>
            </div>
          ) : null}
          {visible.length === 0 ? (
            <div className="mt-2 rounded-lg border border-line bg-surface p-4">
              <p className="font-medium">{filters.tipo || filters.estado || filters.fonte || !fullWindow ? "Nenhuma ocorrência corresponde aos filtros escolhidos." : EMPTY_MESSAGE}</p>
              {filters.tipo || filters.estado || filters.fonte || !fullWindow ? (
                <>
                  <p className="mt-1 text-sm text-muted">Experimente outro tipo, outro estado ou as últimas duas semanas completas.</p>
                  <button type="button" className="btn-quiet mt-3" onClick={clearFilters}>Limpar filtros</button>
                </>
              ) : null}
            </div>
          ) : (
            // A chave repõe o deslocamento da lista quando se muda de lugar.
            <IncidentList key={place?.key ?? "todas"} incidents={shown} open={open} highlighted={highlighted} onToggle={toggle} onShowOnMap={mapFailed ? undefined : showOnMap} />
          )}
        </section>
      </div>
    </div>
  );
}
