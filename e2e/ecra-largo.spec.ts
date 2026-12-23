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

  test("o mapa ocupa o espaço e a lista fica ao lado", async ({ page }) => {
    await page.goto("/seguranca");
    await expect(page.locator("path.leaflet-interactive").first()).toBeAttached({ timeout: 15_000 });
    const map = (await page.locator(".incident-map").boundingBox())!;
    const list = (await page.locator("section[aria-labelledby=lista-ocorrencias]").boundingBox())!;
    expect(map.width).toBeGreaterThan(1600);
    expect(map.height).toBeGreaterThan(850);
    expect(list.width).toBeGreaterThan(480);
    expect(list.width).toBeLessThan(540);
    expect(list.x).toBeGreaterThan(map.x + map.width);
  });

  test("o primeiro enquadramento do mapa é o mesmo de «Ver tudo»", async ({ page }) => {
    await page.goto("/seguranca");
    await expect(page.locator("path.leaflet-interactive").first()).toBeAttached({ timeout: 15_000 });
    await page.waitForTimeout(1000);
    const first = await page.locator(".incident-map").getAttribute("data-zoom");
    await page.getByRole("button", { name: "Ver tudo: o concelho inteiro" }).click();
    await page.waitForTimeout(1000);
    expect(await page.locator(".incident-map").getAttribute("data-zoom")).toBe(first);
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

  test("as métricas ficam em duas colunas", async ({ page }) => {
    await page.goto("/metricas");
    await expect(page.locator("#reunioes")).toBeVisible();
    const a = (await page.locator("#reunioes").boundingBox())!;
    const b = (await page.locator("#orcamento").boundingBox())!;
    expect(b.x).toBeGreaterThan(a.x + 900);
    expect(Math.abs(b.y - a.y)).toBeLessThan(10);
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
