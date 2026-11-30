import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();
const names = ["azulejo", "ameias", "calcada"];
const css = readFileSync(join(root, "src/app/globals.css"), "utf8");

describe("pattern kit", () => {
  for (const name of names) {
    const file = join(root, "public/pattern", `${name}.svg`);

    it(`${name}.svg existe, é pequeno e não referencia recursos externos`, () => {
      expect(existsSync(file)).toBe(true);
      const svg = readFileSync(file, "utf8");
      expect(svg.trimStart().startsWith("<svg")).toBe(true);
      expect(svg).toContain("viewBox");
      expect(statSync(file).size).toBeLessThan(2048);
      const urls = svg.match(/https?:\/\/[^\s"')]+/g) ?? [];
      expect(urls.filter((url) => url !== "http://www.w3.org/2000/svg")).toEqual([]);
    });

    it(`globals.css usa /pattern/${name}.svg`, () => {
      expect(css).toContain(`/pattern/${name}.svg`);
    });
  }
});
