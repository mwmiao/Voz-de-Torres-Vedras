import type { Summary } from "@prisma/client";
import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Bars } from "@/components/Bars";
import { IncidentList } from "@/components/IncidentList";
import { StackedTable, type StackedColumn } from "@/components/StackedTable";
import { AlertCard, ScrollTable, SummaryBlock } from "@/components/civic";
import { KindLabel, pageSections } from "@/components/labels";
import { contractWhere } from "@/lib/filters";
import { formatEur, formatEurShort } from "@/lib/format";
import { noMarkerNote } from "@/lib/incident-format";
import { INCIDENT_CATEGORY_LABEL, VERIFICATION_LABEL, type PublicIncident } from "@/lib/incidents";
import { SUMMARY_UNAVAILABLE } from "@/lib/summaries";

describe("pageSections", () => {
  it("gera a navegação e os ids a partir das mesmas chaves", () => {
    const { nav, id } = pageSections({ lista: "Lista", totais: "Totais" });
    expect(nav).toEqual([{ href: "#lista", label: "Lista" }, { href: "#totais", label: "Totais" }]);
    expect(id).toEqual({ lista: "lista", totais: "totais" });
  });
});

describe("StackedTable", () => {
  type Row = { id: string; name: string; value: number };
  const columns: StackedColumn<Row>[] = [
    { label: "Nome", cell: (row) => row.name },
    { label: "Valor", right: true, gap: 2, className: "w-20", cell: (row) => row.value },
  ];
  const html = renderToStaticMarkup(
    createElement(StackedTable<Row>, { caption: "Legenda", rows: [{ id: "a", name: "Alfa", value: 1 }, { id: "b", name: "Beta", value: 2 }], rowKey: (row) => row.id, columns }),
  );

  it("cria cabeçalhos, legenda e uma linha por registo", () => {
    expect(html).toContain('<caption class="sr-only">Legenda</caption>');
    expect(html.match(/<th /g)).toHaveLength(2);
    expect(html.match(/<tbody>.*<\/tbody>/s)?.[0].match(/<tr /g)).toHaveLength(2);
    expect(html).toContain("Alfa");
    expect(html).toContain("Beta");
  });

  it("aplica alinhamento, espaçamento e classes da coluna", () => {
    expect(html).toContain("text-right");
    expect(html).toContain("mt-2 md:mt-0");
    expect(html).toContain("w-20");
    expect(html).not.toContain("mt-1 md:mt-0");
  });
});

describe("SummaryBlock", () => {
  const summary = {
    id: "s1",
    entityType: "contrato",
    title: "Aquisição de serviços",
    status: "Celebrado",
    date: new Date("2026-03-10"),
    decidedBy: "Município de Torres Vedras",
    available: true,
    simple: "Foi celebrado um contrato de serviços.",
    meaning: "Um contrato fixa o preço e o prazo.",
    href: null,
    sourceUrl: "https://example.test/x",
  } as unknown as Summary;
  const render = (value: Summary) => renderToStaticMarkup(createElement(SummaryBlock, { summary: value }));

  it("diz cada facto uma só vez e liga ao documento oficial", () => {
    const html = render(summary);
    expect(html.split("Município de Torres Vedras")).toHaveLength(2);
    expect(html).not.toContain("Quem decidiu");
    expect(html).not.toContain("<dl");
    expect(html).toContain("Abrir documento oficial");
    expect(html).toContain("Contexto geral escrito por esta plataforma");
  });

  it("sem resumo disponível, não mostra o contexto", () => {
    const html = render({ ...summary, available: false });
    expect(html).toContain(SUMMARY_UNAVAILABLE);
    expect(html).not.toContain("Um contrato fixa o preço e o prazo.");
  });
});

describe("contractWhere", () => {
  it("sem filtros não restringe nada", () => {
    expect(contractWhere({})).toEqual({
      signedAt: undefined,
      awardingNif: undefined,
      procedureType: undefined,
      supplierName: undefined,
      searchText: undefined,
    });
  });

  it("converte o ano num intervalo em UTC", () => {
    expect(contractWhere({ ano: "2024" }).signedAt).toEqual({ gte: new Date(Date.UTC(2024, 0, 1)), lt: new Date(Date.UTC(2025, 0, 1)) });
  });

  it("ignora anos inválidos", () => {
    expect(contractWhere({ ano: "24" }).signedAt).toBeUndefined();
    expect(contractWhere({ ano: "2024-01" }).signedAt).toBeUndefined();
  });

  it("passa entidade, procedimento e fornecedor tal como vêm", () => {
    const where = contractWhere({ entidade: "501234567", procedimento: "Ajuste direto", fornecedor: "ACME; Lda" });
    expect(where).toMatchObject({ awardingNif: "501234567", procedureType: "Ajuste direto", supplierName: "ACME; Lda" });
  });
});

describe("formatEurShort", () => {
  const short = (value: number) => formatEurShort(value).replace(/\s/g, " ");

  it("abrevia em milhões a partir de um milhão", () => {
    expect(short(46_883_543.37)).toBe("46,9 milhões €");
    expect(short(1_000_000)).toBe("1 milhão €");
    expect(short(116_000_000)).toBe("116 milhões €");
  });

  it("tira os cêntimos a partir de 10 000 €", () => {
    expect(short(149_594.97)).toBe("149 595 €");
  });

  it("mantém o valor exato abaixo de 10 000 €", () => {
    expect(formatEurShort(5_460)).toBe(formatEur(5460));
  });
});

describe("Bars", () => {
  it("mostra «cerca de» só nos valores aproximados", () => {
    const html = renderToStaticMarkup(createElement(Bars, { title: "Despesa", rows: [{ label: "A", value: 40_000_000, approximate: true }, { label: "B", value: 1_500_000 }] }));
    expect(html.match(/Cerca de /g)).toHaveLength(1);
    expect(html).toContain(`Cerca de ${formatEur(40_000_000)}`);
  });
});

describe("IncidentList", () => {
  const incident: PublicIncident = {
    id: "i1",
    category: "ROUBO",
    tags: [],
    summary: "Ocorrência fabricada para o teste.",
    sourceName: "Fonte de teste",
    sourceTier: "IMPRENSA",
    author: null,
    sourceUrl: "https://example.test/ocorrencia",
    sourceLinkNote: null,
    verificationStatus: "REPORTADO",
    hasConflict: false,
    phase: null,
    lastCheckedAt: "2026-11-30T10:00:00.000Z",
    references: [],
    incidentStart: "2026-11-29T10:00:00.000Z",
    incidentEnd: null,
    hasTime: false,
    publicationDate: "2026-11-29T12:00:00.000Z",
    retrievalDate: "2026-11-30T10:00:00.000Z",
    dateIsPublication: false,
    freguesiaSlug: "maceira",
    freguesiaName: "Maceira",
    placeName: "Assenta",
    precision: "LOCALIDADE",
    latitude: 39.1,
    longitude: -9.3,
    radiusM: null,
  };

  it("cada linha é um <details> fechado com tipo, estado por extenso e lugar", () => {
    const html = renderToStaticMarkup(createElement(IncidentList, { incidents: [incident], open: new Set<string>(), highlighted: null, onToggle: () => {} }));
    expect(html).toContain("<details");
    expect(html).not.toMatch(/<details[^>]* open/);
    const summary = html.match(/<summary>.*?<\/summary>/s)?.[0];
    expect(summary).toContain(INCIDENT_CATEGORY_LABEL.ROUBO);
    expect(summary).toContain(VERIFICATION_LABEL.REPORTADO);
    expect(summary).toContain("Assenta");
  });
});

describe("noMarkerNote", () => {
  const concelho = { precision: "CONCELHO" } as const;
  const freguesia = { precision: "FREGUESIA" } as const;

  it("sem ocorrências visíveis, não há aviso", () => {
    expect(noMarkerNote([])).toBeNull();
  });

  it("com uma só ocorrência ao nível do concelho, diz que está na lista", () => {
    expect(noMarkerNote([concelho])).toContain("Está na lista");
  });

  it("com várias ocorrências ao nível do concelho, diz que estão todas na lista", () => {
    expect(noMarkerNote([concelho, concelho])).toContain("Estão todas na lista");
  });

  it("se alguma ocorrência pode ter marcador, não há aviso", () => {
    expect(noMarkerNote([concelho, freguesia])).toBeNull();
  });
});

describe("linguagem dos componentes", () => {
  it("KindLabel distingue os dois tipos por ícone e texto", () => {
    const official = renderToStaticMarkup(createElement(KindLabel, { kind: "REGISTO_OFICIAL" }));
    const editorial = renderToStaticMarkup(createElement(KindLabel, { kind: "CONTEXTO_EDITORIAL" }));
    expect(official).toContain("Registo oficial");
    expect(editorial).toContain("Contexto editorial");
    expect(official).toContain("<svg");
    expect(editorial).toContain("<svg");
    expect(official.match(/<path d="([^"]+)"/)?.[1]).not.toEqual(editorial.match(/<path d="([^"]+)"/)?.[1]);
  });

  it("AlertCard mantém a classe de gravidade para cada nível", () => {
    const expected = { INFORMATIVO: "severity-info-edge", ATENCAO: "severity-attention-edge", IMPORTANTE: "severity-important-edge", CRITICO: "severity-critical-edge" } as const;
    for (const [severity, edge] of Object.entries(expected)) {
      const alert = { id: "a1", severity, type: "OUTRO", title: "Título", description: "D", geographicArea: "Torres Vedras", sourceUrl: "https://example.pt/a", startsAt: null, endsAt: null, hasTime: false, hasOfficialEnd: false, lastCheckedAt: new Date("2026-01-01") };
      const html = renderToStaticMarkup(createElement(AlertCard, { alert: alert as never }));
      expect(html).toContain(edge);
      expect(html).toContain("notice");
    }
  });

  it("ScrollTable continua focável e com região", () => {
    const html = renderToStaticMarkup(createElement(ScrollTable, { label: "Tabela" } as ComponentProps<typeof ScrollTable>, "x"));
    expect(html).toContain('tabindex="0"');
    expect(html).toContain('role="region"');
  });
});
