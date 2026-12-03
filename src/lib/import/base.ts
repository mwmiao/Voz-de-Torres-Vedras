/** Normalização do conjunto de dados do Portal BASE publicado pelo IMPIC em dados.gov.pt. */
import { AWARDING_ENTITIES } from "../entities";

export const BASE_DATASET_URL =
  "https://dados.gov.pt/pt/datasets/contratos-publicos-portal-base-impic-contratos-de-2012-a-2026/";

export type BaseRecord = {
  idcontrato: string | number;
  tipoContrato?: string[] | null;
  tipoprocedimento?: string | null;
  objectoContrato?: string | null;
  adjudicante?: BaseEntity[] | null;
  adjudicatarios?: BaseEntity[] | null;
  dataPublicacao?: string | null;
  dataCelebracaoContrato?: string | null;
  precoContratual?: number | string | null;
  /** Formato antigo: «código - designação». */
  cpv?: string[] | null;
  /** Formato novo. */
  CPV?: { cpvID?: string | null; cpvdescricao?: string | null; CPVObjeto?: string | null }[] | null;
  prazoExecucao?: number | string | null;
};

/** O conjunto de dados já descreveu uma entidade como texto «NIF - Nome» e como objeto. */
type BaseEntity = string | { nifEntContrato?: string | null; descEntContrato?: string | null };

export type NormalizedContract = {
  baseId: string;
  title: string;
  awardingBody: string;
  awardingNif: string;
  supplierName: string;
  supplierNif: string | null;
  supplierIsPerson: boolean;
  procedureType: string;
  contractType: string | null;
  cpvCode: string | null;
  cpvLabel: string | null;
  priceEur: number;
  signedAt: Date | null;
  publishedAt: Date | null;
  durationDays: number | null;
  sourceUrl: string;
};

/** O conjunto de dados traz entidades HTML e aspas e travessões Windows-1252 como caracteres de controlo. */
function decodeEntities(text: string): string {
  return text
    .replaceAll("&amp;amp;", "&")
    .replaceAll("&amp;", "&")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replace(/[\u0091\u0092]/g, "'")
    .replace(/[\u0093\u0094]/g, '"')
    .replace(/[\u0096\u0097]/g, "–")
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/g, " ");
}

const entityName = (name: string) => decodeEntities(name.trim().replace(/\s+/g, " "));

/** Entradas no formato "NIF - Nome", ou já separadas num objeto. */
function splitEntity(entry: BaseEntity): { nif: string; name: string } {
  if (typeof entry !== "string") return { nif: entry.nifEntContrato?.trim() ?? "", name: entityName(entry.descEntContrato ?? "") };
  const index = entry.indexOf(" - ");
  if (index < 0) return { nif: "", name: entityName(entry) };
  return { nif: entry.slice(0, index).trim(), name: entityName(entry.slice(index + 3)) };
}

/** Código e designação da categoria principal. */
function mainCpv(record: BaseRecord): { code: string; label: string } | null {
  const item = record.CPV?.find((entry) => entry.CPVObjeto === "Principal") ?? record.CPV?.[0];
  if (item?.cpvID) return { code: item.cpvID.trim(), label: entityName(item.cpvdescricao ?? "") };
  if (!record.cpv?.[0]) return null;
  const { nif, name } = splitEntity(record.cpv[0]);
  return { code: nif, label: name };
}

/** Datas em dd/mm/aaaa ou aaaa-mm-dd: o conjunto de dados já usou os dois formatos. */
export function parseDate(value: string | null | undefined): Date | null {
  const text = value?.trim() ?? "";
  const slashed = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text);
  const iso = /^(\d{4})-(\d{2})-(\d{2})(?:[T ]|$)/.exec(text);
  const parts = slashed ? [slashed[3], slashed[2], slashed[1]] : iso ? [iso[1], iso[2], iso[3]] : null;
  if (!parts) return null;
  const [year, month, day] = parts.map(Number);
  return new Date(Date.UTC(year, month - 1, day, 12));
}

/** NIF iniciado por 1, 2 ou 3 identifica uma pessoa singular. */
export function isPersonNif(nif: string): boolean {
  return /^[123]\d{8}$/.test(nif);
}

export const PERSON_SUPPLIER_LABEL = "Pessoa singular (consultar no Portal BASE)";

const LEGAL_ENTITY = /\b(lda|l\.da|ld\.ª|limitada|s\.?a\.?|unipessoal|sociedade|associa[çc][ãa]o|gmbh|ltd|inc|s\.?l\.?|crl|cooperativa|funda[çc][ãa]o|instituto|universidade|companhia|empresa|grupo|centro|clube|uni[ãa]o|junta|comunidade|munic[íi]pio|c[âa]mara|freguesia|f[áa]brica|igreja|servi[çc]os|ag[êe]ncia|portugal|ipss)\b/i;

/** O IMPIC mascara o NIF das pessoas singulares com «-». Sem NIF, só um nome de empresa fica publicado. */
export function isPersonSupplier(nif: string | null, name: string): boolean {
  if (nif && isPersonNif(nif)) return true;
  return !/^\d/.test(nif ?? "") && !LEGAL_ENTITY.test(name);
}

export function baseContractUrl(id: string): string {
  return `https://www.base.gov.pt/Base4/pt/detalhe/?type=contratos&id=${id}`;
}

export function normalizeBaseRecord(record: BaseRecord): NormalizedContract | null {
  const awarding = splitEntity(record.adjudicante?.[0] ?? "");
  const entity = AWARDING_ENTITIES.find((item) => item.nif === awarding.nif);
  if (!entity) return null;

  const suppliers = (record.adjudicatarios ?? []).map(splitEntity);
  const hasPerson = suppliers.some((supplier) => isPersonSupplier(supplier.nif, supplier.name));
  const price = Number(record.precoContratual);
  const baseId = String(record.idcontrato);
  if (!baseId || !Number.isFinite(price)) return null;

  const cpv = mainCpv(record);
  const duration = Number(record.prazoExecucao);

  return {
    baseId,
    title: decodeEntities(record.objectoContrato ?? "Sem designação").trim(),
    awardingBody: entity.name,
    awardingNif: entity.nif,
    supplierName: hasPerson
      ? PERSON_SUPPLIER_LABEL
      : suppliers.map((supplier) => supplier.name).join("; ") || "Não indicado",
    supplierNif: hasPerson ? null : (suppliers[0]?.nif ?? null),
    supplierIsPerson: hasPerson,
    procedureType: decodeEntities(record.tipoprocedimento ?? "Não indicado"),
    contractType: record.tipoContrato?.[0] ?? null,
    cpvCode: cpv?.code ?? null,
    cpvLabel: cpv?.label ?? null,
    priceEur: price,
    signedAt: parseDate(record.dataCelebracaoContrato),
    publishedAt: parseDate(record.dataPublicacao),
    durationDays: Number.isFinite(duration) && duration > 0 ? Math.round(duration) : null,
    sourceUrl: baseContractUrl(baseId),
  };
}
