/**
 * Resumos simples, gerados por regras a partir de campos oficiais. Não há modelos de linguagem
 * nem leitura de PDF: cada frase vem de um campo do registo, ou é uma definição genérica.
 *
 * - `simple` só contém factos do registo.
 * - `meaning` é contexto geral escrito pela plataforma, nunca uma conclusão sobre o caso.
 * - Títulos que não se percebem sozinhos ficam sem resumo.
 */

import type { Contract, Decision, Meeting, Outcome, Source } from "@prisma/client";
import { BODY_LABEL, formatDate, formatEur, OUTCOME_LABEL, voteSummary } from "./format";
import { tookPlace } from "./meetings";

export const SUMMARY_UNAVAILABLE = "Resumo não disponível. Consulte o documento oficial.";

export const SUMMARY_TYPE_LABEL: Record<string, string> = {
  reuniao: "Reunião",
  decisao: "Decisão",
  contrato: "Contrato",
  regulamento: "Regulamento",
  orcamento: "Orçamento",
  documento: "Documento",
  procedimento: "Concurso",
};

export type SummaryDraft = {
  entityType: string;
  entityKey: string;
  title: string;
  available: boolean;
  simple: string | null;
  meaning: string | null;
  decidedBy: string;
  status: string;
  date: Date | null;
  href: string | null;
  sourceUrl: string;
};

const CONTEXT_RULES: [RegExp, string][] = [
  [/\bimi\b/i, "O IMI é o imposto anual pago pelos proprietários de imóveis, e parte das regras é definida por cada município."],
  [/\birs\b/i, "Os municípios podem ficar com uma parte do IRS dos seus residentes ou devolvê-la aos contribuintes."],
  [/derrama/i, "A derrama é um imposto municipal sobre o lucro das empresas."],
  [/direitos de passagem/i, "Esta taxa incide sobre a faturação dos serviços de comunicações eletrónicas e pode ser refletida na fatura dos clientes."],
  [/documentos previsionais|or[çc]amento/i, "O orçamento define quanto o Município prevê receber e gastar durante o ano."],
  [/empr[ée]stimo/i, "Um empréstimo é dinheiro que o Município recebe e terá de devolver com juros, nos prazos contratados."],
  [/regulamento/i, "Um regulamento define regras aplicáveis no concelho. O texto oficial indica a quem se aplica e desde quando."],
  [/recomenda[çc][ãa]o|mo[çc][ãa]o|sauda[çc][ãa]o|voto de/i, "Uma moção ou recomendação exprime uma posição ou um pedido do órgão. Por si só, não altera regras nem orçamentos."],
];

const PROCEDURE_RULES: [RegExp, string][] = [
  [/concurso p[úu]blico/i, "Num concurso público, qualquer interessado que cumpra os requisitos pode apresentar proposta."],
  [/concurso limitado/i, "Num concurso limitado, só os candidatos qualificados numa primeira fase apresentam proposta."],
  [/consulta pr[ée]via/i, "Na consulta prévia, a entidade convida diretamente várias entidades a apresentar proposta."],
  [/ajuste direto/i, "No ajuste direto, a entidade convida diretamente um fornecedor, dentro dos limites previstos na lei."],
  [/acordo-quadro/i, "Este contrato decorre de um acordo-quadro, que fixa condições prévias para compras futuras."],
];

/** Nomes que pedem sujeito e verbo no plural. */
const isPlural = (name: string) => /^(SMAS|Servi[çc]os)/i.test(name);

/** "O Município de...", "Os SMAS..." em vez de um genérico "a entidade". */
function subject(name: string): string {
  if (/^Munic[íi]pio/i.test(name)) return `O ${name}`;
  if (isPlural(name)) return `Os ${name}`;
  if (/^(C[âa]mara|Assembleia|Uni[ãa]o|Freguesia)/i.test(name)) return `A ${name}`;
  return `A entidade ${name}`;
}

const published = (name: string) => `${subject(name)} ${isPlural(name) ? "publicaram" : "publicou"} este documento`;

const firstMatch = (rules: [RegExp, string][], text: string) => rules.find(([pattern]) => pattern.test(text))?.[1] ?? null;

const stripDot = (text: string) => text.trim().replace(/[.;:]+$/, "");

/** Sem isto, resumir-se-iam nomes de ficheiro como "AM2021_EDITAL 13". */
export function isClearTitle(title: string): boolean {
  if (/_|^Documento da Assembleia|\.pdf$/i.test(title)) return false;
  const words = title.match(/\p{L}{3,}/gu) ?? [];
  return words.length >= 4;
}

const OUTCOME_PHRASE: Record<Outcome, string | null> = {
  APROVADO: "aprovou este ponto",
  REPROVADO: "rejeitou este ponto",
  ADIADO: "adiou este ponto",
  RETIRADO: "retirou este ponto da discussão",
  TOMADA_CONHECIMENTO: "tomou conhecimento deste ponto",
  REMETIDO: "remeteu este ponto a comissão",
  POR_PUBLICAR: null,
};

type DecisionInput = Pick<Decision, "slug" | "title" | "outcome" | "voteMode" | "votesFor" | "votesAgainst" | "abstentions" | "proposalRef"> & {
  meeting: Pick<Meeting, "slug" | "body" | "date">;
  sources: Pick<Source, "url" | "official">[];
};

export function summarizeDecision(decision: DecisionInput): SummaryDraft | null {
  const sourceUrl = decision.sources.find((source) => source.official)?.url;
  if (!sourceUrl) return null;
  const body = BODY_LABEL[decision.meeting.body];
  const date = formatDate(decision.meeting.date);
  const title = stripDot(decision.title);
  const phrase = OUTCOME_PHRASE[decision.outcome];
  const sentences = phrase
    ? [`A ${body.replace("Executivo Municipal", "Câmara Municipal")} ${phrase} a ${date}.`]
    : ["Resultado ainda não conhecido: a deliberação ainda não está publicada.", `O ponto esteve em apreciação a ${date} (${body}).`];
  if (["APROVADO", "REPROVADO"].includes(decision.outcome)) sentences.push(`Votação: ${voteSummary(decision)}.`);
  if (decision.proposalRef) sentences.push(`Referência da proposta: ${decision.proposalRef}.`);
  return {
    entityType: "decisao",
    entityKey: decision.slug,
    title,
    available: true,
    simple: sentences.join(" "),
    meaning: firstMatch(CONTEXT_RULES, decision.title),
    decidedBy: body,
    status: OUTCOME_LABEL[decision.outcome],
    date: decision.meeting.date,
    href: `/reunioes/${decision.meeting.slug}`,
    sourceUrl,
  };
}

type MeetingInput = Pick<Meeting, "slug" | "body" | "date" | "title" | "location" | "status"> & {
  decisions: Pick<Decision, "outcome">[];
  sources: Pick<Source, "url" | "official" | "type" | "title">[];
};

export function summarizeMeeting(meeting: MeetingInput, now: Date): SummaryDraft | null {
  const sourceUrl = meeting.sources.find((source) => source.official)?.url;
  if (!sourceUrl) return null;
  const body = BODY_LABEL[meeting.body];
  const date = formatDate(meeting.date);
  const place = meeting.location ? `, em ${meeting.location}` : "";
  const future = meeting.date > now;
  const held = !future && tookPlace(meeting);
  const article = meeting.body === "ASSEMBLEIA_MUNICIPAL" ? "A" : "O";
  const n = meeting.decisions.length;
  const points = n === 1 ? "1 ponto registado" : `${n} pontos registados`;
  const count = (outcome: Outcome) => meeting.decisions.filter((decision) => decision.outcome === outcome).length;
  const sentences: string[] = [];
  if (future) {
    sentences.push(`Reunião convocada para ${date}${place}.`);
    if (n > 0) sentences.push(`${points}.`);
  } else {
    if (n > 0) {
      const approved = count("APROVADO");
      const rejected = count("REPROVADO");
      const pending = count("POR_PUBLICAR");
      sentences.push(`${points}: ${approved} ${approved === 1 ? "aprovado" : "aprovados"}, ${rejected} ${rejected === 1 ? "rejeitado" : "rejeitados"}${pending ? `, ${pending} a aguardar publicação` : ""}.`);
    }
    if (held) sentences.push(`${article} ${body} reuniu a ${date}${place}.`);
    else sentences.push(`Reunião convocada para ${date}${place}.`, "O site ainda não tem ata, gravação ou deliberações que mostrem que se realizou.");
  }
  if (n === 0) sentences.push("Os pontos desta reunião não estão transcritos aqui: a lista consta do documento oficial.");
  return {
    entityType: "reuniao",
    entityKey: meeting.slug,
    title: meeting.title,
    available: true,
    simple: sentences.join(" "),
    meaning: null,
    decidedBy: body,
    status: held ? "Realizada" : "Convocada",
    date: meeting.date,
    href: `/reunioes/${meeting.slug}`,
    sourceUrl,
  };
}

type ContractInput = Pick<Contract, "baseId" | "title" | "awardingBody" | "supplierName" | "supplierIsPerson" | "procedureType" | "priceEur" | "signedAt" | "durationDays"> & {
  sources: Pick<Source, "url" | "official">[];
};

export function summarizeContract(contract: ContractInput): SummaryDraft | null {
  const sourceUrl = contract.sources.find((source) => source.official)?.url;
  if (!sourceUrl) return null;
  const title = stripDot(contract.title);
  const supplier = contract.supplierIsPerson ? "uma pessoa singular, identificada no Portal BASE" : contract.supplierName.trim();
  const when = contract.signedAt ? ` a ${formatDate(contract.signedAt)}` : "";
  const sentences = [
    `Contrato de ${formatEur(contract.priceEur)} com ${supplier}${supplier.endsWith(".") ? "" : "."}`,
    `${subject(contract.awardingBody)} ${isPlural(contract.awardingBody) ? "celebraram-no" : "celebrou-o"}${when}.`,
    `Tipo de procedimento: ${contract.procedureType}${contract.durationDays ? `, com prazo de ${contract.durationDays} dias` : ""}.`,
  ];
  return {
    entityType: "contrato",
    entityKey: contract.baseId,
    title,
    available: isClearTitle(contract.title),
    simple: isClearTitle(contract.title) ? sentences.join(" ") : null,
    meaning: isClearTitle(contract.title) ? firstMatch(PROCEDURE_RULES, contract.procedureType) : null,
    decidedBy: contract.awardingBody,
    status: "Celebrado",
    date: contract.signedAt,
    href: `/contratos?q=${encodeURIComponent(contract.title.slice(0, 40))}`,
    sourceUrl,
  };
}

type SourceInput = Pick<Source, "url" | "title" | "name" | "type" | "publishedAt" | "official" | "data">;

const dateClause = (date: Date | null) => (date ? `, com data de ${formatDate(date)}` : "");

const BUDGET_MEANING: [RegExp, string][] = [
  [/presta[çc][ãa]o de contas/i, "A prestação de contas mostra quanto foi efetivamente recebido e gasto no ano."],
  [/execu[çc][ãa]o/i, "Os mapas de execução comparam o que foi orçamentado com o que já foi recebido ou gasto."],
  [/revis[ãa]o|altera[çc][ãa]o/i, "Uma alteração ou revisão muda a distribuição das verbas previstas no orçamento."],
  [/or[çc]amento|gop|grandes op[çc][õo]es/i, "O orçamento define quanto o Município prevê receber e gastar durante o ano."],
];

export function summarizeSource(source: SourceInput): SummaryDraft | null {
  if (!source.official) return null;
  const base = { entityKey: source.url, title: source.title, decidedBy: source.name, date: source.publishedAt, href: null, sourceUrl: source.url };
  const unavailable = { available: false, simple: null, meaning: null };
  const data = (source.data ?? {}) as Record<string, unknown>;

  switch (source.type) {
    case "REGULAMENTO": {
      const clear = isClearTitle(source.title);
      return {
        ...base,
        entityType: "regulamento",
        status: "Publicado",
        ...(clear
          ? { available: true, simple: `${published(source.name)}${dateClause(source.publishedAt)}. O texto em vigor consta do documento oficial.`, meaning: "Um regulamento define regras aplicáveis no concelho. O texto oficial indica a quem se aplica e desde quando." }
          : unavailable),
      };
    }
    case "ORCAMENTO": {
      const section = typeof data.seccao === "string" ? data.seccao : null;
      const year = typeof data.ano === "string" ? data.ano : null;
      return {
        ...base,
        entityType: "orcamento",
        status: "Publicado",
        ...(section && year
          ? { available: true, simple: `Documento da secção ${section}, referente a ${year}. A Câmara Municipal publicou-o${dateClause(source.publishedAt)}. Os valores constam do documento oficial.`, meaning: firstMatch(BUDGET_MEANING, `${section} ${source.title}`) }
          : unavailable),
      };
    }
    case "CONCURSO": {
      const deadline = typeof data.dataLimite === "string" ? `Data-limite indicada: ${data.dataLimite}.` : "";
      const price = typeof data.precoBase === "number" ? `Preço base indicado: ${formatEur(data.precoBase)}.` : "";
      const simple = [deadline, price, `Procedimento publicado${dateClause(source.publishedAt)}.`].filter(Boolean).join(" ");
      const clear = isClearTitle(source.title.replace(/^Anúncio de procedimento:\s*/, ""));
      return {
        ...base,
        entityType: "procedimento",
        status: "Publicado",
        ...(clear ? { available: true, simple, meaning: "Um procedimento é a fase em que a entidade pública procura fornecedores, antes de celebrar um contrato." } : unavailable),
      };
    }
    case "ATA":
    case "MINUTA":
    case "EDITAL":
    case "DOCUMENTO_PDF": {
      const clear = isClearTitle(source.title);
      const meaning =
        source.type === "ATA" ? "Uma ata é o registo oficial do que foi discutido e votado numa reunião."
        : source.type === "MINUTA" ? "Uma ata em minuta é a versão aprovada no fim da reunião, antes da ata final."
        : source.type === "EDITAL" ? "Um edital é uma comunicação oficial afixada e publicada para conhecimento geral."
        : firstMatch(CONTEXT_RULES, source.title);
      return {
        ...base,
        entityType: "documento",
        status: "Publicado",
        ...(clear ? { available: true, simple: `${published(source.name)}${dateClause(source.publishedAt)}. O conteúdo completo consta do documento oficial.`, meaning } : unavailable),
      };
    }
    default:
      return null;
  }
}

