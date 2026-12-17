import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(path, "utf8");

describe("marca, cabeçalho e rodapé", () => {
  const header = read("src/components/Header.tsx");
  const footer = read("src/components/Footer.tsx");

  it("o rodapé afirma a independência", () => {
    expect(footer).toContain("Não é um serviço do Município de Torres Vedras");
    expect(footer).toContain("Não é o site oficial do Município de Torres Vedras");
  });

  it("o rodapé mantém as ligações", () => {
    for (const href of ["/resumos", "/estado-das-fontes", "/metodo", "/privacidade"]) {
      expect(footer).toContain(`href="${href}"`);
    }
  });

  it("o cabeçalho mantém as ligações principais", () => {
    expect(header).toContain('href="/"');
    for (const href of ["/alertas", "/reunioes", "/dossies", "/orcamento", "/contratos", "/camara", "/seguranca", "/metricas", "/fontes"]) {
      expect(header).toContain(`href: "${href}"`);
    }
    expect(header).toContain('action="/resumos"');
  });

  it("os ícones são autónomos e iguais", () => {
    const icon = read("public/icon.svg");
    expect(icon).not.toContain("<text");
    expect(icon).not.toMatch(/https?:\/\/(?!www\.w3\.org\/2000\/svg)/);
    expect(read("src/app/icon.svg")).toBe(icon);
  });
});
