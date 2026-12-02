import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import type { Incident, IncidentLogAction, IncidentReference, PrismaClient, UpdateStatus } from "@prisma/client";
import { decodeFlags, decodeList, encodeList, INCIDENT_CATEGORY_LABEL, isDomesticViolence, WINDOW_DAYS } from "@/lib/incidents";
import { isUnofficial } from "@/lib/source-tiers";
import { assessIncident, fingerprintSimilarity, isNearDuplicate, matchClaim, thresholdsFromEnv, type AssessInput, type Thresholds } from "@/lib/verification";
import { sha256 } from "../fetchers/http";
import { freguesiaPlace, neutralSummary } from "../parsers/ocorrencias";
import type { IncidentPlace, IncidentRecord, IncidentRejection, IncidentRemoval } from "../types";
import type { ApplyContext } from "./context";

/** Registos feitos à mão prevalecem sobre a recolha automática da mesma publicação. */
export const CURATED_INCIDENTS = "ocorrencias-curadas";
const DAY_MS = 86_400_000;
/** Abaixo disto, uma publicação editada mudou de forma substancial. */
const SUBSTANTIAL_CHANGE = 0.5;

/** Escreve no registo de auditoria, sem repetir a mesma entrada a cada execução. */
export async function logIncident(context: Pick<ApplyContext, "db" | "sourceId" | "now">, action: IncidentLogAction, sourceUrl: string, reason: string, duplicateOfKey?: string) {
  const { db, sourceId, now } = context;
  const last = await db.incidentLog.findFirst({ where: { sourceUrl }, orderBy: { retrievalDate: "desc" } });
  if (last && last.action === action && last.reason === reason) return;
  await db.incidentLog.create({ data: { action, reason, sourceUrl, duplicateOfKey, sourceId, retrievalDate: now } });
}

export async function applyIncidentRejection(context: ApplyContext, record: IncidentRejection): Promise<UpdateStatus> {
  await logIncident(context, "REJEITADO", record.sourceUrl, record.reason);
  return "UNCHANGED";
}

const placeFields = ({ freguesiaSlug, placeName, precision, latitude, longitude, radiusM }: IncidentPlace) => ({ freguesiaSlug, placeName, precision, latitude, longitude, radiusM });

/** A freguesia que substitui um lugar mais preciso, ou nulo se o lugar já não passa da freguesia. */
const coarserPlace = ({ precision, freguesiaSlug }: Pick<IncidentPlace, "precision" | "freguesiaSlug">) =>
  precision === "FREGUESIA" || precision === "CONCELHO" ? null : freguesiaPlace(freguesiaSlug);

/** Violência doméstica na ocorrência gravada ou no tipo afirmado por alguma das suas fontes. */
function isDomesticIncident(incident: Incident, references: IncidentReference[]): boolean {
  return (
    isDomesticViolence({ category: incident.category, tags: decodeList("tags", incident.tags), flags: decodeFlags(incident.flags) }) ||
    references.some((item) => item.claim.replace(/^Desmente: /, "").startsWith(`${INCIDENT_CATEGORY_LABEL.VIOLENCIA_DOMESTICA} ·`))
  );
}

/** Os indícios gravados, com o de violência doméstica uma só vez. */
const withDomesticFlag = (flags: string) => encodeList("flags", [...new Set([...decodeList("flags", flags), "violencia-domestica"])]);

/**
 * Violência doméstica em qualquer fonte da ocorrência: o lugar guardado desce para a freguesia,
 * com o resumo refeito, e o indício fica gravado para as próximas recolhas.
 */
async function enforceDomesticPrecision(db: PrismaClient, incidentId: string): Promise<boolean> {
  // Inclui as fontes removidas: continuam a dizer de que caso se trata.
  const incident = await db.incident.findUniqueOrThrow({ where: { id: incidentId }, include: { references: true } });
  if (!isDomesticIncident(incident, incident.references)) return false;
  const flags = withDomesticFlag(incident.flags);
  const place = coarserPlace(incident);
  if (flags === incident.flags && !place) return false;
  await db.incident.update({
    where: { id: incidentId },
    data: { flags, ...(place ? { ...placeFields(place), geographicArea: place.placeName, summary: neutralSummary(incident.category, place) } : {}) },
  });
  return true;
}

/**
 * Uma fonte adicional indica violência doméstica, talvez só nas etiquetas, que não ficam gravadas com ela:
 * o indício fica na ocorrência e o lugar desce para a freguesia. Devolve se alguma coisa mudou.
 */
async function markDomestic(db: PrismaClient, incidentId: string): Promise<boolean> {
  const { flags } = await db.incident.findUniqueOrThrow({ where: { id: incidentId }, select: { flags: true } });
  const marked = withDomesticFlag(flags);
  if (marked !== flags) await db.incident.update({ where: { id: incidentId }, data: { flags: marked } });
  const lowered = await enforceDomesticPrecision(db, incidentId);
  return lowered || marked !== flags;
}

/** Uma ocorrência gravada, com as suas fontes, nos termos da avaliação. */
export function assessmentInput(incident: Incident, references: IncidentReference[]): Omit<AssessInput, "now"> {
  return {
    primary: { sourceTier: incident.sourceTier, independenceKey: incident.independenceKey, engagement: incident.engagement, removed: Boolean(incident.sourceRemovedAt) },
    references: references.map((item) => ({
      sourceTier: item.sourceTier,
      independenceKey: item.independenceKey,
      engagement: item.engagement,
      removed: Boolean(item.removedAt),
      agreement: item.agreement,
      duplicate: Boolean(item.duplicateOfUrl),
      retrievalDate: item.retrievalDate,
    })),
    category: incident.category,
    phase: incident.phase,
    flags: decodeFlags(incident.flags),
    doubts: decodeList("doubts", incident.doubts),
    firstReportedAt: incident.firstReportedAt,
    sourceChanged: incident.sourceChanged,
  };
}

/** A publicação original foi apagada: a ocorrência ou a fonte adicional ficam marcadas; a reconciliação decide o resto. */
export async function applyIncidentRemoval(context: ApplyContext, removal: IncidentRemoval): Promise<UpdateStatus> {
  const { db, now } = context;
  const incident = await db.incident.findUnique({ where: { key: removal.sourceUrl } });
  if (incident) {
    // Um registo à mão só é removido pelo próprio registo à mão.
    if (incident.sourceRemovedAt || (incident.sourceId === CURATED_INCIDENTS && context.sourceId !== CURATED_INCIDENTS)) return "UNCHANGED";
    await db.incident.update({ where: { id: incident.id }, data: { sourceRemovedAt: now, lastCheckedAt: now, updateStatus: "UPDATED" } });
    await logIncident(context, "ATUALIZADO", incident.key, "a publicação original foi removida");
    return "UPDATED";
  }
  const reference = await db.incidentReference.findFirst({ where: { url: removal.sourceUrl, removedAt: null } });
  if (!reference) return "UNCHANGED";
  await db.incidentReference.update({ where: { id: reference.id }, data: { removedAt: now, retrievalDate: now } });
  await logIncident(context, "ATUALIZADO", removal.sourceUrl, "a publicação foi removida pela fonte");
  return "UPDATED";
}

/** Um relato é a primeira fonte de uma ocorrência, ou mais uma fonte de uma ocorrência que já existe. */
export async function applyIncident(context: ApplyContext, record: IncidentRecord): Promise<UpdateStatus> {
  const { db, sourceId, now } = context;
  const start = record.incidentStart;

  // 1. A mesma publicação como primeira fonte.
  const existing = await db.incident.findUnique({ where: { key: record.sourceUrl } });
  if (existing) return updatePrimary(context, existing, record);

  // 2. A mesma publicação como fonte adicional.
  const reference = await db.incidentReference.findFirst({ where: { url: record.sourceUrl } });
  if (reference) {
    const data = { linkPublic: record.linkPublic, engagement: record.engagement, retrievalDate: now, removedAt: null };
    const changed = data.linkPublic !== reference.linkPublic || data.engagement !== reference.engagement || reference.removedAt !== null;
    await db.incidentReference.update({ where: { id: reference.id }, data });
    // A publicação pode ter mudado e passar a indicar violência doméstica: a ocorrência fica a sabê-lo.
    const lowered = isDomesticViolence(record) && (await markDomestic(db, reference.incidentId));
    return changed || lowered ? "UPDATED" : "UNCHANGED";
  }

  // 3. Outra fonte sobre uma ocorrência já registada.
  const candidates = await db.incident.findMany({
    where: { archivedAt: null, incidentStart: { gte: new Date(start.getTime() - 2 * DAY_MS), lte: new Date(start.getTime() + 2 * DAY_MS) } },
    include: { references: true },
  });
  const explicit = record.incidentKey ? candidates.find((item) => item.key === record.incidentKey) : undefined;
  const match = explicit
    ? { candidate: explicit, agreement: record.agreement ?? "CORROBORA", reason: "ligada à mão" }
    : matchClaim({ ...placeFields(record), category: record.category, incidentStart: start, hasTime: record.hasTime, titleFingerprint: record.titleFingerprint, denies: record.denies }, candidates);

  if (match) {
    const incident = match.candidate;
    const duplicateOf = findDuplicateOf(record, incident, incident.references);
    await db.incidentReference.create({
      data: {
        incidentId: incident.id,
        sourceName: record.sourceName,
        sourceTier: record.sourceTier,
        url: record.sourceUrl,
        independenceKey: record.independenceKey,
        author: record.author,
        articleCategory: record.articleCategory ?? null,
        publicationDate: record.publishedAt,
        claim: record.claim,
        agreement: match.agreement,
        duplicateOfUrl: duplicateOf,
        titleFingerprint: record.titleFingerprint,
        linkPublic: record.linkPublic,
        engagement: record.engagement,
        sourceId,
        retrievalDate: now,
      },
    });
    // Só autoridades e imprensa podem tornar a localização ou a hora mais precisas.
    if (match.agreement === "ACRESCENTA" && !isUnofficial(record.sourceTier)) {
      // Em violência doméstica, de um lado ou do outro, o lugar não é refinado; a hora pode ser.
      const domestic = isDomesticViolence(record) || isDomesticIncident(incident, incident.references);
      const refinedPlace = domestic ? {} : { ...placeFields(record), geographicArea: record.placeName, summary: neutralSummary(incident.category, record) };
      await db.incident.update({ where: { id: incident.id }, data: { ...refinedPlace, hasTime: record.hasTime || incident.hasTime, incidentStart: record.hasTime ? start : incident.incidentStart } });
    }
    if (isDomesticViolence(record)) await markDomestic(db, incident.id);
    else await enforceDomesticPrecision(db, incident.id);
    if (duplicateOf) await logIncident(context, "DUPLICADO", record.sourceUrl, `repete ${duplicateOf}: não conta como fonte independente`, incident.key);
    else await logIncident(context, "ATUALIZADO", incident.key, `nova fonte (${record.sourceName}): ${match.agreement.toLowerCase()}, ${match.reason}`, record.sourceUrl);
    return "UPDATED";
  }

  // 4. Uma ocorrência nova: grava os factos e avalia-os com as mesmas regras da reconciliação.
  const facts = {
    key: record.sourceUrl,
    category: record.category,
    tags: encodeList("tags", record.tags),
    summary: record.summary,
    titleFingerprint: record.titleFingerprint,
    textFingerprint: record.textFingerprint,
    sourceName: record.sourceName,
    sourceTier: record.sourceTier,
    independenceKey: record.independenceKey,
    author: record.author,
    articleCategory: record.articleCategory,
    sourceLinkPublic: record.linkPublic,
    sourceLinkNote: record.linkNote,
    incidentStart: start,
    incidentEnd: record.incidentEnd,
    hasTime: record.hasTime,
    phase: record.phase,
    flags: encodeList("flags", record.flags),
    doubts: encodeList("doubts", record.doubts),
    engagement: record.engagement,
    firstReportedAt: record.publishedAt,
    lastCheckedAt: now,
    ...placeFields(record),
    sourceUrl: record.sourceUrl,
    publicationDate: record.publishedAt,
    retrievalDate: now,
    geographicArea: record.placeName,
    dataPeriod: start.toISOString().slice(0, 10),
    sourceId,
  };
  const assessment = assessIncident({
    primary: { sourceTier: record.sourceTier, independenceKey: record.independenceKey, engagement: record.engagement, removed: false },
    references: [],
    category: record.category,
    phase: record.phase,
    flags: record.flags,
    doubts: record.doubts,
    firstReportedAt: record.publishedAt,
    sourceChanged: false,
    now,
  });
  await db.incident.create({ data: { ...facts, ...persisted(assessment), contentHash: hashOf(facts), updateStatus: "NEW" } });
  await logIncident(context, "NOVO", record.sourceUrl, assessment.heldForReview ? `retida para revisão: ${assessment.reviewReasons.join("; ")}` : `publicada como ${assessment.verificationStatus.toLowerCase()}`);
  return "NEW";
}

/** Os campos da avaliação, como ficam gravados. */
const persisted = (assessment: ReturnType<typeof assessIncident>) => ({
  verificationStatus: assessment.verificationStatus,
  hasConflict: assessment.hasConflict,
  reviewStatus: assessment.reviewStatus,
  reviewReasons: encodeList("reviewReasons", assessment.reviewReasons),
  heldForReview: assessment.heldForReview,
  archiveReason: assessment.archiveReason,
});

const hashOf = (data: { category: string; tags: string; summary: string; incidentStart: Date; phase: string | null; placeName: string; precision: string; sourceLinkPublic: boolean }) =>
  sha256(JSON.stringify([data.category, data.tags, data.summary, data.incidentStart, data.phase, data.placeName, data.precision, data.sourceLinkPublic]));

async function updatePrimary(context: ApplyContext, existing: Incident, record: IncidentRecord): Promise<UpdateStatus> {
  const { db, sourceId, now } = context;
  if (existing.sourceId === CURATED_INCIDENTS && sourceId !== CURATED_INCIDENTS) {
    await db.incident.update({ where: { id: existing.id }, data: { lastCheckedAt: now } });
    return "UNCHANGED";
  }
  // Uma publicação não oficial editada a fundo deixa de ser a mesma afirmação.
  const changed = isUnofficial(existing.sourceTier) && existing.textFingerprint !== "" && fingerprintSimilarity(existing.textFingerprint, record.textFingerprint) < SUBSTANTIAL_CHANGE;
  // Um caso de violência doméstica continua a sê-lo, e na freguesia, mesmo que a publicação mude.
  const references = await db.incidentReference.findMany({ where: { incidentId: existing.id } });
  const domestic = isDomesticIncident(existing, references);
  const coarse = domestic ? coarserPlace(record) : null;
  const place: IncidentPlace = coarse ?? record;
  const flags = encodeList("flags", record.flags);
  const data = {
    category: record.category,
    tags: encodeList("tags", record.tags),
    summary: coarse ? neutralSummary(record.category, coarse) : record.summary,
    incidentStart: record.incidentStart,
    hasTime: record.hasTime,
    phase: record.phase,
    sourceLinkPublic: record.linkPublic,
    sourceLinkNote: record.linkNote,
    engagement: record.engagement,
    flags: domestic ? withDomesticFlag(flags) : flags,
    doubts: encodeList("doubts", record.doubts),
    ...placeFields(place),
    geographicArea: place.placeName,
  };
  const contentHash = hashOf(data);
  if (contentHash === existing.contentHash && !changed) {
    await db.incident.update({ where: { id: existing.id }, data: { lastCheckedAt: now, retrievalDate: now, engagement: record.engagement, updateStatus: "UNCHANGED" } });
    return "UNCHANGED";
  }
  await db.incident.update({
    where: { id: existing.id },
    data: { ...data, textFingerprint: record.textFingerprint, sourceChanged: existing.sourceChanged || changed, contentHash, lastCheckedAt: now, retrievalDate: now, updateStatus: "UPDATED" },
  });
  await logIncident(context, "ATUALIZADO", existing.key, changed ? "a publicação original mudou de forma substancial" : "dados atualizados pela fonte");
  return "UPDATED";
}

/** Mesma conta, mesma agência ou cópia quase igual de outra publicação não oficial. */
function findDuplicateOf(record: IncidentRecord, incident: Incident, references: IncidentReference[]): string | null {
  const published = record.publishedAt;
  const others = [
    { url: incident.key, independenceKey: incident.independenceKey, titleFingerprint: incident.titleFingerprint, publicationDate: incident.publicationDate, sourceTier: incident.sourceTier },
    ...references.filter((item) => !item.duplicateOfUrl).map((item) => ({ url: item.url, independenceKey: item.independenceKey, titleFingerprint: item.titleFingerprint, publicationDate: item.publicationDate, sourceTier: item.sourceTier })),
  ];
  const same = others.find((item) => item.independenceKey === record.independenceKey);
  if (same) return same.url;
  const copy = others.find((item) => isNearDuplicate(item, { titleFingerprint: record.titleFingerprint, publicationDate: published, sourceTier: record.sourceTier }));
  return copy?.url ?? null;
}

// ---------- Reconciliação: estado, revisão e arquivo ----------

export type ReviewDecision = { key: string; decision: "publicar" | "manter" | "arquivar"; note?: string };

export function readReviewDecisions(file = path.join(process.cwd(), "prisma", "data", "revisoes-ocorrencias.json")): Map<string, ReviewDecision> {
  if (!existsSync(file)) return new Map();
  const items = JSON.parse(readFileSync(file, "utf8")) as ReviewDecision[];
  return new Map(items.map((item) => [item.key, item]));
}

/**
 * Recalcula o estado de cada ocorrência recente a partir das suas fontes, atualiza a fila de revisão
 * e arquiva o que deixou de se sustentar. Corre no fim de cada recolha.
 */
export async function reconcileIncidents(
  db: PrismaClient,
  { now, runStartedAt, thresholds = thresholdsFromEnv(), decisions = readReviewDecisions() }: { now: Date; runStartedAt: Date; thresholds?: Thresholds; decisions?: Map<string, ReviewDecision> },
): Promise<{ updated: number; archived: number; pending: number }> {
  const context = { db, sourceId: "revisao", now };
  // Sem filtro de data nem de arquivo: as ocorrências antigas continuam na lista e no CSV.
  const precise = await db.incident.findMany({ where: { precision: { in: ["LOCALIDADE", "AREA_PUBLICA", "ZONA_APROXIMADA"] } }, select: { id: true, key: true } });
  for (const { id, key } of precise) {
    if (await enforceDomesticPrecision(db, id)) await logIncident(context, "ATUALIZADO", key, "lugar reduzido à freguesia: violência doméstica");
  }
  const incidents = await db.incident.findMany({
    where: { archivedAt: null, incidentStart: { gte: new Date(now.getTime() - (WINDOW_DAYS + 1) * DAY_MS) } },
    include: { references: true },
  });
  let updated = 0;
  let archived = 0;
  let pending = 0;
  for (const incident of incidents) {
    const assessment = assessIncident({ ...assessmentInput(incident, incident.references), now, runStartedAt, decision: decisions.get(incident.key), thresholds });
    const next = persisted(assessment);
    if (next.reviewStatus === "PENDENTE") pending += 1;
    const same =
      next.verificationStatus === incident.verificationStatus &&
      next.hasConflict === incident.hasConflict &&
      next.reviewStatus === incident.reviewStatus &&
      next.reviewReasons === incident.reviewReasons &&
      next.heldForReview === incident.heldForReview &&
      !next.archiveReason;
    if (same) continue;
    await db.incident.update({ where: { id: incident.id }, data: { ...next, archivedAt: next.archiveReason ? now : null, lastCheckedAt: now, updateStatus: "UPDATED" } });
    updated += 1;
    if (next.archiveReason) {
      archived += 1;
      await logIncident(context, "ARQUIVADO", incident.key, next.archiveReason);
    } else if (next.verificationStatus !== incident.verificationStatus) {
      await logIncident(context, "ATUALIZADO", incident.key, `estado: ${incident.verificationStatus.toLowerCase()} → ${next.verificationStatus.toLowerCase()}`);
    }
    if (next.reviewStatus === "PENDENTE" && next.reviewReasons !== incident.reviewReasons) await logIncident(context, "REVISAO", incident.key, next.reviewReasons || "retida até revisão");
  }
  return { updated, archived, pending };
}
