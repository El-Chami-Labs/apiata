import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { ermittleArbeitsbaumHash, ermittleGitCommit } from "../beleg.mjs";

/**
 * Prüft, ob ein aktueller, versiegelter, grüner Gate-1-Beleg mit 0 Warnungen vorliegt.
 * @param {{ cwd?: string; belegPfad?: string; strictClean?: boolean }} [optionen]
 * @returns {{ erlaubt: boolean; grund: string | null }}
 */
export function pruefeStopBeleg(optionen = {}) {
  const cwd = optionen.cwd ?? process.cwd();
  const belegPfad = optionen.belegPfad ?? path.join(cwd, "bau", "belege", "gate1.json");
  const strictClean = optionen.strictClean ?? true;

  if (!existsSync(belegPfad)) {
    return {
      erlaubt: false,
      grund: `Kein versiegelter Gate-1-Beleg gefunden (${belegPfad}). Bitte zuerst "npm run pruef:schnell" ausführen.`,
    };
  }

  let beleg;
  try {
    beleg = JSON.parse(readFileSync(belegPfad, "utf8"));
  } catch (fehler) {
    const nachricht = fehler instanceof Error ? fehler.message : String(fehler);
    return {
      erlaubt: false,
      grund: `Gate-1-Beleg ist kein gültiges JSON (${belegPfad}): ${nachricht}`,
    };
  }

  if (!beleg || typeof beleg !== "object") {
    return {
      erlaubt: false,
      grund: `Gate-1-Beleg hat ein ungültiges Format (${belegPfad}).`,
    };
  }

  if (beleg.status !== "gruen") {
    return {
      erlaubt: false,
      grund: `Gate-1-Beleg ist nicht grün (Status: "${String(beleg.status)}"). Abschluss verweigert.`,
    };
  }

  if (typeof beleg.warnungen !== "number" || beleg.warnungen !== 0) {
    return {
      erlaubt: false,
      grund: `Gate-1-Beleg meldet ${String(beleg.warnungen)} Warnungen (erlaubt: 0). Abschluss verweigert.`,
    };
  }

  const aktuellerCommit = ermittleGitCommit(cwd);
  if (beleg.commit !== aktuellerCommit) {
    return {
      erlaubt: false,
      grund:
        `Gate-1-Beleg ist veraltet: Beleg gilt für Commit "${String(beleg.commit)}", ` +
        `aktueller HEAD ist "${aktuellerCommit}". Bitte Gate 1 neu ausführen.`,
    };
  }

  if (strictClean) {
    const aktuellerHash = ermittleArbeitsbaumHash(cwd);
    if (beleg.arbeitsbaumHash !== aktuellerHash) {
      return {
        erlaubt: false,
        grund:
          "Arbeitsbaum wurde nach dem Gate-1-Beleg verändert. " +
          'Bitte "npm run pruef:schnell" erneut ausführen, damit der Beleg aktuell ist.',
      };
    }
  }

  return { erlaubt: true, grund: null };
}

function haupt() {
  const args = process.argv.slice(2);
  let cwd = process.cwd();
  let belegPfad;
  let strictClean = true;

  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === "--cwd" && args[i + 1]) {
      cwd = path.resolve(args[i + 1]);
      i += 1;
    } else if (args[i] === "--beleg" && args[i + 1]) {
      belegPfad = path.resolve(args[i + 1]);
      i += 1;
    } else if (args[i] === "--no-strict-clean") {
      strictClean = false;
    } else if (args[i] === "--strict-clean") {
      strictClean = true;
    }
  }

  if (!process.stdin.isTTY) {
    try {
      readFileSync(0, "utf8");
    } catch {
      // Stdin optional beim Stop-Hook ignorieren
    }
  }

  const ergebnis = pruefeStopBeleg({ cwd, belegPfad, strictClean });
  if (!ergebnis.erlaubt) {
    console.error(`SPERRE [stop-gate1]: ${ergebnis.grund}`);
    process.exit(2);
  }
  process.exit(0);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  haupt();
}
