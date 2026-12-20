import { expect, test } from "@playwright/test";

test.describe("Ecrã largo (3440×1440)", () => {
  test.use({ viewport: { width: 3440, height: 1300 } });

  for (const path of ["/", "/contratos", "/reunioes", "/seguranca", "/metricas", "/camara"]) {
    test(`${path} usa a largura do ecrã sem deslocamento horizontal`, async ({ page }) => {
      await page.goto(path);
      await expect(page.locator("main h1")).toBeVisible();
      const header = (await page.locator("header > div").first().boundingBox())!;
      expect(header.width).toBeGreaterThan(2200);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    });
  }

  test("o cabeçalho cabe numa linha", async ({ page }) => {
    await page.goto("/");
    expect((await page.locator("header").boundingBox())!.height).toBeLessThan(95);
  });

  test("o início mostra três colunas", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("#alertas-ativos")).toBeVisible();
    const a = (await page.locator("#alertas-ativos").boundingBox())!;
    const b = (await page.locator("#ultimas").boundingBox())!;
    const c = (await page.locator("#numeros").boundingBox())!;
    expect(b.x).toBeGreaterThan(a.x + 500);
    expect(c.x).toBeGreaterThan(b.x + 500);
    expect(Math.max(a.y, b.y, c.y) - Math.min(a.y, b.y, c.y)).toBeLessThan(80);
  });
});

test.describe("Ecrã de portátil", () => {
  test.use({ viewport: { width: 1366, height: 768 } });

  test("a largura fica como antes", async ({ page }) => {
    await page.goto("/");
    expect((await page.locator("header > div").first().boundingBox())!.width).toBe(1152);
  });
});
