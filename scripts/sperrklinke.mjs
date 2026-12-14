import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const PFLICHT_WERKZEUGE = ["prettier", "eslint", "typen", "knip", "jscpd", "npmAudit", "gitleaks"];

/**
 * @typedef {object} SperrklinkenErgebnis
 * @property {boolean} ok
 * @property {string[]} verletzungen
 * @property {string[]} absenkHinweise
 * @property {Record<string, number>} grenzen
 */

/**
 * Liest und validiert bau/altbestand.json.
 * @param {string} altbestandPfad
 * @returns {Record<string, number>}
 */
function ladeGrenzen(altbestandPfad) {
  if (!existsSync(altbestandPfad)) {
    throw new Error(`Altbestand-Datei fehlt: ${altbestandPfad}`);
  }

  let daten;
  try {
    daten = JSON.parse(readFileSync(altbestandPfad, "utf8"));
  } catch (fehler) {
    const nachricht = fehler instanceof Error ? fehler.message : String(fehler);
    throw new Error(`Altbestand-Datei ist kein gültiges JSON (${altbestandPfad}): ${nachricht}`, {
      cause: fehler,
    });
  }

  if (
    !daten ||
    typeof daten !== "object" ||
    !daten.werkzeugGrenzen ||
    typeof daten.werkzeugGrenzen !== "object" ||
    Array.isArray(daten.werkzeugGrenzen)
  ) {
    throw new Error(
      `Ungültiges Schema in ${altbestandPfad}: Feld "werkzeugGrenzen" fehlt oder ist kein Objekt.`,
    );
  }

  /** @type {Record<string, number>} */
  const grenzen = {};
  for (const [name, wert] of Object.entries(daten.werkzeugGrenzen)) {
    if (typeof wert !== "number" || !Number.isInteger(wert) || wert < 0) {
      throw new Error(
        `Ungültige Grenze für "${name}" in ${altbestandPfad}: erwartet ganze Zahl >= 0.`,
      );
    }
    grenzen[name] = wert;
  }

  for (const pflicht of PFLICHT_WERKZEUGE) {
    if (!(pflicht in grenzen)) {
      throw new Error(`Pflicht-Werkzeug "${pflicht}" fehlt in ${altbestandPfad}.`);
    }
  }

  return grenzen;
}

/**
 * Vergleicht aktuelle Warnungszahlen je Werkzeug gegen bau/altbestand.json.
 * @param {Record<string, number>} ergebnisse
 * @param {string} [altbestandPfad]
 * @returns {SperrklinkenErgebnis}
 */
export function pruefeSperrklinke(
  ergebnisse,
  altbestandPfad = path.resolve(process.cwd(), "bau", "altbestand.json"),
) {
  const grenzen = ladeGrenzen(altbestandPfad);
  /** @type {string[]} */
  const verletzungen = [];
  /** @type {string[]} */
  const absenkHinweise = [];

  for (const [werkzeug, aktuell] of Object.entries(ergebnisse)) {
    if (!(werkzeug in grenzen)) {
      verletzungen.push(`Unbekanntes Werkzeug "${werkzeug}" (nicht in bau/altbestand.json).`);
      continue;
    }
    if (typeof aktuell !== "number" || !Number.isInteger(aktuell) || aktuell < 0) {
      verletzungen.push(`Ungültige Warnungszahl für "${werkzeug}": ${String(aktuell)}.`);
      continue;
    }

    const grenze = grenzen[werkzeug];
    if (aktuell > grenze) {
      verletzungen.push(
        `Sperrklinke verletzt bei "${werkzeug}": ${aktuell} Warnungen > Grenze ${grenze}.`,
      );
    } else if (aktuell < grenze) {
      absenkHinweise.push(
        `Hinweis: "${werkzeug}" hat ${aktuell} Warnungen (Grenze ${grenze}) – ` +
          `bitte Grenze in bau/altbestand.json absenken.`,
      );
    }
  }

  return {
    ok: verletzungen.length === 0,
    verletzungen,
    absenkHinweise,
    grenzen,
  };
}

function haupt() {
  const args = process.argv.slice(2);
  let altbestandPfad = path.resolve(process.cwd(), "bau", "altbestand.json");
  let ergebnisseJson = null;

  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === "--datei" && args[i + 1]) {
      altbestandPfad = path.resolve(args[i + 1]);
      i += 1;
    } else if (args[i] === "--ergebnisse" && args[i + 1]) {
      ergebnisseJson = args[i + 1];
      i += 1;
    }
  }

  try {
    const grenzen = ladeGrenzen(altbestandPfad);
    if (ergebnisseJson !== null) {
      const ergebnisse = JSON.parse(ergebnisseJson);
      const pruefung = pruefeSperrklinke(ergebnisse, altbestandPfad);
      for (const hinweis of pruefung.absenkHinweise) {
        console.log(hinweis);
      }
      if (!pruefung.ok) {
        for (const fehler of pruefung.verletzungen) {
          console.error(fehler);
        }
        process.exit(1);
      }
      console.log("Sperrklinke bestanden | 0 Verletzungen");
      process.exit(0);
    }

    const anzahl = Object.keys(grenzen).length;
    console.log(
      `Sperrklinke gültig (${altbestandPfad}) | ${anzahl} Werkzeuge geprüft | 0 Warnungen`,
    );
    process.exit(0);
  } catch (fehler) {
    const nachricht = fehler instanceof Error ? fehler.message : String(fehler);
    console.error(`Sperrklinke fehlgeschlagen: ${nachricht}`);
    process.exit(1);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  haupt();
}
