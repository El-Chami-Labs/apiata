import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const EXAKTE_VERSION = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;
const VERBOTENE_LIZENZ = /(?:^|[^A-Za-z])(A?GPL)(?:v?\d|[-+.\s)]|$)/i;
const LGPL_MUSTER = /(?:^|[^A-Za-z])LGPL(?:v?\d|[-+.\s)]|$)/i;

/**
 * Prüft, ob ein SPDX-Lizenzausdruck GPL oder AGPL erzwingt (OR-Alternativen werden respektiert).
 * @param {string} lizenzAusdruck
 * @returns {boolean}
 */
function erzwingtVerboteneLizenz(lizenzAusdruck) {
  const bereinigt = lizenzAusdruck.trim().replace(/^\(+|\)+$/g, "");
  if (bereinigt.length === 0) {
    return false;
  }

  const alternativen = bereinigt.split(/\s+OR\s+/i);
  if (alternativen.length > 1) {
    return alternativen.every((teil) => VERBOTENE_LIZENZ.test(teil.trim()));
  }

  return VERBOTENE_LIZENZ.test(bereinigt);
}

/**
 * Extrahiert den Lizenz-String aus einem package.json-Objekt.
 * @param {Record<string, unknown>} pkg
 * @returns {string}
 */
function lesePaketLizenz(pkg) {
  if (typeof pkg.license === "string") {
    return pkg.license;
  }
  if (pkg.license && typeof pkg.license === "object" && "type" in pkg.license) {
    const typ = pkg.license.type;
    if (typeof typ === "string") {
      return typ;
    }
  }
  if (Array.isArray(pkg.licenses)) {
    return pkg.licenses
      .map((eintrag) => {
        if (typeof eintrag === "string") {
          return eintrag;
        }
        if (eintrag && typeof eintrag === "object" && "type" in eintrag) {
          return String(eintrag.type);
        }
        return "";
      })
      .filter(Boolean)
      .join(" OR ");
  }
  return "";
}

/**
 * Durchsucht node_modules rekursiv nach installierten Paketen mit verbotener Lizenz.
 * @param {string} nodeModulesPfad
 * @param {string[]} fehler
 * @param {Set<string>} besucht
 */
function pruefeInstalliertePakete(nodeModulesPfad, fehler, besucht) {
  if (!existsSync(nodeModulesPfad)) {
    return;
  }

  const eintraege = readdirSync(nodeModulesPfad, { withFileTypes: true });
  for (const eintrag of eintraege) {
    if (!eintrag.isDirectory() || eintrag.name.startsWith(".")) {
      continue;
    }
    const vollPfad = path.join(nodeModulesPfad, eintrag.name);
    if (eintrag.name.startsWith("@")) {
      pruefeInstalliertePakete(vollPfad, fehler, besucht);
      continue;
    }

    const pkgPfad = path.join(vollPfad, "package.json");
    if (existsSync(pkgPfad) && !besucht.has(pkgPfad)) {
      besucht.add(pkgPfad);
      try {
        const pkg = JSON.parse(readFileSync(pkgPfad, "utf8"));
        const name = typeof pkg.name === "string" ? pkg.name : eintrag.name;
        const version = typeof pkg.version === "string" ? pkg.version : "unbekannt";
        const lizenz = lesePaketLizenz(pkg);
        if (lizenz && erzwingtVerboteneLizenz(lizenz)) {
          fehler.push(`Installiertes Paket "${name}@${version}" nutzt verbotene Lizenz: ${lizenz}`);
        }
      } catch (err) {
        const nachricht = err instanceof Error ? err.message : String(err);
        fehler.push(`Konnte ${pkgPfad} nicht lesen: ${nachricht}`);
      }
    }

    const verschachtelt = path.join(vollPfad, "node_modules");
    if (existsSync(verschachtelt)) {
      pruefeInstalliertePakete(verschachtelt, fehler, besucht);
    }
  }
}

/**
 * Prüft package.json, bau/fremdteile.json, installierte Pakete und THIRD_PARTY_NOTICES.
 * @param {string} [cwd]
 * @returns {{ ok: boolean; fehler: string[]; warnungen: string[]; gepruefteEintraege: number }}
 */
export function pruefeLizenzen(cwd = process.cwd()) {
  /** @type {string[]} */
  const fehler = [];
  /** @type {string[]} */
  const warnungen = [];

  const pkgPfad = path.join(cwd, "package.json");
  const fremdteilePfad = path.join(cwd, "bau", "fremdteile.json");
  const noticesPfad = path.join(cwd, "THIRD_PARTY_NOTICES");

  if (!existsSync(pkgPfad)) {
    fehler.push(`package.json fehlt: ${pkgPfad}`);
    return { ok: false, fehler, warnungen, gepruefteEintraege: 0 };
  }
  if (!existsSync(fremdteilePfad)) {
    fehler.push(`bau/fremdteile.json fehlt: ${fremdteilePfad}`);
    return { ok: false, fehler, warnungen, gepruefteEintraege: 0 };
  }

  const pkg = JSON.parse(readFileSync(pkgPfad, "utf8"));
  const fremdteileDaten = JSON.parse(readFileSync(fremdteilePfad, "utf8"));
  const eintraege = Array.isArray(fremdteileDaten)
    ? fremdteileDaten
    : Array.isArray(fremdteileDaten.eintraege)
      ? fremdteileDaten.eintraege
      : Array.isArray(fremdteileDaten.fremdteile)
        ? fremdteileDaten.fremdteile
        : null;

  if (!eintraege) {
    fehler.push('bau/fremdteile.json enthält kein gültiges Array unter "eintraege".');
    return { ok: false, fehler, warnungen, gepruefteEintraege: 0 };
  }

  /** @type {Map<string, Record<string, unknown>>} */
  const fremdteilKarte = new Map();
  for (const eintrag of eintraege) {
    if (!eintrag || typeof eintrag !== "object") {
      fehler.push("Ungültiger Eintrag in bau/fremdteile.json (kein Objekt).");
      continue;
    }
    const pflichtFelder = ["name", "version", "lizenz", "groesse", "zweck", "begruendung"];
    for (const feld of pflichtFelder) {
      if (typeof eintrag[feld] !== "string" || eintrag[feld].trim().length === 0) {
        fehler.push(
          `Eintrag "${String(eintrag.name ?? "unbekannt")}" in bau/fremdteile.json: Pflichtfeld "${feld}" fehlt oder ist leer.`,
        );
      }
    }
    if (
      typeof eintrag.groesse === "string" &&
      /(?:wird\s+im\s+ci|platzhalter|\btbd\b|\btodo\b)/i.test(eintrag.groesse)
    ) {
      fehler.push(
        `Eintrag "${String(eintrag.name ?? "unbekannt")}" in bau/fremdteile.json: Feld "groesse" enthält noch einen Platzhalter ("${eintrag.groesse}").`,
      );
    }

    if (typeof eintrag.name === "string") {
      if (fremdteilKarte.has(eintrag.name)) {
        fehler.push(`Doppelter Eintrag "${eintrag.name}" in bau/fremdteile.json.`);
      }
      fremdteilKarte.set(eintrag.name, eintrag);
    }

    if (typeof eintrag.lizenz === "string") {
      if (erzwingtVerboteneLizenz(eintrag.lizenz)) {
        fehler.push(
          `Verbotene Lizenz in bau/fremdteile.json für "${String(eintrag.name)}": ${eintrag.lizenz}`,
        );
      } else if (LGPL_MUSTER.test(eintrag.lizenz)) {
        warnungen.push(
          `LGPL-Prüffall in bau/fremdteile.json für "${String(eintrag.name)}": ${eintrag.lizenz}`,
        );
      }
    }
  }

  const alleAbhaengigkeiten = {
    ...(pkg.dependencies ?? {}),
    ...(pkg.devDependencies ?? {}),
  };

  for (const [name, version] of Object.entries(alleAbhaengigkeiten)) {
    if (typeof version !== "string" || !EXAKTE_VERSION.test(version)) {
      fehler.push(
        `Paket "${name}" in package.json hat keine exakte Version ("${String(version)}"). Kein ^, ~, * oder latest erlaubt.`,
      );
    }

    const eintrag = fremdteilKarte.get(name);
    if (!eintrag) {
      fehler.push(
        `Paket "${name}@${String(version)}" aus package.json fehlt in bau/fremdteile.json.`,
      );
      continue;
    }
    if (eintrag.version !== version) {
      fehler.push(
        `Versionsabweichung für "${name}": package.json="${String(version)}" vs. bau/fremdteile.json="${String(eintrag.version)}".`,
      );
    }
  }

  for (const [name, version] of Object.entries(pkg.overrides ?? {})) {
    if (typeof version !== "string" || !EXAKTE_VERSION.test(version)) {
      fehler.push(
        `Override "${name}" in package.json hat keine exakte Version ("${String(version)}").`,
      );
    }
  }

  const nodeModulesPfad = path.join(cwd, "node_modules");
  if (existsSync(nodeModulesPfad)) {
    pruefeInstalliertePakete(nodeModulesPfad, fehler, new Set());
  }

  if (!existsSync(noticesPfad)) {
    fehler.push(`THIRD_PARTY_NOTICES fehlt: ${noticesPfad}`);
  } else {
    const noticesText = readFileSync(noticesPfad, "utf8");
    for (const name of fremdteilKarte.keys()) {
      if (!noticesText.includes(name)) {
        fehler.push(`Fremdteil "${name}" aus bau/fremdteile.json fehlt in THIRD_PARTY_NOTICES.`);
      }
    }
  }

  return {
    ok: fehler.length === 0 && warnungen.length === 0,
    fehler,
    warnungen,
    gepruefteEintraege: fremdteilKarte.size,
  };
}

function haupt() {
  const ergebnis = pruefeLizenzen(process.cwd());

  for (const warnung of ergebnis.warnungen) {
    console.warn(`WARNUNG [lizenzen]: ${warnung}`);
  }
  for (const eintrag of ergebnis.fehler) {
    console.error(`FEHLER [lizenzen]: ${eintrag}`);
  }

  if (!ergebnis.ok) {
    console.error(
      `Lizenz- und Fremdteile-Prüfung fehlgeschlagen | ${ergebnis.fehler.length} Fehler | ${ergebnis.warnungen.length} Warnungen`,
    );
    process.exit(1);
  }

  console.log(
    `Lizenz- und Fremdteile-Prüfung bestanden | ${ergebnis.gepruefteEintraege} Einträge | 0 Warnungen`,
  );
  process.exit(0);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  haupt();
}
