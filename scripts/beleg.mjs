import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";

/**
 * @typedef {object} SchrittErgebnis
 * @property {string} name
 * @property {string} befehl
 * @property {"gruen" | "rot"} status
 * @property {number} warnungen
 * @property {number} dauerMs
 */

/**
 * @typedef {object} VersiegelterBeleg
 * @property {string} gate
 * @property {"gruen" | "rot"} status
 * @property {string} commit
 * @property {string} arbeitsbaumHash
 * @property {number} warnungen
 * @property {number} dauerSekunden
 * @property {SchrittErgebnis[]} schritte
 * @property {string} zeitstempel
 */

/**
 * Ermittelt den aktuellen Git-HEAD-Commit oder "uncommitted", falls noch kein Commit existiert.
 * @param {string} [cwd]
 * @returns {string}
 */
export function ermittleGitCommit(cwd = process.cwd()) {
  const ergebnis = spawnSync("git", ["rev-parse", "HEAD"], {
    cwd,
    encoding: "utf8",
  });
  if (ergebnis.status === 0 && ergebnis.stdout.trim().length > 0) {
    return ergebnis.stdout.trim();
  }
  return "uncommitted";
}

/**
 * Berechnet einen stabilen SHA-256-Hash über Arbeitsbaum-Status und Diff ohne bau/belege/.
 * @param {string} [cwd]
 * @returns {string}
 */
export function ermittleArbeitsbaumHash(cwd = process.cwd()) {
  const statusErgebnis = spawnSync("git", ["status", "--porcelain=v1", "-uall"], {
    cwd,
    encoding: "utf8",
  });
  const gefilterterStatus =
    statusErgebnis.status === 0
      ? statusErgebnis.stdout
          .split(/\r?\n/)
          .filter((zeile) => {
            const pfadTeil = zeile.slice(3).trim();
            return (
              zeile.length > 0 && !pfadTeil.startsWith("bau/belege/") && pfadTeil !== "bau/belege"
            );
          })
          .join("\n")
      : "";

  const diffHead = spawnSync("git", ["diff", "HEAD", "--", ".", ":!bau/belege"], {
    cwd,
    encoding: "utf8",
    maxBuffer: 20 * 1024 * 1024,
  });

  let diffText = "";
  if (diffHead.status === 0) {
    diffText = diffHead.stdout;
  } else {
    const diffUnstaged = spawnSync("git", ["diff", "--", ".", ":!bau/belege"], {
      cwd,
      encoding: "utf8",
      maxBuffer: 20 * 1024 * 1024,
    });
    const diffStaged = spawnSync("git", ["diff", "--cached", "--", ".", ":!bau/belege"], {
      cwd,
      encoding: "utf8",
      maxBuffer: 20 * 1024 * 1024,
    });
    diffText = `${diffUnstaged.stdout ?? ""}\n${diffStaged.stdout ?? ""}`;
  }

  return createHash("sha256")
    .update(gefilterterStatus)
    .update("\n---\n")
    .update(diffText)
    .digest("hex");
}

/**
 * Führt einen einzelnen Prüfbefehl aus und protokolliert Dauer sowie Ausgabe.
 * @param {string} name
 * @param {string} kommando
 * @param {string[]} argumente
 * @param {{ cwd?: string; env?: NodeJS.ProcessEnv; warnungsMuster?: RegExp }} [optionen]
 * @returns {{ schritt: SchrittErgebnis; code: number; stdout: string; stderr: string }}
 */
export function fuehreBefehlAus(name, kommando, argumente, optionen = {}) {
  const cwd = optionen.cwd ?? process.cwd();
  const befehlAnzeige = [kommando, ...argumente].join(" ");
  console.log(`\n==> [${name}] ${befehlAnzeige}`);

  const start = Date.now();
  const ergebnis = spawnSync(kommando, argumente, {
    cwd,
    env: optionen.env ?? process.env,
    encoding: "utf8",
    maxBuffer: 20 * 1024 * 1024,
  });
  const dauerMs = Date.now() - start;

  const stdout = ergebnis.stdout ?? "";
  const stderr = ergebnis.stderr ?? "";

  if (stdout.trim().length > 0) {
    process.stdout.write(stdout);
    if (!stdout.endsWith("\n")) {
      process.stdout.write("\n");
    }
  }
  if (stderr.trim().length > 0) {
    process.stderr.write(stderr);
    if (!stderr.endsWith("\n")) {
      process.stderr.write("\n");
    }
  }

  if (ergebnis.error) {
    console.error(`Fehler beim Starten von "${befehlAnzeige}": ${ergebnis.error.message}`);
  }

  let warnungen = 0;
  if (optionen.warnungsMuster) {
    const gesamtAusgabe = `${stdout}\n${stderr}`;
    const treffer = optionen.warnungsMuster.exec(gesamtAusgabe);
    if (treffer && treffer[1]) {
      const anzahl = Number.parseInt(treffer[1], 10);
      if (Number.isFinite(anzahl) && anzahl > 0) {
        warnungen = anzahl;
      }
    }
  }

  const code = ergebnis.status ?? 1;
  const erfolg = code === 0 && !ergebnis.error && warnungen === 0;

  return {
    schritt: {
      name,
      befehl: befehlAnzeige,
      status: erfolg ? "gruen" : "rot",
      warnungen,
      dauerMs,
    },
    code: erfolg ? 0 : code === 0 ? 1 : code,
    stdout,
    stderr,
  };
}

/**
 * Schreibt einen versiegelten Gate-Beleg nach bau/belege/<gate>.json.
 * @param {{
 *   gate: string;
 *   status: "gruen" | "rot";
 *   warnungen: number;
 *   dauerSekunden: number;
 *   schritte: SchrittErgebnis[];
 *   cwd?: string;
 * }} eingabe
 * @returns {{ pfad: string; beleg: VersiegelterBeleg }}
 */
export function schreibeBeleg({
  gate,
  status,
  warnungen,
  dauerSekunden,
  schritte,
  cwd = process.cwd(),
}) {
  const belegOrdner = path.join(cwd, "bau", "belege");
  mkdirSync(belegOrdner, { recursive: true });

  const commit = ermittleGitCommit(cwd);
  const arbeitsbaumHash = ermittleArbeitsbaumHash(cwd);
  const gerundeteDauer = Math.round(dauerSekunden * 100) / 100;

  /** @type {VersiegelterBeleg} */
  const beleg = {
    gate,
    status,
    commit,
    arbeitsbaumHash,
    warnungen,
    dauerSekunden: gerundeteDauer,
    schritte,
    zeitstempel: new Date().toISOString(),
  };

  const pfad = path.join(belegOrdner, `${gate}.json`);
  const tmpPfad = `${pfad}.${process.pid}.tmp`;
  writeFileSync(tmpPfad, `${JSON.stringify(beleg, null, 2)}\n`, "utf8");
  renameSync(tmpPfad, pfad);

  const statusText = status === "gruen" ? "GRUEN" : "ROT";
  const kurzCommit = commit === "uncommitted" ? commit : commit.slice(0, 12);
  console.log(
    `\nBELEG VERSIEGELT | Gate: ${gate} | Commit: ${kurzCommit} | Status: ${statusText} | ` +
      `${warnungen} Warnungen | Dauer: ${gerundeteDauer}s`,
  );

  return { pfad, beleg };
}
