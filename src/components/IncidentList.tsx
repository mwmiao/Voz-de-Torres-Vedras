"use client";

import { formatShortDate } from "@/lib/incident-format";
import { STATUS_CLASS } from "@/lib/incident-status";
import { INCIDENT_CATEGORY_LABEL, VERIFICATION_LABEL, type PublicIncident } from "@/lib/incidents";
import { IncidentCard, StatusIcon } from "./IncidentCard";

type Props = {
  incidents: PublicIncident[];
  open: ReadonlySet<string>;
  highlighted: string | null;
  onToggle: (id: string) => void;
  onShowOnMap?: (id: string) => void;
};

/** Uma linha compacta por ocorrência, que se abre no cartão completo. Sem JavaScript, o `<details>` abre sozinho. */
export function IncidentList({ incidents, open, highlighted, onToggle, onShowOnMap }: Props) {
  return (
    <ol className="mt-2 space-y-2 p-1 lg:max-h-[560px] lg:overflow-y-auto wide:max-h-[clamp(560px,70vh,1040px)]">
      {incidents.map((incident) => (
        <li key={incident.id}>
          <details className={`incident-row ${STATUS_CLASS[incident.verificationStatus]}${highlighted === incident.id ? " is-highlighted" : ""}`} open={open.has(incident.id)}>
            <summary
              onClick={(event) => {
                // Depois de hidratar, é o React que decide o que está aberto.
                event.preventDefault();
                onToggle(incident.id);
              }}
            >
              <span className="incident-row__head">
                <StatusIcon status={incident.verificationStatus} />
                <span className="font-semibold">{INCIDENT_CATEGORY_LABEL[incident.category]}</span>
                <span className="incident-row__status">{VERIFICATION_LABEL[incident.verificationStatus]}</span>
              </span>
              <span className="incident-row__meta">
                {incident.precision === "CONCELHO" ? "Concelho, sem freguesia indicada" : incident.placeName} · {incident.dateIsPublication ? "notícia de " : ""}
                {formatShortDate(incident.incidentStart)}
              </span>
            </summary>
            <IncidentCard incident={incident} highlighted={false} onShowOnMap={onShowOnMap ? () => onShowOnMap(incident.id) : undefined} />
          </details>
        </li>
      ))}
    </ol>
  );
}
