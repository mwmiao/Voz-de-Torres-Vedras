import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const source = readFileSync("src/app/page.tsx", "utf8");

describe("home page markup", () => {
  it("has exactly one h1", () => {
    expect(source.match(/<h1[\s>]/g)).toHaveLength(1);
  });

  it("keeps every aria-labelledby target", () => {
    for (const id of ["alertas-ativos", "reunioes-proximas", "ultimas", "numeros", "decisoes-recentes", "contratos-recentes"]) {
      expect(source).toContain(`aria-labelledby="${id}"`);
      expect(source).toContain(`id="${id}"`);
    }
  });

  it("lists five task links", () => {
    const start = source.indexOf("const TASKS");
    const tasks = source.slice(start, source.indexOf("];", start));
    expect(tasks.match(/href: "/g)).toHaveLength(5);
  });
});
