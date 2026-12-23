import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { PoliteHttp } from "../ingestion/fetchers/http";
import { filterJsonArray } from "../ingestion/fetchers/open-data";
import { canonicalUrl, dateFromPath, lisbonDate } from "../ingestion/normalizers";
import { parseEditalPage, parseEditalPdf, parseFinance, parseMedia } from "../ingestion/parsers/assembleia";
import { parseAnnouncements, parseModifications } from "../ingestion/parsers/base";
import { detectFlags, detectPlace, titleFingerprint } from "../ingestion/parsers/ocorrencias";
import { matchClaim } from "../src/lib/verification";
import { parseAtasIndex, parseComposicao, parseContratacao, parseEditaisIndex, parseEditalMeeting, parseGestao, parseRegulamentos } from "../ingestion/parsers/camara";
import { diffFields } from "../ingestion/updaters/diff";
import { assertMinimum, validateRecord } from "../ingestion/validators";
import { SOURCE_CATALOG } from "../src/lib/source-catalog";
import { COLLECTORS } from "../ingestion/sources";

const CM = "https://www.cm-tvedras.pt/documentos/editaisatas/editaiscm";

describe("catálogo de origens", () => {
  it("cada origem ativa tem recolha, e cada recolha tem origem", () => {
    const active = SOURCE_CATALOG.filter((source) => source.mode === "automatic" && source.id !== "transcricao-oficial").map((source) => source.id).sort();
    expect(Object.keys(COLLECTORS).sort()).toEqual(active);
  });

  it("cada origem tem os metadados obrigatórios e URL oficial", () => {
    for (const source of SOURCE_CATALOG) {
      expect(source.baseUrl).toMatch(/^https:\/\//);
      expect(source.validation).toBeTruthy();
      expect(source.access).toBeTruthy();
    }
  });

  it("uma origem desativada explica porquê", () => {
    for (const source of SOURCE_CATALOG.filter((item) => item.mode !== "automatic")) expect(source.disabledReason).toBeTruthy();
  });
});

describe("recolha dos editais da Câmara", () => {
  const filler = Array.from({ length: 100 }, (_, i) => `<a href="?id=${i}">Edital N.º ${i}/2026 - Outro assunto</a>`).join("");
  const index = `${filler}<a href="?id=900">Edital N.º 162/2026 - Reunião pública do executivo</a>`;
  const collect = async (notice: string, alreadyRead: number, now = new Date("2026-12-23T12:00:00Z")) => {
    const requests: string[] = [];
    const http = { text: async (url: string) => (requests.push(url), { body: url.includes("?id=") ? notice : index, hash: "h", notModified: false }) };
    const db = { meeting: { count: async () => alreadyRead } };
    const collected = await COLLECTORS["cm-editais"]({ http, db, revision: null, now } as never);
    if (collected.unchanged) throw new Error("inesperado");
    return { requests, warning: collected.warning, meetings: collected.records.filter((record) => record.kind === "meeting") };
  };
  const readable = `<div class="paginaDetail">no dia 22 de dezembro de 2026, no Paúl, pelas 9h30m, na qual</div>`;

  it("volta a abrir uma convocatória de que ainda não saiu uma reunião completa, e só essa", async () => {
    expect((await collect(readable, 0)).meetings).toHaveLength(1);
    expect((await collect(readable, 1)).requests).toHaveLength(1);
  });

  it("no início do ano ainda lê as convocatórias de dezembro", async () => {
    expect((await collect(readable, 0, new Date("2027-01-10T12:00:00Z"))).meetings).toHaveLength(1);
  });

  it("assinala uma convocatória que não conseguiu ler", async () => {
    const { meetings, warning } = await collect(`<div class="paginaDetail">Texto noutro formato.</div>`, 0);
    expect(meetings).toHaveLength(0);
    expect(warning).toContain("162/2026");
  });
});

describe("parsers da Câmara", () => {
  it("lê o índice de editais", () => {
    const html = `<ul><li><a href="?id=3377">Edital N.º 149/2026 - Reunião pública do executivo</a></li><li><a href="?id=1">Outra coisa</a></li></ul>`;
    expect(parseEditaisIndex(html, CM)).toEqual([
      { number: "149", year: 2026, title: "Edital N.º 149/2026 - Reunião pública do executivo", url: `${CM}?id=3377` },
    ]);
  });

  it("lê data, hora e local de uma convocação", () => {
    const html = `<div class="paginaDetail"><p>TORNA PÚBLICO, que a próxima reunião pública da Câmara Municipal, realizar-se-á no dia 27 de outubro de 2026, (terça-feira) pelas 9h30m, no Salão Paroquial da Carvoeira, sito no Largo da Igreja, na qual haverá um período</p></div>`;
    const meeting = parseEditalMeeting(html, `${CM}?id=3377`, "Edital N.º 149/2026 - Reunião pública do executivo do mês de outubro de 2026");
    expect(meeting?.date.toISOString()).toBe("2026-10-27T09:30:00.000Z");
    expect(meeting?.location).toBe("Salão Paroquial da Carvoeira, sito no Largo da Igreja");
    expect(meeting?.title).toBe("Reunião pública do executivo do mês de outubro de 2026");
  });

  // Excertos dos editais publicados em cm-tvedras.pt.
  it.each([
    [
      "162/2026: local antes da hora, com pontos nas abreviaturas",
      "que a próxima reunião pública da Câmara Municipal, realizar-se-á no dia 22 de dezembro de 2026, nas instalações do CCD - Centro de Cultura e Desporto - Clube de Futebol \"Os Paulenses”, sito Rua Infante D. Henrique, n.º 18, Paúl, Torres Vedras, pelas 9h30m, na qual haverá um período de intervenção",
      "2026-12-22T09:30:00.000Z",
      "instalações do CCD - Centro de Cultura e Desporto - Clube de Futebol \"Os Paulenses”, sito Rua Infante D. Henrique, n.º 18, Paúl, Torres Vedras",
    ],
    [
      "158/2026: sem ano, e hora escrita «10,00h»",
      "que se realizará no dia 30 de novembro (segunda-feira) uma reunião extraordinária da Câmara Municipal de Torres Vedras, pelas 10,00h, na sala de reuniões do edifício multisserviços, sito na Avenida 5 de Outubro, nesta cidade. PARA CONSTAR e devidos efeitos, se publica o presente Edital. Torres Vedras, 26 de novembro de 2026 O Presidente",
      "2026-11-30T10:00:00.000Z",
      "sala de reuniões do edifício multisserviços, sito na Avenida 5 de Outubro",
    ],
    [
      "99/2026: hora de verão e «S. Pedro»",
      "realizar-se-á no dia 23 de junho de 2026, na Associação Desportiva e Cultural da Escravilheira (Edifício adjacente ao Recinto da Festa), em S. Pedro da Cadeira, pelas 9h30m, na qual haverá um período",
      "2026-06-23T08:30:00.000Z",
      "Associação Desportiva e Cultural da Escravilheira (Edifício adjacente ao Recinto da Festa), em S. Pedro da Cadeira",
    ],
  ])("lê o edital %s", (_, text, date, location) => {
    const meeting = parseEditalMeeting(`<div class="paginaDetail"><p>${text}</p></div>`, CM, "Edital");
    expect(meeting?.date.toISOString()).toBe(date);
    expect(meeting?.location).toBe(location);
  });

  it("sem ano no texto, usa a data de assinatura, também na passagem de ano", () => {
    const notice = (signed: string) => `<div class="paginaDetail"><p>realizar-se-á no dia 4 de janeiro uma reunião extraordinária da Câmara Municipal de Torres Vedras, pelas 10h, nos Paços do Concelho. ${signed}</p></div>`;
    expect(parseEditalMeeting(notice("Torres Vedras, 28 de dezembro de 2026"), CM, "Edital")?.date.toISOString()).toBe("2027-01-04T10:00:00.000Z");
    expect(parseEditalMeeting(notice(""), CM, "Edital")).toBeNull();
  });

  it("não inventa uma reunião sem data no texto", () => {
    expect(parseEditalMeeting(`<div class="paginaDetail"><p>Sem data.</p></div>`, CM, "Edital")).toBeNull();
  });

  it("lê atas e minutas, e deriva a reunião da minuta", () => {
    const html = `<ul class="ataseditais-list"><li><ul><li><a href="/assets/upload/documentos/2026/10/27/10-27/10-27.pdf">Reunião ordinária - 27 de outubro de 2026</a></li><li><a href="/assets/upload/documentos/2026/09/09/a/a.pdf">Ata n.º 15/2026</a></li></ul></li></ul>`;
    const { documents, meetings } = parseAtasIndex(html, "https://www.cm-tvedras.pt/documentos/editaisatas/atascm");
    expect(documents.map((item) => item.docType)).toEqual(["MINUTA", "ATA"]);
    expect(documents[0].publishedAt?.toISOString().slice(0, 10)).toBe("2026-10-27");
    expect(meetings).toHaveLength(1);
    expect(meetings[0].date.toISOString().slice(0, 10)).toBe("2026-10-27");
  });

  it("indica o ano dos documentos de gestão", () => {
    const html = `<h2><a href="#gestaodetail-38" data-show-id="gestaodetail-38">Documentos de Gestão de 2026</a></h2><div id="gestaodetail-38"><h2>Documentos previsionais</h2><ul><li><a href="http://www.cm-tvedras.pt/assets/upload/x/2026/01/06/rom/rom.pdf">Relatório</a></li></ul></div>`;
    const [record] = parseGestao(html, "https://www.cm-tvedras.pt/documentos/gestao/");
    expect(record.title).toBe("2026, Documentos previsionais: Relatório");
    expect(record.url.startsWith("https://")).toBe(true);
  });

  it("lê regulamentos com a sua secção", () => {
    const html = `<ul class="requerimentos-list"><li><strong>Geral</strong><ul><li><a href="?r=codigo">Código de Posturas</a></li></ul></li></ul>`;
    const [record] = parseRegulamentos(html, "https://www.cm-tvedras.pt/documentos/regulamentos/");
    expect(record.url).toBe("https://www.cm-tvedras.pt/documentos/regulamentos/?r=codigo");
    expect(record.data).toEqual({ seccao: "Geral" });
  });

  it("associa os anúncios ao procedimento", () => {
    const html = `<div class="paginaDetail"><p><strong>Aquisição de livros diversos</strong></p><p>Texto</p><ul><li><a href="/assets/upload/paginas/2026/10/23/a/a.pdf">Anúncio DRE</a></li></ul></div>`;
    const [record] = parseContratacao(html, "https://www.cm-tvedras.pt/x/");
    expect(record.title).toBe("Aquisição de livros diversos: Anúncio DRE");
  });

  it("guarda pelouros, mas nunca contactos pessoais", () => {
    const html = `<article><h3 class="h4">Rita Sammer</h3><h4>vereadora</h4><h5>Unidos por Torres Vedras</h5><p class="cf">Educação<br />Eficiência, Tecnologia e lA</p></article>
      <article><h3 class="h4">Rui Lopes</h3><h4>vereador</h4><h5>PS - Partido Socialista</h5><p class="cf"><a href="#">ver biografia</a><br />261 310 437<br />rui@cm-tvedras.pt</p></article>`;
    const [first, second] = parseComposicao(html, "https://www.cm-tvedras.pt/o/composicaocm");
    expect(first.portfolios).toEqual(["Educação", "Eficiência, Tecnologia e IA"]);
    expect(second.portfolios).toEqual([]);
    expect(second.party).toBe("PS — Partido Socialista");
    expect(JSON.stringify(second)).not.toContain("@");
  });
});

describe("parsers da Assembleia", () => {
  it("usa o nome do ficheiro quando o título está vazio ou não tem palavras", () => {
    const [empty, numeric] = parseMedia([
      { date: "2026-10-27T10:00:00", title: { rendered: "" }, source_url: "http://www.am-tvedras.pt/wp-content/uploads/Mocao-Exemplo.pdf" },
      { date: "2026-10-27T10:00:00", title: { rendered: "10-27" }, source_url: "https://www.am-tvedras.pt/wp-content/uploads/10-27.pdf" },
    ]);
    expect(empty.title).toBe("Mocao Exemplo");
    expect(empty.url.startsWith("https://")).toBe(true);
    expect(numeric.title).toBe("Documento da Assembleia Municipal (10-27)");
  });

  const edital = (content: string) => ({
    date: "2026-10-01T10:00:00",
    link: "https://www.am-tvedras.pt/edital-n-12-2026/",
    title: { rendered: "Edital n.º 12/2026" },
    content: { rendered: content },
  });

  it("deriva uma sessão convocada do edital", () => {
    const { document, meeting } = parseEditalPage(edital("<p>Edital n.º 12/2026 - Sessão Ordinária de 14 de outubro</p><p>Download do Original</p><p>reúne no Salão Paroquial da Carvoeira, com a seguinte ordem, pelas 21.00 horas</p>"));
    expect(document.title).toBe("Edital n.º 12/2026: Sessão Ordinária de 14 de outubro");
    expect(meeting?.date.toISOString()).toBe("2026-10-14T20:00:00.000Z");
    expect(meeting?.location).toBe("Salão Paroquial da Carvoeira");
  });

  it("não cria sessões a partir de editais de deliberações", () => {
    expect(parseEditalPage(edital("<p>Edital n.º 10/2026 - Sessão Ordinária de 24 de junho - Deliberações</p>")).meeting).toBeNull();
  });

  // Excertos dos editais em PDF publicados em am-tvedras.pt.
  it.each([
    [
      "15/2026",
      "que reunirá em Sessão Ordinária a Assembleia Municipal de Torres Vedras, no próximo dia 21 de dezembro (segunda-feira), pelas 21.00 horas, no Edifício Paços dos Concelho, sito na Praça do Município, nesta cidade a qual se iniciará, nos termos do art.º 38.º. Mais se informa que não se esgotando a Ordem de Trabalhos nesta sessão, se realizará no dia 22 de dezembro (terça – feira), pelas 21.00 h, no mesmo local, a continuação da mesma. Torres Vedras, 10 de dezembro de 2026",
      "2026-12-21T21:00:00.000Z", "Edifício Paços dos Concelho, sito na Praça do Município", "Sessão ordinária de 21 de dezembro de 2026",
    ],
    [
      "9/2026, hora de verão",
      "que reunirá em Sessão Ordinária a Assembleia Municipal de Torres Vedras, no próximo dia 24 de junho (quarta-feira), pelas 21.00 horas, no, Centro Cultural e Recreativo “Os Pescadores de Cambelas” com sede na Rua da Coletividade, N.º 1 em Cambelas, a qual se iniciará, nos termos. Torres Vedras, 17 de junho de 2026",
      "2026-06-24T20:00:00.000Z", "Centro Cultural e Recreativo “Os Pescadores de Cambelas” com sede na Rua da Coletividade, N.º 1 em Cambelas", "Sessão ordinária de 24 de junho de 2026",
    ],
    [
      "2/2026, com intervalo de horas",
      "que reunirá em sessão extraordinária a realizar no próximo dia 12 de janeiro (segunda-feira), entre as 16.00h e as 20.00h, no edifício dos Paços do Concelho, sito na Praça do Município, nesta cidade, para: Ponto único. Torres Vedras, 6 de janeiro de 2026",
      "2026-01-12T16:00:00.000Z", "edifício dos Paços do Concelho, sito na Praça do Município", "Sessão extraordinária de 12 de janeiro de 2026",
    ],
  ])("lê a sessão convocada no edital em PDF n.º %s", (_, text, date, location, title) => {
    const meeting = parseEditalPdf(text, "https://www.am-tvedras.pt/e.pdf");
    expect(meeting?.date.toISOString()).toBe(date);
    expect(meeting?.location).toBe(location);
    expect(meeting?.title).toBe(title);
  });

  it("não cria sessões a partir de deliberações nem sem data de assinatura", () => {
    expect(parseEditalPdf("a Assembleia Municipal em sessão ordinária realizada no dia 24 de junho, deliberou. Torres Vedras, 30 de junho de 2026", "u")).toBeNull();
    expect(parseEditalPdf("reunirá em Sessão Ordinária, no próximo dia 21 de dezembro, pelas 21.00 horas, no Paúl", "u")).toBeNull();
  });

  it("abre só os editais recentes sem sessão, e assinala os que falham", async () => {
    const media = (file: string, date: string) => ({ date, title: { rendered: file }, source_url: `https://www.am-tvedras.pt/${file}.pdf` });
    const items = [
      media("Edital-15", "2026-12-15T10:00:00"),
      media("Edital-3", "2026-02-13T10:00:00"),
      ...Array.from({ length: 50 }, (_, i) => media(`Ponto-${i}`, "2026-12-10T10:00:00")),
    ];
    const run = async (linked: number) => {
      const opened: string[] = [];
      const http = {
        json: async () => ({ data: items, headers: new Headers({ "x-wp-totalpages": "1" }) }),
        bytes: async (url: string) => {
          opened.push(url);
          throw new Error("falha de rede simulada");
        },
      };
      const collected = await COLLECTORS["am-documentos"]({ http, db: { meeting: { count: async () => linked } }, revision: null, now: new Date("2026-12-23T12:00:00Z") } as never);
      if (collected.unchanged) throw new Error("inesperado");
      return { opened, collected };
    };
    const failed = await run(0);
    expect(failed.opened).toEqual(["https://www.am-tvedras.pt/Edital-15.pdf"]);
    expect(failed.collected.records).toHaveLength(52);
    expect(failed.collected.warning).toContain("Edital-15");
    expect((await run(1)).opened).toEqual([]);
  });

  const finance = `informa-se (dados à data de 19/06/2026): TOTAL DE DISPONIBILIDADES ____ 22 128 870,49 EUR DIVIDA DE MÉDIO E LONGO PRAZO (empréstimos e locações financeiras) __ 14 445 842,08 EUR
    Contratos-Programa ____ 66 344,68 EUR Outras dividas a fornecedores e outros credores ___ 1 236 163,42 EUR O limite da dívida total para 2026 é de 135 780 133,43 EUR. O valor da dívida total da autarquia a 19/06/2026 é de 14 180 307,91 EUR`;

  it("lê a situação financeira de uma informação do Presidente", () => {
    const records = parseFinance(finance, "https://www.am-tvedras.pt/info.pdf");
    expect(records).toHaveLength(6);
    expect(records?.find((item) => item.label === "Total de disponibilidades")?.amountEur).toBe(22128870.49);
    expect(records?.find((item) => item.label === "Dívida total da autarquia")?.amountEur).toBe(14180307.91);
    expect(records?.[0].asOf.toISOString().slice(0, 10)).toBe("2026-06-19");
  });

  it("recusa um PDF sem data de referência ou sem disponibilidades", () => {
    expect(parseFinance("TOTAL DE DISPONIBILIDADES ___ 10,00 EUR", "https://x")).toBeNull();
    expect(parseFinance("dados à data de 19/06/2026", "https://x")).toBeNull();
  });
});

describe("Portal BASE", () => {
  it("filtra os anúncios às entidades municipais", () => {
    const records = parseAnnouncements([
      { nifEntidade: "502173653", descricaoAnuncio: "Aluguer  de fardamento", url: "https://files.diariodarepublica.pt/a.pdf", tipoActo: "Anúncio de procedimento", dataPublicacao: "20/04/2026", PrecoBase: "100.5" },
      { nifEntidade: "503093742", descricaoAnuncio: "Outro", url: "https://files.diariodarepublica.pt/b.pdf" },
    ]);
    expect(records).toHaveLength(1);
    expect(records[0].title).toBe("Anúncio de procedimento: Aluguer de fardamento");
    expect(records[0].data?.precoBase).toBe(100.5);
  });

  it("lê os anúncios com datas em aaaa-mm-dd e tipos repetidos como os de antes", () => {
    const row = { nifEntidade: "502173653", descricaoAnuncio: "Aluguer de fardamento", url: "https://files.diariodarepublica.pt/a.pdf" };
    const [antes, agora] = parseAnnouncements([
      { ...row, dataPublicacao: "20/04/2026", DataLimitePropostas: "17/05/2026", tiposContrato: ["Aquisição de bens móveis"] },
      { ...row, dataPublicacao: "2026-04-20", DataLimitePropostas: "2026-05-17", tiposContrato: ["Aquisição de bens móveis", "Aquisição de bens móveis"] },
    ]);
    expect(agora.publishedAt?.toISOString()).toBe("2026-04-20T12:00:00.000Z");
    expect(agora).toEqual(antes);
  });

  it("só aceita modificações de contratos conhecidos", () => {
    const records = parseModifications(
      [
        { idcontrato: "1", modifContratoData: "21/05/2026 00:00:00", modifContratoPrecoAlterado: 10, modifContratoTipoAto: "Acordo" },
        { idcontrato: "2", modifContratoData: "21/05/2026 00:00:00" },
      ],
      new Set(["1"]),
    );
    expect(records).toHaveLength(1);
    expect(records[0].date?.toISOString().slice(0, 10)).toBe("2026-05-21");
    expect(records[0].sourceUrl).toContain("id=1");
  });

  it("filtra um JSON enorme sem o interpretar todo", () => {
    const rows = [{ id: 1, nif: "502173653" }, { id: 2, nif: "999", texto: 'com } e " dentro' }, { id: 3, nif: "680015973", lista: [{ a: 1 }] }];
    const bytes = new TextEncoder().encode(JSON.stringify(rows));
    const found = [...filterJsonArray<{ id: number }>(bytes, ["502173653", "680015973"])];
    expect(found.map((row) => row.id)).toEqual([1, 3]);
  });
});

describe("normalização", () => {
  it("uniformiza URL e evita duplicados http/https", () => {
    expect(canonicalUrl("http://www.cm-tvedras.pt/a.pdf", CM)).toBe("https://www.cm-tvedras.pt/a.pdf");
    expect(canonicalUrl("?id=1", CM)).toBe(`${CM}?id=1`);
    expect(canonicalUrl("file://partilha/a.pdf", CM)).toBeNull();
  });

  it("não reescreve domínios externos", () => {
    expect(canonicalUrl("http://cmtvdata.info/a.pdf", CM)).toBe("http://cmtvdata.info/a.pdf");
  });

  it("converte a hora de Lisboa, com e sem hora de verão", () => {
    expect(lisbonDate(2026, 7, 1, 21, 0).toISOString()).toBe("2026-07-01T20:00:00.000Z");
    expect(lisbonDate(2026, 12, 1, 21, 0).toISOString()).toBe("2026-12-01T21:00:00.000Z");
  });

  it("lê a data dos caminhos de ficheiros", () => {
    expect(dateFromPath("https://x/2026/10/27/a.pdf")?.toISOString().slice(0, 10)).toBe("2026-10-27");
    expect(dateFromPath("https://x/a.pdf")).toBeNull();
  });
});

describe("validação", () => {
  const document = { kind: "document" as const, url: "https://www.am-tvedras.pt/a.pdf", title: "Ata", publisher: "AM", docType: "ATA" as const, category: "REUNIAO" as const };

  it("aceita um registo completo", () => {
    expect(validateRecord(document)).toEqual([]);
  });

  it("recusa registos sem ligação à fonte ou sem título", () => {
    expect(validateRecord({ ...document, url: "" })).toHaveLength(1);
    expect(validateRecord({ ...document, title: "" })).toHaveLength(1);
  });

  it("para quando a página deixa de ter a estrutura esperada", () => {
    expect(() => assertMinimum([1], 5, "editais")).toThrow(/Estrutura da fonte alterada/);
  });

  it("deteta campos alterados, sem contar diferenças de maiúsculas", () => {
    const changes = diffFields<{ title: string; price: number }>({ title: "Obra", price: 10 }, { title: "OBRA", price: 12.5 }, ["title", "price"]);
    expect(changes).toEqual([{ field: "price", oldValue: "10", newValue: "12.5" }]);
  });
});

describe("acesso respeitoso", () => {
  const cacheDir = () => mkdtempSync(path.join(tmpdir(), "voz-"));
  const respond = (routes: Record<string, () => Response>): typeof fetch =>
    (async (input: RequestInfo | URL) => (routes[String(input)] ?? (() => new Response("", { status: 404 })))()) as typeof fetch;

  it("recusa caminhos excluídos pelo robots.txt, sem os pedir", async () => {
    let requested = false;
    const http = new PoliteHttp(0, respond({
      "https://x.pt/robots.txt": () => new Response("User-agent: *\nDisallow: /ficheiros/"),
      "https://x.pt/ficheiros/a.pdf": () => { requested = true; return new Response("x"); },
    }), cacheDir());
    await expect(http.text("https://x.pt/ficheiros/a.pdf")).rejects.toThrow(/robots/);
    expect(requested).toBe(false);
  });

  it("cancela uma página pública se não conseguir ler o robots.txt", async () => {
    const http = new PoliteHttp(0, respond({ "https://x.pt/robots.txt": () => new Response("", { status: 500 }) }), cacheDir());
    await expect(http.text("https://x.pt/a")).rejects.toThrow(/robots/);
  });

  it("não insiste quando o servidor pede para abrandar", async () => {
    let calls = 0;
    const http = new PoliteHttp(0, respond({
      "https://x.pt/robots.txt": () => new Response(""),
      "https://x.pt/a": () => { calls += 1; return new Response("", { status: 429 }); },
    }), cacheDir());
    await expect(http.text("https://x.pt/a")).rejects.toThrow(/abrandar/);
    expect(calls).toBe(1);
  });

  it("reconhece conteúdo por alterar entre execuções", async () => {
    const http = new PoliteHttp(0, respond({
      "https://x.pt/robots.txt": () => new Response(""),
      "https://x.pt/a": () => new Response("igual"),
    }), cacheDir());
    expect((await http.text("https://x.pt/a", { cache: true })).notModified).toBe(false);
    expect((await http.text("https://x.pt/a", { cache: true })).notModified).toBe(true);
  });
});

describe("cache HTTP resistente", () => {
  const stub = (async () => new Response("")) as typeof fetch;
  const freshDir = () => mkdtempSync(path.join(tmpdir(), "voz-http-"));
  const readSaved = (dir: string) => JSON.parse(readFileSync(path.join(dir, "http.json"), "utf8"));

  it("ignora uma cache truncada", () => {
    const dir = freshDir();
    writeFileSync(path.join(dir, "http.json"), '{"truncated":');
    const http = new PoliteHttp(0, stub, dir);
    http.saveCache();
    expect(readSaved(dir)).toEqual({});
  });

  it("ignora JSON válido que não seja um objeto", () => {
    for (const content of ["[]", '"x"', "null"]) {
      const dir = freshDir();
      writeFileSync(path.join(dir, "http.json"), content);
      const http = new PoliteHttp(0, stub, dir);
      http.saveCache();
      expect(readSaved(dir)).toEqual({});
    }
  });

  it("grava de forma atómica sem deixar ficheiro temporário", async () => {
    const dir = freshDir();
    const fetcher = (async (input: RequestInfo | URL) =>
      String(input).endsWith("/robots.txt") ? new Response("") : new Response("olá")) as typeof fetch;
    const http = new PoliteHttp(0, fetcher, dir);
    await http.text("https://x.pt/a", { cache: true });
    http.saveCache();
    expect(Object.keys(readSaved(dir))).toHaveLength(1);
    expect(existsSync(path.join(dir, "http.json.tmp"))).toBe(false);
  });
});

describe("regressões da atualização de dados de 3 de dezembro", () => {
  it("lê anúncios com datas em aaaa-mm-dd, sem tipos repetidos", () => {
    const [record] = parseAnnouncements([
      { nifEntidade: "502173653", url: "https://files.diariodarepublica.pt/a.pdf", descricaoAnuncio: "Aquisição de livros", dataPublicacao: "2026-04-20", DataLimitePropostas: "2026-05-17", tiposContrato: ["Aquisição de bens móveis", "Aquisição de bens móveis"] },
    ]);
    expect(record.publishedAt?.toISOString()).toBe("2026-04-20T12:00:00.000Z");
    expect(record.data).toMatchObject({ dataLimite: "17/05/2026", tipos: ["Aquisição de bens móveis"] });
  });

  it("reconhece «no concelho das Caldas da Rainha»", () => {
    expect(detectPlace("Colisão no concelho das Caldas da Rainha; ferido levado ao hospital de Torres Vedras.").otherConcelhos).toEqual(["caldas da rainha"]);
  });

  it("«sem registo de feridos» não é um desmentido", () => {
    expect(detectFlags("Incêndio numa lavandaria, sem registo de feridos.")).not.toContain("desmentido");
    expect(detectFlags("Não há registo de feridos.")).not.toContain("desmentido");
    expect(detectFlags("Não há registo de qualquer assalto, diz a GNR.")).toContain("desmentido");
  });

  it("não junta ocorrências diferentes que só indicam o concelho", () => {
    const claim = (title: string) => ({ id: title, category: "INCENDIO" as const, freguesiaSlug: "concelho", placeName: "Concelho de Torres Vedras", precision: "CONCELHO" as const, incidentStart: new Date("2026-11-19T12:00:00Z"), hasTime: false, titleFingerprint: titleFingerprint(title) });
    const house = claim("Incêndio em habitação deixa casal e dois filhos desalojados em Torres Vedras");
    expect(matchClaim(claim("Incêndio deflagra em lavandaria em Torres Vedras"), [house])).toBeNull();
    expect(matchClaim(claim("Incêndio em habitação desaloja casal em Torres Vedras"), [house])?.agreement).toBe("CORROBORA");
  });

  it("não toma «na qual» por local de uma reunião", () => {
    const html = `<div class="paginaDetail"><p>Torna público que no dia 24 de novembro de 2026, pelas 9h30, na qual haverá um período de intervenção.</p></div>`;
    expect(parseEditalMeeting(html, "https://www.cm-tvedras.pt/e", "Edital")?.location).toBeNull();
  });
});
