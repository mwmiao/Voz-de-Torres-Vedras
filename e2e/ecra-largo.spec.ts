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

  for (const [path, heading] of [["/contratos", "#lista"], ["/reunioes", "#decisoes"]] as const) {
    test(`${path} tem os filtros ao lado da lista`, async ({ page }) => {
      await page.goto(path);
      await expect(page.locator("main form[role=search]")).toBeVisible();
      const form = (await page.locator("main form[role=search]").boundingBox())!;
      expect(form.width).toBeLessThan(360);
      const status = path === "/reunioes" ? page.locator("nav[aria-label='Decisões por estado']") : page.locator(heading);
      expect((await status.boundingBox())!.x).toBeGreaterThan(form.x + form.width);
      expect((await status.boundingBox())!.y).toBeLessThan(650);
    });
  }
});

test.describe("Ecrã de portátil", () => {
  test.use({ viewport: { width: 1366, height: 768 } });

  test("a largura fica como antes", async ({ page }) => {
    await page.goto("/");
    expect((await page.locator("header > div").first().boundingBox())!.width).toBe(1152);
  });
});
