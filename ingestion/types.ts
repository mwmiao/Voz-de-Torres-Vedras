import type {
  Agreement,
  AlertSeverity,
  AlertType,
  Body,
  BudgetKind,
  GeographicAreaType,
  GeoPrecision,
  IncidentCategory,
  IncidentPhase,
  NewsTopic,
  SourceTier,
  SourceType,
  UpdateCategory,
} from "@prisma/client";
import type { NormalizedContract } from "@/lib/import/base";
import type { IncidentFlag } from "@/lib/incidents";

export type DocumentRecord = {
  kind: "document";
  url: string;
  title: string;
  publisher: string;
  docType: SourceType;
  category: UpdateCategory;
  publishedAt?: Date | null;
  data?: Record<string, unknown>;
};

export type ContractRecord = { kind: "contract" } & NormalizedContract;

export type ModificationRecord = {
  kind: "modification";
  baseId: string;
  date: Date | null;
  actType: string | null;
  grounds: string | null;
  newPriceEur: number | null;
  newDurationDays: number | null;
  publishedAt: Date | null;
  sourceUrl: string;
};

export type MeetingRecord = {
  kind: "meeting";
  body: Body;
  date: Date;
  hasTime: boolean;
  title: string;
  location: string | null;
  sourceUrl: string;
};

export type OfficialRecord = {
  kind: "official";
  name: string;
  role: string;
  party: string | null;
  portfolios: string[];
  sourceUrl: string;
};

export type FinanceRecord = {
  kind: "finance";
  year: number;
  budgetKind: BudgetKind;
  label: string;
  amountEur: number;
  asOf: Date;
  sourceUrl: string;
};

export type AlertRecord = {
  kind: "alert";
  key: string;
  title: string;
  type: AlertType;
  severity: AlertSeverity;
  description: string;
  startsAt: Date | null;
  endsAt: Date | null;
  hasOfficialEnd: boolean;
  hasTime: boolean;
  area: string;
  areaType: GeographicAreaType;
  publishedAt: Date | null;
  sourceUrl: string;
};

export type CrimeRecordInput = {
  kind: "crime";
  categoryCode: string;
  year: number;
  count: number | null;
  confidential: boolean;
  officialRate: number | null;
  sourceUrl: string;
  publishedAt: Date | null;
};

export type PopulationRecord = { kind: "population"; year: number; population: number; sourceUrl: string; publishedAt: Date | null };

/** Lugar aproximado de uma ocorrência: nunca uma morada. */
export type IncidentPlace = {
  /** Slug da freguesia, ou CONCELHO quando a fonte só indica o concelho. */
  freguesiaSlug: string;
  placeName: string;
  precision: GeoPrecision;
  latitude: number;
  longitude: number;
  /** Raio da zona aproximada, em metros. Nulo ao nível da freguesia e do concelho. */
  radiusM: number | null;
};

/** Relato completo de uma fonte, pronto a gravar: todos os campos já foram verificados na montagem. */
export type IncidentRecord = IncidentPlace & {
  kind: "incident";
  /** URL canónico da notícia, comunicado ou publicação. */
  sourceUrl: string;
  sourceName: string;
  sourceTier: SourceTier;
  independenceKey: string;
  author: string | null;
  articleCategory: string | null;
  publishedAt: Date;
  incidentStart: Date;
  incidentEnd: Date | null;
  hasTime: boolean;
  category: IncidentCategory;
  tags: string[];
  summary: string;
  /** Afirmação estruturada, sem texto original. */
  claim: string;
  titleFingerprint: string;
  textFingerprint: string;
  phase: IncidentPhase | null;
  denies: boolean;
  flags: IncidentFlag[];
  /** Dúvidas que impedem a publicação até revisão, como várias freguesias. */
  doubts: string[];
  linkPublic: boolean;
  linkNote: string | null;
  engagement: number;
  /** Ligação explícita a uma ocorrência existente, nos registos à mão. */
  incidentKey?: string;
  agreement?: Agreement;
};

/** A publicação original foi apagada: só a ligação interessa. */
export type IncidentRemoval = { kind: "incident-removed"; sourceUrl: string };

/** Artigo lido e recusado: fica só no registo de auditoria. */
export type IncidentRejection = { kind: "incident-rejected"; sourceUrl: string; reason: string };

/** Notícia recente para a página inicial: só título e ligação, nunca o texto. É apagada ao fim de pouco tempo. */
export type NewsRecord = {
  kind: "news";
  sourceUrl: string;
  title: string;
  sourceName: string;
  sourceId: string;
  topic: NewsTopic;
  publishedAt: Date;
};

/** Artigos do feed que não cumprem as regras: os que estiverem guardados são retirados. */
export type NewsDropped = { kind: "news-dropped"; sourceUrls: string[] };

export type IngestRecord =
  | DocumentRecord
  | ContractRecord
  | ModificationRecord
  | MeetingRecord
  | OfficialRecord
  | FinanceRecord
  | AlertRecord
  | CrimeRecordInput
  | PopulationRecord
  | IncidentRecord
  | IncidentRemoval
  | IncidentRejection
  | NewsRecord
  | NewsDropped;

export class StructureError extends Error {
  constructor(message: string) {
    super(`Estrutura da fonte alterada: ${message}`);
    this.name = "StructureError";
  }
}

/** Resultado de uma recolha. `unchanged` indica que a origem não publicou nada de novo. */
/** Contagens de uma recolha, para o diagnóstico: itens lidos na origem e itens passados ao parser. */
export type CollectStats = {
  found: number;
  considered: number;
  /** Data do artigo mais recente que a origem listou, mesmo fora da janela de recolha. */
  newestAt?: Date;
};

export type Collected = { unchanged: true } | { unchanged?: false; records: IngestRecord[]; revision?: string; complete?: boolean; stats?: CollectStats; /** Problema a mostrar no estado das fontes, sem recusar registos. */ warning?: string };
