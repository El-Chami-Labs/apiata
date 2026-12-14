import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fuehreBefehlAus, schreibeBeleg } from "../beleg.mjs";

const PFLICHT_ROUTEN = ["/", "/impressum", "/datenschutz"];
const LIGHTHOUSE_MIN_PUNKTE = 90;
const STANDARD_URL = "http://127.0.0.1:4321";

/**
 * Sucht eine verfügbare Chrome/Chromium-Binary für Lighthouse (System oder Playwright-Cache).
 * @returns {string | null}
 */
function findeChromePfad() {
  if (process.env.CHROME_PATH && existsSync(process.env.CHROME_PATH)) {
    return process.env.CHROME_PATH;
  }

  const systemKandidaten = [
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
  ];
  for (const kandidat of systemKandidaten) {
    if (existsSync(kandidat)) {
      return kandidat;
    }
  }

  const playwrightCache = path.join(os.homedir(), ".cache", "ms-playwright");
  if (existsSync(playwrightCache)) {
    const eintraege = readdirSync(playwrightCache).filter((name) => name.startsWith("chromium-"));
    for (const eintrag of eintraege.sort().reverse()) {
      const pfade = [
        path.join(playwrightCache, eintrag, "chrome-linux", "chrome"),
        path.join(playwrightCache, eintrag, "chrome-linux64", "chrome"),
      ];
      for (const pfad of pfade) {
        if (existsSync(pfad)) {
          return pfad;
        }
      }
    }
  }

  return null;
}

/**
 * Wartet aktiv per HTTP-Zustandsprüfung auf Erreichbarkeit der Ziel-URL.
 * @param {string} url
 * @param {number} timeoutMs
 */
async function warteAufServer(url, timeoutMs = 30000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const antwort = await fetch(url);
      if (antwort.ok) {
        return;
      }
    } catch {
      // Server startet noch; nächster Zustandsabruf erfolgt kurz danach
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`Lokaler Vorschau-Server antwortete nicht rechtzeitig auf ${url}.`);
}

/**
 * Prüft Pflichtrouten und alle internen <a href>-Links auf HTTP 200.
 * @param {string} basisUrl
 * @returns {Promise<{ ok: boolean; geprueft: number; fehler: string[] }>}
 */
async function pruefeToteLinks(basisUrl) {
  const basis = new URL(basisUrl);
  /** @type {string[]} */
  const warteschlange = [...PFLICHT_ROUTEN];
  /** @type {Set<string>} */
  const besucht = new Set();
  /** @type {string[]} */
  const fehler = [];

  while (warteschlange.length > 0) {
    const pfad = warteschlange.shift();
    if (!pfad || besucht.has(pfad)) {
      continue;
    }
    besucht.add(pfad);

    const ziel = new URL(pfad, basis);
    let antwort;
    try {
      antwort = await fetch(ziel);
    } catch (err) {
      const nachricht = err instanceof Error ? err.message : String(err);
      fehler.push(`Anfrage fehlgeschlagen für ${ziel.href}: ${nachricht}`);
      continue;
    }

    if (antwort.status !== 200) {
      fehler.push(`Toter Link: ${ziel.pathname} lieferte HTTP ${antwort.status}`);
      continue;
    }

    const typ = antwort.headers.get("content-type") ?? "";
    if (!typ.includes("text/html")) {
      continue;
    }

    const html = await antwort.text();
    const linkMuster = /<a\b[^>]*\bhref=["']([^"']+)["']/gi;
    let treffer = linkMuster.exec(html);
    while (treffer !== null) {
      const rohHref = (treffer[1] ?? "").trim();
      if (
        rohHref.length > 0 &&
        !rohHref.startsWith("#") &&
        !rohHref.startsWith("mailto:") &&
        !rohHref.startsWith("tel:") &&
        !rohHref.startsWith("javascript:")
      ) {
        const aufgeloest = new URL(rohHref, ziel);
        if (aufgeloest.origin === basis.origin) {
          const zielPfad = `${aufgeloest.pathname}${aufgeloest.search}`;
          if (!besucht.has(zielPfad)) {
            warteschlange.push(zielPfad);
          }
        }
      }
      treffer = linkMuster.exec(html);
    }
  }

  return { ok: fehler.length === 0, geprueft: besucht.size, fehler };
}

/**
 * Berechnet den Median einer nicht-leeren Zahlenliste.
 * @param {number[]} werte
 * @returns {number}
 */
function median(werte) {
  const sortiert = [...werte].sort((a, b) => a - b);
  const mitte = Math.floor(sortiert.length / 2);
  if (sortiert.length % 2 === 1) {
    return sortiert[mitte] ?? 0;
  }
  return Math.round(((sortiert[mitte - 1] ?? 0) + (sortiert[mitte] ?? 0)) / 2);
}

/**
 * Führt Lighthouse (Median aus 3 Läufen gegen Einzel-Ausreißer) für Handy oder Rechner aus
 * und prüft die Schwellwerte >= 90.
 * @param {string} zielUrl
 * @param {"handy" | "rechner"} profil
 * @param {string} berichtPfad
 * @param {string | null} chromePfad
 */
function fuehreLighthouseAus(zielUrl, profil, berichtPfad, chromePfad) {
  const laeufe = 3;
  const kategorien = ["performance", "accessibility", "seo"];
  /** @type {Record<string, number[]>} */
  const messwerte = { performance: [], accessibility: [], seo: [] };
  let gesamtDauerMs = 0;

  const env = { ...process.env };
  if (chromePfad) {
    env.CHROME_PATH = chromePfad;
  }

  for (let durchlauf = 1; durchlauf <= laeufe; durchlauf += 1) {
    const args = [
      "lighthouse",
      zielUrl,
      "--only-categories=performance,accessibility,seo",
      "--output=json",
      `--output-path=${berichtPfad}`,
      "--quiet",
      "--chrome-flags=--headless=new --no-sandbox --disable-gpu --disable-dev-shm-usage",
    ];
    if (profil === "rechner") {
      args.push("--preset=desktop");
    }

    const lauf = fuehreBefehlAus(`Lighthouse (${profil} ${durchlauf}/${laeufe})`, "npx", args, {
      env,
    });
    gesamtDauerMs += lauf.schritt.dauerMs;
    if (lauf.code !== 0 || !existsSync(berichtPfad)) {
      return {
        ok: false,
        schritt: {
          ...lauf.schritt,
          name: `Lighthouse (${profil})`,
          dauerMs: gesamtDauerMs,
          status: /** @type {"rot"} */ ("rot"),
        },
      };
    }

    const bericht = JSON.parse(readFileSync(berichtPfad, "utf8"));
    if (bericht.runtimeError && bericht.runtimeError.code) {
      console.error(
        `FEHLER [lighthouse-${profil}]: Laufzeitfehler ${bericht.runtimeError.code}: ${bericht.runtimeError.message}`,
      );
      return {
        ok: false,
        schritt: {
          ...lauf.schritt,
          name: `Lighthouse (${profil})`,
          dauerMs: gesamtDauerMs,
          status: /** @type {"rot"} */ ("rot"),
        },
      };
    }

    for (const kategorie of kategorien) {
      const rohWert = bericht.categories?.[kategorie]?.score;
      const punkte = typeof rohWert === "number" ? Math.round(rohWert * 100) : 0;
      messwerte[kategorie]?.push(punkte);
    }
  }

  let unterschritten = false;
  const werte = [];

  for (const kategorie of kategorien) {
    const punkte = median(messwerte[kategorie] ?? [0]);
    werte.push(`${kategorie}=${punkte}`);
    if (punkte < LIGHTHOUSE_MIN_PUNKTE) {
      unterschritten = true;
      console.error(
        `FEHLER [lighthouse-${profil}]: Median "${kategorie}" liegt bei ${punkte} (erforderlich >= ${LIGHTHOUSE_MIN_PUNKTE}).`,
      );
    }
  }

  console.log(`Lighthouse (${profil}): ${werte.join(", ")}`);
  return {
    ok: !unterschritten,
    schritt: {
      name: `Lighthouse (${profil})`,
      befehl: `npx lighthouse ${zielUrl} (${profil}, Median aus ${laeufe} Läufen)`,
      status: /** @type {"gruen" | "rot"} */ (unterschritten ? "rot" : "gruen"),
      warnungen: unterschritten ? 1 : 0,
      dauerMs: gesamtDauerMs,
    },
  };
}

/**
 * Beendet den lokalen Vorschau-Server sauber.
 * @param {import("node:child_process").ChildProcess | null} server
 */
async function beendeServer(server) {
  if (!server || server.exitCode !== null) {
    return;
  }
  server.kill("SIGTERM");
  await new Promise((resolve) => {
    const timer = setTimeout(() => {
      if (server.exitCode === null) {
        server.kill("SIGKILL");
      }
      resolve(undefined);
    }, 3000);
    server.once("exit", () => {
      clearTimeout(timer);
      resolve(undefined);
    });
  });
}

async function haupt() {
  const start = Date.now();
  const args = process.argv.slice(2);
  let zielUrl = process.env.PREVIEW_URL?.trim() || "";

  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === "--url" && args[i + 1] !== undefined) {
      zielUrl = args[i + 1].trim();
      i += 1;
    }
  }

  const schritte = [];
  let fehlgeschlagen = false;
  let lokalerServer = null;

  try {
    if (!zielUrl) {
      zielUrl = STANDARD_URL;
      if (!existsSync(path.resolve(process.cwd(), "dist"))) {
        const build = fuehreBefehlAus("Build (Astro)", "npm", ["run", "build"]);
        schritte.push(build.schritt);
        if (build.code !== 0) {
          fehlgeschlagen = true;
        }
      }

      if (!fehlgeschlagen) {
        console.log(`\n==> [Vorschau-Server] Starte Astro Preview auf ${zielUrl}`);
        lokalerServer = spawn(
          "npx",
          ["astro", "preview", "--host", "127.0.0.1", "--port", "4321"],
          {
            stdio: "ignore",
            env: process.env,
          },
        );
        await warteAufServer(zielUrl, 30000);
      }
    }

    if (!fehlgeschlagen) {
      const linkStart = Date.now();
      console.log(`\n==> [Tote Links] Prüfe Routen & interne Links auf ${zielUrl}`);
      const linkErgebnis = await pruefeToteLinks(zielUrl);
      for (const eintrag of linkErgebnis.fehler) {
        console.error(`FEHLER [tote-links]: ${eintrag}`);
      }
      if (linkErgebnis.ok) {
        console.log(`Link-Prüfung bestanden | ${linkErgebnis.geprueft} interne Ziele HTTP 200`);
      } else {
        fehlgeschlagen = true;
      }
      schritte.push({
        name: "Tote Links",
        befehl: `Link-Prüfung (${zielUrl})`,
        status: linkErgebnis.ok ? "gruen" : "rot",
        warnungen: linkErgebnis.fehler.length,
        dauerMs: Date.now() - linkStart,
      });
    }

    if (!fehlgeschlagen) {
      const berichteOrdner = path.resolve(process.cwd(), "reports");
      mkdirSync(berichteOrdner, { recursive: true });
      const chromePfad = findeChromePfad();
      if (chromePfad) {
        console.log(`Verwende Chrome/Chromium für Lighthouse: ${chromePfad}`);
      }

      const handy = fuehreLighthouseAus(
        zielUrl,
        "handy",
        path.join(berichteOrdner, "lighthouse-handy.json"),
        chromePfad,
      );
      schritte.push(handy.schritt);
      if (!handy.ok) {
        fehlgeschlagen = true;
      }

      if (!fehlgeschlagen) {
        const rechner = fuehreLighthouseAus(
          zielUrl,
          "rechner",
          path.join(berichteOrdner, "lighthouse-rechner.json"),
          chromePfad,
        );
        schritte.push(rechner.schritt);
        if (!rechner.ok) {
          fehlgeschlagen = true;
        }
      }
    }
  } catch (fehler) {
    const nachricht = fehler instanceof Error ? fehler.message : String(fehler);
    console.error(`FEHLER [gate3]: ${nachricht}`);
    fehlgeschlagen = true;
  } finally {
    await beendeServer(lokalerServer);
  }

  const dauerSekunden = (Date.now() - start) / 1000;
  if (dauerSekunden >= 900) {
    fehlgeschlagen = true;
    console.error(
      `FEHLER [gate3]: Zeitgrenze von 900s überschritten (${dauerSekunden.toFixed(2)}s).`,
    );
  }
  const status = fehlgeschlagen ? "rot" : "gruen";
  schreibeBeleg({
    gate: "gate3",
    status,
    warnungen: fehlgeschlagen ? 1 : 0,
    dauerSekunden,
    schritte,
  });

  if (status !== "gruen") {
    process.exit(1);
  }
  process.exit(0);
}

haupt();
