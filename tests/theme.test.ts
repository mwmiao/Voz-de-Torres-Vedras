import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8");
const theme = css.slice(css.indexOf("@theme"), css.indexOf("}", css.indexOf("@theme")));

const colors: Record<string, string> = {};
for (const m of theme.matchAll(/--color-([a-z-]+):\s*(#[0-9a-fA-F]{6});/g)) colors[m[1]] = m[2];

function luminance(hex: string): number {
  const channel = (i: number) => {
    const c = parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(0) + 0.7152 * channel(1) + 0.0722 * channel(2);
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

function ratio(fg: string, bg: string): number {
  expect(colors[fg], `missing token --color-${fg}`).toBeDefined();
  expect(colors[bg], `missing token --color-${bg}`).toBeDefined();
  return contrast(colors[fg], colors[bg]);
}

const textPairs: [string, string][] = [
  ["ink", "paper"],
  ["ink", "surface"],
  ["muted", "paper"],
  ["muted", "surface"],
  ["record", "paper"],
  ["record", "surface"],
  ["record", "record-soft"],
  ["editorial", "editorial-soft"],
  ["telha", "paper"],
  ["telha", "telha-soft"],
  ["surface", "record"],
  ["surface", "telha"],
  ["attention", "attention-soft"],
  ["important", "important-soft"],
  ["critical", "critical-soft"],
];

describe("theme contrast", () => {
  it.each(textPairs)("%s on %s is at least 4.5:1", (fg, bg) => {
    const r = ratio(fg, bg);
    expect(r, `${fg} on ${bg} is ${r.toFixed(2)}:1`).toBeGreaterThanOrEqual(4.5);
  });

  it("edge on surface is at least 3:1 (non-text UI)", () => {
    const r = ratio("edge", "surface");
    expect(r, `edge on surface is ${r.toFixed(2)}:1`).toBeGreaterThanOrEqual(3);
  });
});
