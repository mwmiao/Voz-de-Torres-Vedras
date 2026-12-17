import { expect, test, type Locator, type Page } from "@playwright/test";

const cluster = (page: Page) => page.locator(".incident-marker--cluster");
const mapZoom = (page: Page) => page.locator(".incident-map").getAttribute("data-zoom");
const row = (page: Page, place: string) => page.locator(".incident-row").filter({ has: page.locator(".incident-row__meta", { hasText: place }) });

/** Abre a página e espera pelo grupo já com os limites desenhados e o enquadramento final. */
async function openMap(page: Page) {
  await page.goto("/seguranca");
  await expect(page.locator("path.leaflet-interactive").first()).toBeAttached({ timeout: 15_000 });
  await expect(cluster(page)).toHaveCount(1);
}

/** Escolhe o grupo e espera que o mapa se aproxime e o redesenhe. */
async function chooseGroup(page: Page, activate: (marker: Locator) => Promise<void> = (marker) => marker.click()) {
  await cluster(page).evaluate((element) => element.setAttribute("data-old", ""));
  await activate(cluster(page));
  await expect(page.locator(".incident-marker--cluster:not([data-old])")).toHaveCount(1);
}

/** Um ponto do ecrã que pertence mesmo a uma área: o centro do retângulo de um polígono pode cair fora dele. */
function pointInsideArea(page: Page) {
  return page.evaluate(() => {
    const map = document.querySelector(".incident-map")!;
    // A página desloca-se com suavidade: aqui o salto tem de ser imediato, antes de medir.
    map.scrollIntoView({ block: "center", behavior: "instant" });
    const box = map.getBoundingClientRect();
    for (let y = box.top + box.height / 4; y < box.bottom - 40; y += 12) {
      for (let x = box.left + box.width / 4; x < box.right - 80; x += 12) {
        if (document.elementFromPoint(x, y)?.matches("path.leaflet-interactive")) return { x, y };
      }
    }
    throw new Error("Nenhuma área à vista");
  });
}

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

  test("o grupo mostra a lista", async ({ page }) => {
    await openMap(page);
    await chooseGroup(page);
    await expect(page.getByText("Localização aproximada (vários lugares)")).toBeVisible();
    await expect(row(page, "Assenta")).toBeVisible();
    await expect(row(page, "Cambelas")).toBeVisible();
    const link = row(page, "Assenta").getByRole("link", { name: /^Ver fonte original/ });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute("href", "https://example.test/ocorrencia");
    await expect(cluster(page)).toHaveClass(/is-selected/);
    // O destaque tem de se ver também depois de um clique com o rato.
    await expect(cluster(page)).toHaveCSS("outline-style", "solid");
  });

  test("«Voltar à lista completa» devolve o foco ao grupo", async ({ page }) => {
    await openMap(page);
    await chooseGroup(page);
    await page.getByRole("button", { name: "Voltar à lista completa" }).click();
    await expect(cluster(page)).toBeFocused();
  });

  test("só com o teclado: Enter no grupo abre a lista e Escape devolve o foco", async ({ page }) => {
    await openMap(page);
    await chooseGroup(page, (marker) => marker.press("Enter"));
    await expect(page.getByRole("heading", { name: /Assenta|Cambelas/ })).toBeFocused();
    await expect(cluster(page)).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.press("Escape");
    await expect(cluster(page)).toBeFocused();
    await expect(cluster(page)).toHaveAttribute("aria-pressed", "false");
    // O Enter em «Voltar» não pode voltar a escolher o marcador que recebe o foco.
    await cluster(page).press("Enter");
    await page.getByRole("button", { name: "Voltar à lista completa" }).press("Enter");
    await expect(cluster(page)).toBeFocused();
    await expect(page.getByRole("heading", { name: "Lista de ocorrências" })).toBeVisible();
    await expect(cluster(page)).toHaveAttribute("aria-pressed", "false");
  });

  test("«Ver tudo» limpa a seleção e volta ao concelho inteiro", async ({ page }) => {
    await openMap(page);
    const initial = await mapZoom(page);
    await chooseGroup(page);
    await expect.poll(() => mapZoom(page)).toBe("14");
    const reset = page.getByRole("button", { name: "Ver tudo: o concelho inteiro" });
    const box = (await reset.boundingBox())!;
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
    await reset.click();
    await expect(page.getByRole("heading", { name: "Lista de ocorrências" })).toBeVisible();
    await expect.poll(() => mapZoom(page)).toBe(initial);
    await expect(reset).toBeFocused();
  });

  test("clicar numa freguesia não filtra", async ({ page }) => {
    await openMap(page);
    const point = await pointInsideArea(page);
    await page.mouse.click(point.x, point.y);
    const heading = page.getByRole("heading", { name: /^Freguesia de / });
    await expect(heading).toBeVisible();
    await expect(page.getByText("2 ocorrências visíveis")).toBeVisible();
    expect(new URL(page.url()).searchParams.has("area")).toBe(false);
    // Um segundo clique na mesma área desfaz a escolha.
    const again = await pointInsideArea(page);
    await page.mouse.click(again.x, again.y);
    await expect(page.getByRole("heading", { name: "Lista de ocorrências" })).toBeVisible();
  });

  test("a freguesia escolhida pode passar a filtro", async ({ page }) => {
    await openMap(page);
    await page.getByLabel("Tipo de ocorrência").selectOption("FURTO");
    await expect(page.getByText("0 ocorrências visíveis")).toBeVisible();
    const point = await pointInsideArea(page);
    await page.mouse.click(point.x, point.y);
    await expect(page.getByText("Sem ocorrências nesta freguesia com os filtros atuais.")).toBeVisible();
    await expect(page.getByText("Nenhuma ocorrência corresponde aos filtros escolhidos.")).toHaveCount(0);
    await page.getByRole("button", { name: "Filtrar por esta freguesia" }).click();
    await expect.poll(() => new URL(page.url()).searchParams.get("area")).toBeTruthy();
  });

  // O grupo não se desfaz nem no zoom 14: o pedido não pode ficar à espera e repor o zoom mais tarde.
  test("depois de «Mostrar no mapa», afastar o zoom mantém-se", async ({ page }) => {
    await openMap(page);
    await row(page, "Assenta").locator("summary").click();
    for (let attempt = 0; attempt < 2; attempt += 1) {
      await row(page, "Assenta").getByRole("button", { name: /^Mostrar no mapa/ }).click();
      await expect.poll(() => mapZoom(page)).toBe("14");
      await page.getByRole("button", { name: "Afastar" }).click();
      await expect.poll(() => mapZoom(page)).toBe("13");
      // Tempo para um pedido esquecido voltar a aproximar.
      await page.waitForTimeout(800);
      expect(await mapZoom(page)).toBe("13");
    }
  });

  test("uma linha da lista abre o cartão e destaca o marcador", async ({ page }) => {
    await openMap(page);
    await row(page, "Assenta").locator("summary").click();
    await expect(row(page, "Assenta").locator("article")).toBeVisible();
    await expect(cluster(page)).toHaveClass(/is-selected/);
  });

  test("o filtro de tipo esconde as ocorrências", async ({ page }) => {
    await openMap(page);
    await page.getByLabel("Tipo de ocorrência").selectOption("FURTO");
    await expect(page.getByText("0 ocorrências visíveis")).toBeVisible();
  });

  test("os filtros do endereço abrem «Mais filtros»", async ({ page }) => {
    await page.goto("/seguranca");
    await expect(page.getByLabel("Estado de verificação")).toBeHidden();
    await page.goto("/seguranca?estado=REPORTADO");
    await expect(page.getByLabel("Estado de verificação")).toBeVisible();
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
    await cluster(page).click({ timeout: 15_000 });
    await expect(page.getByText("Localização aproximada (vários lugares)")).toBeVisible();
    await page.getByRole("button", { name: "Voltar à lista completa" }).click();
    const violations = await page.evaluate(() => (window as unknown as { __csp?: string[] }).__csp ?? []);
    expect(violations).toEqual([]);
  });

  test("o mapa aparece cedo", async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await openMap(page);
    expect((await page.locator(".incident-map").boundingBox())!.y).toBeLessThan(700);
  });
});

test.describe("Segurança num telemóvel", () => {
  test.use({ viewport: { width: 390, height: 664 } });

  test("o mapa aparece cedo", async ({ page }) => {
    await openMap(page);
    expect((await page.locator(".incident-map").boundingBox())!.y).toBeLessThan(1000);
  });

  test("o primeiro enquadramento é o mesmo de «Ver tudo»", async ({ page }) => {
    await openMap(page);
    // Espera que acabem as animações antes de ler o nível de zoom.
    await page.waitForTimeout(1000);
    const first = await mapZoom(page);
    await page.getByRole("button", { name: "Ver tudo: o concelho inteiro" }).click();
    await page.waitForTimeout(1000);
    expect(await mapZoom(page)).toBe(first);
  });

  test("depois de escolher o grupo, nada tapa a ligação à fonte", async ({ page }) => {
    await openMap(page);
    await chooseGroup(page);
    const link = page.getByRole("link", { name: /^Ver fonte original/ }).first();
    await expect(link).toBeVisible();
    await link.click({ trial: true });
  });
});
