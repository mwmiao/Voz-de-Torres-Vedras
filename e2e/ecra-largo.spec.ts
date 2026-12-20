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
});

test.describe("Ecrã de portátil", () => {
  test.use({ viewport: { width: 1366, height: 768 } });

  test("a largura fica como antes", async ({ page }) => {
    await page.goto("/");
    expect((await page.locator("header > div").first().boundingBox())!.width).toBe(1152);
  });
});

test.describe("Páginas de leitura", () => {
  for (const width of [375, 1366, 1920, 3440]) {
    for (const path of ["/privacidade", "/metodo"]) {
      test(`${path} alinha o texto com o título a ${width} px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await page.goto(path);
        const heading = (await page.locator("main h1").boundingBox())!;
        const body = (await page.locator("main h2").first().boundingBox())!;
        expect(Math.abs(body.x - heading.x)).toBeLessThan(1);
        // A coluna de leitura continua estreita (48rem).
        expect(body.width).toBeLessThanOrEqual(768);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
      });
    }
  }
});
