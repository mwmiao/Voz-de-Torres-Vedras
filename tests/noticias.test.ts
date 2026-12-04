import { describe, expect, it } from "vitest";
import { newsTopic } from "../ingestion/parsers/noticias-topicos";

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
