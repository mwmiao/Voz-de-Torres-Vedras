import { formatDate, formatDateShort, formatTime } from "./format";
import type { PublicIncident } from "./incidents";

/** Data da ocorrência; a hora só aparece quando a fonte a indica. */
export function formatIncidentWhen(incident: Pick<PublicIncident, "incidentStart" | "incidentEnd" | "hasTime"> & { dateIsPublication?: boolean }): string {
  const start = new Date(incident.incidentStart);
  if (incident.dateIsPublication) return `Data não indicada na fonte (notícia de ${formatDate(start)})`;
  const text = incident.hasTime ? `${formatDate(start)}, cerca das ${formatTime(start)}` : formatDate(start);
  if (!incident.incidentEnd) return text;
  return `De ${text} a ${formatDate(new Date(incident.incidentEnd))}`;
}

/** Aviso quando nada do que está visível pode ter marcador: um mapa vazio não quer dizer que não há ocorrências. */
export function noMarkerNote(items: Pick<PublicIncident, "precision">[]): string | null {
  if (items.length === 0 || items.some((item) => item.precision !== "CONCELHO")) return null;
  return items.length === 1
    ? "A ocorrência visível não indica a freguesia na fonte: o mapa não tem marcador. Está na lista."
    : "Nenhuma das ocorrências visíveis indica a freguesia na fonte: o mapa não tem marcadores. Estão todas na lista.";
}

export const formatShortDate = (iso: string) => formatDateShort(new Date(iso));

export const formatLongDay = (day: string) => formatDate(new Date(`${day}T12:00:00Z`));
