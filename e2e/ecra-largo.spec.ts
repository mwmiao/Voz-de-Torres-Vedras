import { expect, test } from "@playwright/test";

test.describe("Ecrã largo (3440×1440)", () => {
  test.use({ viewport: { width: 3440, height: 1300 } });

  test("o castelo do início mantém as proporções", async ({ page }) => {
    await page.goto("/");
    const castle = page.locator("svg[data-castle]");
    // Visível e não só presente: enquanto a página chega aos poucos, o conteúdo está escondido e não tem medidas.
    await expect(castle).toBeVisible();
    // As torres (y = 56 no desenho) ficam dentro da faixa e o conjunto não se alarga com o ecrã.
    const sizes = await castle.evaluate((element) => {
      const outer = element.parentElement!.getBoundingClientRect();
      const rects = [...element.querySelectorAll(":scope > g > rect")].map((rect) => rect.getBoundingClientRect());
      return {
        top: Math.min(...rects.map((r) => r.top)) - outer.top,
        width: Math.max(...rects.map((r) => r.right)) - Math.min(...rects.map((r) => r.left)),
      };
    });
    expect(sizes.top).toBeGreaterThan(0);
    expect(sizes.width).toBeLessThan(320);
  });
});
