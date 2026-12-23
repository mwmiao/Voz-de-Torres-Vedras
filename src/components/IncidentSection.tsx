import { Disclosure, ExternalLink } from "@/components/civic";
import { IncidentCard } from "@/components/IncidentCard";
import { IncidentExplorer } from "@/components/IncidentExplorer";
import { CsvLink } from "@/components/labels";
import { FREGUESIAS } from "@/lib/alerts";
import type { SearchParams } from "@/lib/filters";
import { formatDateTime } from "@/lib/format";
import { formatLongDay } from "@/lib/incident-format";
import { SOURCE_CATALOG } from "@/lib/source-catalog";
import {
  BOUNDARIES_SOURCE,
  clampRange,
  INCIDENT_CATEGORIES,
  METHOD_INTRO,
  REVIEW_DEFAULTS,
  SOURCE_TIER_LABEL,
  VERIFICATION_HELP,
  VERIFICATION_LABEL,
  VERIFICATION_STATUSES,
  visibilityProblem,
  WINDOW_DAYS,
  windowStart,
} from "@/lib/incidents";
import { toPublicIncident } from "@/lib/public-incident";
import { countArchivedSince, countHeldSince, countOlderIncidents, countTroubledSources, findLastIncidentRun, listOlderIncidents, listPublicIncidents } from "@/lib/queries/incidents";

// Só as origens consultadas na rede: o registo à mão é um ficheiro local, lido em cada ciclo.
const INCIDENT_SOURCES = SOURCE_CATALOG.filter((source) => source.group === "ocorrencias" && source.mode === "automatic" && source.method !== "TRANSCRICAO").map((source) => source.id);

const OLDER_SHOWN = 10;

/** Sem consultas há mais de dois dias, a ausência de ocorrências não prova que não as houve. */
const STALE_AFTER_MS = 2 * 86_400_000;

const POLICY = [
  `Só mostramos ocorrências dos últimos ${WINDOW_DAYS} dias, contados pela data da ocorrência. As mais antigas saem do mapa e passam ao arquivo: as ${OLDER_SHOWN} mais recentes ficam numa lista fechada, por baixo do mapa, e todas estão no CSV.`,
  "Cada fonte tem um nível: 1, autoridade oficial; 2, órgão de comunicação social; 3, conta oficial numa rede social; 4, fonte comunitária ou não oficial, como grupos locais, páginas de residentes ou canais públicos.",
  "Uma fonte oficial torna a ocorrência «Confirmado». A imprensa torna-a «Reportado». Uma ocorrência que surge numa rede social ou página comunitária só passa a «Reportado» com duas redações independentes, e só passa a «Confirmado» com uma fonte oficial.",
  "Repetição não é confirmação: várias contas a partilhar a mesma publicação contam como uma só fonte, e as notícias da agência Lusa republicadas por várias redações contam como uma.",
  "Quando as fontes divergem em factos essenciais, como o tipo, o local ou o dia, a ocorrência fica «Não confirmado», com o aviso de que existem relatos contraditórios.",
  `Ocorrências não confirmadas são arquivadas ao fim de ${REVIEW_DEFAULTS.unconfirmedArchiveDays} dias, quando a publicação original é apagada ou quando uma fonte oficial as contradiz.`,
  "Alegações graves, casos que envolvam violência, menores ou violência doméstica, conflitos entre fontes e publicações muito partilhadas entram numa fila de revisão. Casos com menores ou violência doméstica vindos de redes sociais só aparecem depois de revistos.",
  "Cada ocorrência tem data de publicação, data da ocorrência e uma área geográfica. Sem um destes dados, o registo é recusado.",
  "A localização nunca é uma morada: é a freguesia, a localidade ou uma área pública nomeada por uma fonte fiável. Com só a freguesia, o marcador fica no interior da freguesia e a área é assinalada. Em violência doméstica, só a freguesia.",
  "Os resumos são escritos a partir de modelos neutros: não reproduzem nomes, idades, moradas, matrículas ou outros pormenores, nem atribuem culpa. Se uma publicação de rede social expõe dados pessoais, a ligação não é publicada.",
];

export async function IncidentSection({ id, params }: { id: string; params: SearchParams }) {
  const now = new Date();
  const range = clampRange(now, params.de, params.ate);
  // Início da janela com uma hora de margem para a hora de verão: o corte exato faz-se pelo dia civil de Lisboa.
  const since = windowStart(now);
  const [rows, olderThanWindow, older, archivedRecent, held, lastRun, troubled] = await Promise.all([
    listPublicIncidents(now),
    countOlderIncidents(now),
    listOlderIncidents(now, OLDER_SHOWN),
    countArchivedSince(since),
    countHeldSince(since),
    findLastIncidentRun(INCIDENT_SOURCES),
    countTroubledSources(INCIDENT_SOURCES),
  ]);

  const stale = !lastRun || now.getTime() - lastRun.retrievalDate.getTime() > STALE_AFTER_MS;

  const incidents = rows.filter((row) => !visibilityProblem(row, now)).map(toPublicIncident);

  const area = FREGUESIAS.some((item) => item.slug === params.area) ? params.area! : "";
  const tipo = INCIDENT_CATEGORIES.includes(params.tipo as (typeof INCIDENT_CATEGORIES)[number]) ? params.tipo! : "";
  const estado = VERIFICATION_STATUSES.includes(params.estado as (typeof VERIFICATION_STATUSES)[number]) ? params.estado! : "";
  const fonte = params.fonte?.slice(0, 80) ?? "";

  return (
    <section aria-labelledby={id} className="space-y-4">
      <div>
        <p className="inline-flex items-center gap-1.5 rounded-full border border-record/40 bg-record-soft px-3 py-1 text-sm font-semibold text-record">
          <svg aria-hidden="true" viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><rect x="2" y="3" width="12" height="11" rx="1.5" /><path d="M2 6.5h12M5 1.5v3M11 1.5v3" /></svg>
          Só os últimos {WINDOW_DAYS} dias: {formatLongDay(range.min)} a {formatLongDay(range.max)}
        </p>
        <h2 id={id} className="mt-2 font-serif text-2xl font-semibold">Ocorrências recentes</h2>
      </div>

      {incidents.length === 0 ? (
        // Sem nenhuma ocorrência nas duas semanas, o mapa e os filtros não têm nada para mostrar.
        <div className="rounded-lg border border-line bg-surface p-4" role="status">
          <p className="font-semibold">{stale ? "Sem ocorrências registadas neste período, mas os dados estão desatualizados." : "Sem ocorrências publicadas nas últimas duas semanas, em todo o concelho."}</p>
          <p className="mt-1 text-sm text-muted">O mapa e os filtros voltam a aparecer quando houver ocorrências neste período.</p>
        </div>
      ) : (
        <IncidentExplorer
          incidents={incidents}
          freguesias={FREGUESIAS.map(({ slug, name }) => ({ slug, name }))}
          initial={{ area, tipo, estado, fonte, de: range.from, ate: range.to }}
          bounds={{ min: range.min, max: range.max }}
        />
      )}

      <p className="max-w-3xl text-sm">{METHOD_INTRO}</p>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1 text-xs text-muted">
          {lastRun ? <p>Fontes consultadas pela última vez a {formatDateTime(lastRun.retrievalDate)}.{stale ? " Podem faltar ocorrências mais recentes." : ""}</p> : <p>As fontes de ocorrências ainda não foram consultadas.</p>}
          {troubled > 0 ? <p>{troubled === 1 ? "1 fonte teve problemas na última recolha: podem faltar ocorrências." : `${troubled} fontes tiveram problemas na última recolha: podem faltar ocorrências.`} <ExternalLink href="/estado-das-fontes">Ver estado das fontes</ExternalLink></p> : null}
          {archivedRecent > 0 ? <p>{archivedRecent === 1 ? "1 ocorrência recente foi arquivada por não se ter confirmado, ter sido apagada ou contrariada." : `${archivedRecent} ocorrências recentes foram arquivadas por não se terem confirmado, terem sido apagadas ou contrariadas.`}</p> : null}
          {held > 0 ? <p>{held === 1 ? "1 registo aguarda revisão e não é mostrado." : `${held} registos aguardam revisão e não são mostrados.`}</p> : null}
        </div>
        <CsvLink href="/dados/ocorrencias.csv" label="Descarregar CSV, com arquivo" />
      </div>

      {older.length > 0 ? (
        <Disclosure summary={`Ocorrências com mais de ${WINDOW_DAYS} dias (${olderThanWindow}): fora do mapa`}>
          <p className="max-w-3xl text-sm text-muted">
            Já não aparecem no mapa. O estado de verificação é o da última consulta às fontes.
            {olderThanWindow > older.length ? ` Mostramos as ${older.length} mais recentes: as restantes estão no CSV.` : ""}
          </p>
          <ol className="mt-3 grid gap-3 md:grid-cols-2">
            {older.map((row) => <li key={row.id}><IncidentCard incident={toPublicIncident(row)} highlighted={false} /></li>)}
          </ol>
        </Disclosure>
      ) : null}

      <Disclosure summary="Como verificamos: estados, níveis das fontes, 14 dias e localização aproximada">
        <dl className="grid max-w-3xl gap-x-4 gap-y-1 text-sm sm:grid-cols-[auto_1fr]">
          {VERIFICATION_STATUSES.map((status) => (
            <div key={status} className="contents">
              <dt className="font-semibold">{VERIFICATION_LABEL[status]}</dt>
              <dd>{VERIFICATION_HELP[status]}</dd>
            </div>
          ))}
        </dl>
        <ul className="mt-3 max-w-3xl list-disc space-y-1 pl-5 text-sm">
          {POLICY.map((item) => <li key={item}>{item}</li>)}
        </ul>
        <p className="mt-2 text-sm">
          Níveis: {Object.values(SOURCE_TIER_LABEL).map((label, index) => `${index + 1}, ${label.toLowerCase()}`).join("; ")}.
        </p>
        <p className="mt-2 text-sm">
          Limites das freguesias: <ExternalLink href={BOUNDARIES_SOURCE.url}>{BOUNDARIES_SOURCE.label}</ExternalLink>. Mapa de fundo: OpenStreetMap. Origens e frequência de recolha em <ExternalLink href="/estado-das-fontes">Estado das fontes</ExternalLink>.
        </p>
      </Disclosure>
    </section>
  );
}
