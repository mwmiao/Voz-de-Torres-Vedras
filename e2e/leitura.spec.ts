import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 375, height: 812 } });

test.describe("Leitura no telemóvel", () => {
  test("os alertas aparecem no primeiro ecrã", async ({ page }) => {
    await page.goto("/");
    // O esqueleto de carregamento (loading.tsx) pode ainda estar no ecrã: esperar pelo conteúdo antes de medir.
    await expect(page.locator("#alertas-ativos")).toBeVisible();
    const box = await page.locator("#alertas-ativos").boundingBox();
    expect(box!.y).toBeLessThan(760);
  });

  test("as decisões vêm antes das reuniões", async ({ page }) => {
    await page.goto("/reunioes");
    await expect(page.locator("#reunioes")).toBeVisible();
    const decisions = await page.locator("#decisoes").boundingBox();
    const meetings = await page.locator("#reunioes").boundingBox();
    expect(decisions!.y).toBeLessThan(meetings!.y);
  });

  test("o total dos contratos vem antes dos filtros", async ({ page }) => {
    await page.goto("/contratos");
    await expect(page.locator("main form[role=search]")).toBeVisible();
    const total = await page.locator("main dl").first().boundingBox();
    const filters = await page.locator("main form[role=search]").boundingBox();
    expect(total!.y).toBeLessThan(filters!.y);
  });
});
