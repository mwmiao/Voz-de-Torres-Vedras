import { expect, test } from "@playwright/test";

test.describe("Segurança", () => {
  test("hidrata e mostra o mapa sem erros", async ({ page }) => {
    const problems: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error" && !message.location().url.includes("tile.openstreetmap.org")) problems.push(message.text());
    });
    page.on("pageerror", (error) => problems.push(error.message));
    await page.goto("/seguranca");
    await expect(page.locator(".leaflet-container")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText("A carregar o mapa…")).toHaveCount(0);
    expect(problems.filter((text) => !text.includes("tile.openstreetmap.org"))).toEqual([]);
  });

  test("o marcador mostra a ocorrência na lista", async ({ page }) => {
    await page.goto("/seguranca");
    const markers = page.locator(".leaflet-marker-icon");
    await expect(markers).toHaveCount(1, { timeout: 15_000 });
    await markers.click();
    await expect(page.getByRole("heading", { name: "Assenta", exact: true })).toBeVisible();
    await expect(page.getByText("Localização aproximada (localidade)")).toBeVisible();
    const link = page.getByRole("link", { name: /^Ver fonte original/ });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute("href", "https://example.test/ocorrencia");
    await expect(markers).toHaveClass(/is-selected/);
    // O destaque tem de se ver também depois de um clique com o rato.
    await expect(markers).toHaveCSS("outline-style", "solid");
  });

  test("«Voltar à lista completa» devolve o foco ao marcador", async ({ page }) => {
    await page.goto("/seguranca");
    await page.locator(".leaflet-marker-icon").click({ timeout: 15_000 });
    await page.getByRole("button", { name: "Voltar à lista completa" }).click();
    await expect.poll(() => page.evaluate(() => Boolean(document.activeElement?.classList.contains("leaflet-marker-icon")))).toBe(true);
  });

  test("só com o teclado: Enter no marcador abre a lista e Escape devolve o foco", async ({ page }) => {
    await page.goto("/seguranca");
    const marker = page.locator(".leaflet-marker-icon");
    await marker.press("Enter", { timeout: 15_000 });
    await expect(page.getByRole("heading", { name: "Assenta", exact: true })).toBeFocused();
    await expect(marker).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.press("Escape");
    await expect(marker).toBeFocused();
    await expect(marker).toHaveAttribute("aria-pressed", "false");
    // O Enter em «Voltar» não pode voltar a escolher o marcador que recebe o foco.
    await marker.press("Enter");
    await page.getByRole("button", { name: "Voltar à lista completa" }).press("Enter");
    await expect(marker).toBeFocused();
    await expect(page.getByRole("heading", { name: "Lista de ocorrências" })).toBeVisible();
    await expect(marker).toHaveAttribute("aria-pressed", "false");
  });

  test("uma linha da lista abre o cartão e destaca o marcador", async ({ page }) => {
    await page.goto("/seguranca");
    const marker = page.locator(".leaflet-marker-icon");
    await expect(marker).toHaveCount(1, { timeout: 15_000 });
    await page.locator(".incident-row > summary").click();
    await expect(page.locator(".incident-row article")).toBeVisible();
    await expect(marker).toHaveClass(/is-selected/);
  });

  test("o filtro de tipo esconde a ocorrência", async ({ page }) => {
    await page.goto("/seguranca");
    await expect(page.locator(".leaflet-marker-icon")).toHaveCount(1, { timeout: 15_000 });
    await page.getByLabel("Tipo de ocorrência").selectOption("FURTO");
    await expect(page.getByText("0 ocorrências visíveis")).toBeVisible();
  });

  test("envia Content-Security-Policy sem violações", async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { __csp?: string[] };
      document.addEventListener("securitypolicyviolation", (event) => {
        w.__csp = [...(w.__csp ?? []), `${event.violatedDirective} ${event.blockedURI}`];
      });
    });
    const response = await page.goto("/seguranca");
    expect(response?.headers()["content-security-policy"]).toBeTruthy();
    await page.locator(".leaflet-marker-icon").click({ timeout: 15_000 });
    await expect(page.getByRole("heading", { name: "Assenta", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Voltar à lista completa" }).click();
    const violations = await page.evaluate(() => (window as unknown as { __csp?: string[] }).__csp ?? []);
    expect(violations).toEqual([]);
  });
});

test.describe("Segurança num telemóvel", () => {
  test.use({ viewport: { width: 390, height: 664 } });

  test("depois de escolher o marcador, nada tapa a ligação à fonte", async ({ page }) => {
    await page.goto("/seguranca");
    await page.locator(".leaflet-marker-icon").click({ timeout: 15_000 });
    const link = page.getByRole("link", { name: /^Ver fonte original/ });
    await expect(link).toBeVisible();
    await link.click({ trial: true });
  });
});
