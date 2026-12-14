import { expect, test } from "@playwright/test";

const PFLICHT_ROUTEN = ["/", "/impressum", "/datenschutz"] as const;

test.describe("Kernwege des Projekt-Fundaments", () => {
  test("Startseite lädt fehlerfrei und ohne externe Drittanbieter-Anfragen", async ({ page }) => {
    const konsolenFehler: string[] = [];
    const seitenFehler: string[] = [];
    const externeAnfragen: string[] = [];

    page.on("console", (nachricht) => {
      if (nachricht.type() === "error") {
        konsolenFehler.push(nachricht.text());
      }
    });
    page.on("pageerror", (fehler) => {
      seitenFehler.push(fehler.message);
    });
    page.on("request", (anfrage) => {
      const url = anfrage.url();
      if (url.startsWith("data:") || url.startsWith("about:")) {
        return;
      }
      const host = new URL(url).hostname;
      if (host !== "127.0.0.1" && host !== "localhost") {
        externeAnfragen.push(url);
      }
    });

    const antwort = await page.goto("/");
    expect(antwort?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("APIATA");
    expect(konsolenFehler).toEqual([]);
    expect(seitenFehler).toEqual([]);
    expect(externeAnfragen).toEqual([]);
  });

  test("Navigation zu Impressum und Datenschutz funktioniert ohne Fehler", async ({ page }) => {
    await page.goto("/");

    await page
      .getByRole("navigation", { name: "Hauptnavigation" })
      .getByRole("link", { name: "Impressum" })
      .click();
    await expect(page).toHaveURL(/\/impressum\/?$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Impressum");

    await page
      .getByRole("navigation", { name: "Hauptnavigation" })
      .getByRole("link", { name: "Datenschutz" })
      .click();
    await expect(page).toHaveURL(/\/datenschutz\/?$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Datenschutzerklärung");
  });

  test("Alle internen Links auf den Pflichtseiten liefern HTTP 200", async ({ page, request }) => {
    const gepruefteZiele = new Set<string>();

    for (const route of PFLICHT_ROUTEN) {
      await page.goto(route);
      const hrefs = await page
        .locator("a[href]")
        .evaluateAll((links) =>
          links
            .map((link) => link.getAttribute("href"))
            .filter((href): href is string => typeof href === "string" && href.startsWith("/")),
        );

      expect(hrefs.length).toBeGreaterThan(0);

      for (const href of hrefs) {
        if (gepruefteZiele.has(href)) {
          continue;
        }
        gepruefteZiele.add(href);
        const antwort = await request.get(href);
        expect(antwort.status(), `Interner Link ${href} auf ${route}`).toBe(200);
      }
    }
  });

  test("404-Seite zeigt einen klaren Rückweg zur Startseite", async ({ page }) => {
    const antwort = await page.goto("/diese-seite-existiert-nicht");
    expect(antwort?.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("404");

    await page.getByRole("link", { name: "Zurück zur Startseite" }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("APIATA");
  });

  test("Kein horizontaler Überlauf und funktionierender Skip-Link auf Desktop und Handy", async ({
    page,
  }) => {
    for (const route of PFLICHT_ROUTEN) {
      await page.goto(route);
      const ueberlauf = await page.evaluate(() => ({
        scrollBreite: document.documentElement.scrollWidth,
        fensterBreite: window.innerWidth,
      }));
      expect(ueberlauf.scrollBreite, `Horizontaler Überlauf auf ${route}`).toBeLessThanOrEqual(
        ueberlauf.fensterBreite,
      );

      const skipLink = page.locator("a.skip-link");
      await expect(skipLink).toHaveAttribute("href", "#inhalt");
      await expect(page.locator("#inhalt")).toBeVisible();
    }
  });
});
