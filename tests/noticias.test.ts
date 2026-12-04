import { execSync } from "node:child_process";
import { existsSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { publicErrorMessage } from "../ingestion/errors";
import { newsTopic } from "../ingestion/parsers/noticias-topicos";
import { exportSnapshot } from "../ingestion/snapshot";
import { headlineCollector } from "../ingestion/sources/noticias";
import type { CollectorInput } from "../ingestion/sources/types";
import type { IngestRecord } from "../ingestion/types";
import { applyRecord, type ApplyContext } from "../ingestion/updaters/apply";
import { parseHiddenUrls, visibleHeadlines } from "../src/lib/news";

describe("escolha das notícias", () => {
  const rows: [title: string, categories: string[], concelhoImplied: boolean, expected: ReturnType<typeof newsTopic>][] = [
    ["Incêndio deflagra em lavandaria em Torres Vedras", ["Sociedade"], false, "SEGURANCA"],
    ["Corte de Trânsito na Rua Leonel Trindade em Torres Vedras", ["Local"], true, "PERTURBACOES"],
    ["Fornecimento de energia elétrica interrompido na freguesia de São Pedro da Cadeira", ["Local"], true, "PERTURBACOES"],
    ["Linha do Oeste com circulação restabelecida em Torres Vedras", ["Local"], true, "PERTURBACOES"],
    ["Vento arranca claraboia de edifício em Torres Vedras", ["Sociedade"], false, "SEGURANCA"],
    ["Concorrente recorda mentira sobre agressão", ["Celebridades", "Nacional"], true, null],
    ["Família de Torres Vedras que perdeu casa em incêndio pede ajuda", ["Sociedade"], false, null],
    ["Primeiro crematório do Oeste inaugurado em Torres Vedras", ["Local"], true, null],
    ["Torreense volta ao Jamor para medir forças", ["Desporto"], false, null],
    ["Colisão faz um ferido na Lourinhã", ["Sociedade"], false, null],
    ["Detido por violência doméstica em Torres Vedras", ["Sociedade"], false, null],
    ["Agressão a aluno em escola de Torres Vedras", ["Sociedade"], false, null],
  ];

  it.each(rows)("«%s»", (title, categories, concelhoImplied, expected) => {
    expect(newsTopic({ title, text: "Em Torres Vedras.", categories, concelhoImplied })).toBe(expected);
  });
});

describe("títulos repetidos e escondidos", () => {
  const first = "Corte de Trânsito na Rua Leonel Trindade em Torres Vedras";
  const items = (...list: string[]) => list.map((title, index) => ({ url: `https://onfm.pt/${index}/`, title }));
  const titles = (list: string[], hidden: string[] = []) => visibleHeadlines(items(...list), new Set(hidden)).map((item) => item.title);

  it("mostra uma vez a mesma notícia com uma etiqueta de atualização", () => {
    expect(titles([first, `[ATUALIZAÇÃO] ${first}`])).toEqual([first]);
  });

  it("mantém duas notícias diferentes sobre incêndios", () => {
    const list = ["Incêndio em lavandaria em Torres Vedras", "Incêndio em habitação deixa casal desalojado"];
    expect(titles(list)).toEqual(list);
  });

  it.each(["https://onfm.pt/0/", "https://onfm.pt/1/"])("esconder %s esconde a notícia inteira", (hidden) => {
    expect(titles([`[ATUALIZAÇÃO] ${first}`, first], [hidden])).toEqual([]);
  });

  it("recusa uma lista de ligações escondidas mal escrita", () => {
    expect(() => parseHiddenUrls('["https://onfm.pt/0/",]')).toThrow();
    expect(() => parseHiddenUrls('{"url": "https://onfm.pt/0/"}')).toThrow("lista");
    expect(parseHiddenUrls('["https://onfm.pt/0/"]')).toEqual(new Set(["https://onfm.pt/0/"]));
  });
});

/** Base de dados vazia numa pasta temporária. */
function testDatabase() {
  const directory = mkdtempSync(path.join(tmpdir(), "voz-noticias-"));
  const url = `file:${path.join(directory, "teste.db").replaceAll("\\", "/")}`;
  execSync("npx prisma migrate deploy", { env: { ...process.env, DATABASE_URL: url }, stdio: "ignore" });
  return { directory, db: new PrismaClient({ datasourceUrl: url }) };
}

describe("cópia pública", () => {
  it("não leva os dados pedidos na mensagem de uma gravação falhada", async () => {
    const { db } = testDatabase();
    try {
      const title = "Incêndio numa lavandaria em Torres Vedras";
      // Uma data inválida faz o Prisma recusar a gravação.
      const date = new Date("inválida");
      const error = await db.newsItem
        .create({ data: { url: "https://onfm.pt/x/", title, sourceName: "ON FM", sourceId: "noticias-onfm", topic: "SEGURANCA", publishedAt: date, retrievalDate: date } })
        .then(() => null, (thrown: Error) => thrown);
      // Sem isto, o teste passaria mesmo que o erro original nunca citasse os dados.
      expect(error?.message).toContain(title);
      expect(publicErrorMessage(error)).toBe("erro da base de dados (PrismaClientValidationError)");
      expect(publicErrorMessage(new Error("Pedido recusado (403)"))).toBe("Pedido recusado (403)");
    } finally {
      await db.$disconnect();
    }
  }, 60_000);

  it("não leva os títulos das notícias", async () => {
    const { directory, db } = testDatabase();
    try {
      const now = new Date("2026-12-04T12:00:00Z");
      await db.newsItem.create({
        data: { url: "https://onfm.pt/2026/12/04/x/", title: "Incêndio em Torres Vedras", sourceName: "ON FM", sourceId: "noticias-onfm", topic: "SEGURANCA", publishedAt: now, retrievalDate: now },
      });
      const target = path.join(directory, "copia");
      expect(await exportSnapshot(db, target)).toBe(0);
      expect(existsSync(path.join(target, "incidents.jsonl"))).toBe(true);
      expect(existsSync(path.join(target, "news_items.jsonl"))).toBe(false);
    } finally {
      await db.$disconnect();
    }
  }, 60_000);
});

describe("notícias que deixam de cumprir as regras", () => {
  it("retira o título guardado quando o novo é recusado", async () => {
    const { db } = testDatabase();
    try {
      const now = new Date("2026-12-04T12:00:00Z");
      const url = "https://onfm.pt/2026/12/04/x/";
      const feed = (title: string) => `<rss version="2.0"><channel><item><title>${title}</title><link>${url}</link><pubDate>Fri, 04 Dec 2026 10:00:00 +0000</pubDate></item></channel></rss>`;
      const collect = headlineCollector({ feedUrl: "https://onfm.pt/feed/", sourceId: "noticias-onfm", sourceName: "ON FM", concelhoImplied: true });
      const context: ApplyContext = { db, sourceId: "noticias-onfm", runId: "execucao-teste", now, baseline: false };
      const run = async (title: string) => {
        const http = { text: async () => ({ body: feed(title), hash: title, notModified: false }) };
        const collected = (await collect({ http, db, revision: null, now } as unknown as CollectorInput)) as { records: IngestRecord[] };
        for (const record of collected.records) await applyRecord(context, record);
        return db.newsItem.count();
      };

      expect(await run("Incêndio numa lavandaria em Torres Vedras")).toBe(1);
      expect(await run("Detido por violência doméstica em Torres Vedras")).toBe(0);
    } finally {
      await db.$disconnect();
    }
  }, 60_000);
});
