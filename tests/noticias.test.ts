import { execSync } from "node:child_process";
import { existsSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { newsTopic } from "../ingestion/parsers/noticias-topicos";
import { exportSnapshot } from "../ingestion/snapshot";
import type { NewsRecord } from "../ingestion/types";
import { applyRecord, type ApplyContext } from "../ingestion/updaters/apply";
import { dedupeHeadlines } from "../src/lib/news";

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

describe("títulos repetidos", () => {
  const titles = (...list: string[]) => dedupeHeadlines(list.map((title) => ({ title }))).map((item) => item.title);

  it("mostra uma vez a mesma notícia com uma etiqueta de atualização", () => {
    const first = "Corte de Trânsito na Rua Leonel Trindade em Torres Vedras";
    expect(titles(first, `[ATUALIZAÇÃO] ${first}`)).toEqual([first]);
  });

  it("mantém duas notícias diferentes sobre incêndios", () => {
    const list = ["Incêndio em lavandaria em Torres Vedras", "Incêndio em habitação deixa casal desalojado"];
    expect(titles(...list)).toEqual(list);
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
  it("não leva o título nem a ligação na mensagem de uma gravação falhada", async () => {
    const { db } = testDatabase();
    try {
      const now = new Date("2026-12-04T12:00:00Z");
      const record: NewsRecord = {
        kind: "news",
        sourceUrl: "https://onfm.pt/2026/12/04/incendio-numa-lavandaria/",
        title: "Incêndio numa lavandaria em Torres Vedras",
        sourceName: "ON FM",
        sourceId: "noticias-onfm",
        topic: "SEGURANCA",
        // Uma data inválida faz o Prisma recusar a gravação.
        publishedAt: new Date("inválida"),
      };
      const { kind: _kind, sourceUrl, ...fields } = record;
      const original = await db.newsItem.create({ data: { ...fields, url: sourceUrl, retrievalDate: now } }).then(() => "", (error: Error) => error.message);
      // Sem isto, o teste passaria mesmo que o erro original nunca citasse os dados.
      expect(original).toContain(record.title);

      const context: ApplyContext = { db, sourceId: record.sourceId, runId: "execucao-teste", now, baseline: false };
      const thrown = await applyRecord(context, record).then(() => null, (error: Error) => error);
      expect(thrown?.message).toBe("Falha ao gravar uma notícia (noticias-onfm).");
      expect(thrown?.message).not.toContain(record.title);
      expect(thrown?.message).not.toContain("incendio-numa-lavandaria");
      expect(thrown?.cause).toBeUndefined();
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
