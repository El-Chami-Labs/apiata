import { readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const DATENBANK_LOESCH_MUSTER = [
  { muster: /\bDROP\s+DATABASE\b/i, name: "DROP DATABASE" },
  { muster: /\bDROP\s+SCHEMA\b/i, name: "DROP SCHEMA" },
  { muster: /\bDROP\s+TABLE\b/i, name: "DROP TABLE" },
  { muster: /\bTRUNCATE\s+TABLE\b/i, name: "TRUNCATE TABLE" },
  { muster: /\bprisma\s+migrate\s+reset\b/i, name: "prisma migrate reset" },
  { muster: /\bwrangler\s+d1\s+delete\b/i, name: "wrangler d1 delete" },
  { muster: /\bdropdb\b/i, name: "dropdb" },
];

const HISTORIE_UMSCHREIB_MUSTER = [
  { muster: /\bgit\s+reset\s+--hard\b/i, name: "git reset --hard" },
  { muster: /\bgit\s+filter-branch\b/i, name: "git filter-branch" },
  { muster: /\bgit\s+filter-repo\b/i, name: "git filter-repo" },
];

/**
 * Zerlegt einen Shell-Befehl in Teilbefehle.
 * @param {string} befehl
 * @returns {string[]}
 */
function zerlegeInTeilbefehle(befehl) {
  /** @type {string[]} */
  const teile = [];
  let aktuell = "";
  let inEinfach = false;
  let inDoppelt = false;

  for (let i = 0; i < befehl.length; i += 1) {
    const zeichen = befehl[i];
    const naechstes = befehl[i + 1] ?? "";

    if (zeichen === "\\" && !inEinfach && i + 1 < befehl.length) {
      aktuell += zeichen + naechstes;
      i += 1;
      continue;
    }
    if (zeichen === "'" && !inDoppelt) {
      inEinfach = !inEinfach;
      aktuell += zeichen;
      continue;
    }
    if (zeichen === '"' && !inEinfach) {
      inDoppelt = !inDoppelt;
      aktuell += zeichen;
      continue;
    }

    if (!inEinfach && !inDoppelt) {
      if ((zeichen === "&" && naechstes === "&") || (zeichen === "|" && naechstes === "|")) {
        if (aktuell.trim().length > 0) {
          teile.push(aktuell.trim());
        }
        aktuell = "";
        i += 1;
        continue;
      }
      if (zeichen === ";" || zeichen === "|" || zeichen === "\n") {
        if (aktuell.trim().length > 0) {
          teile.push(aktuell.trim());
        }
        aktuell = "";
        continue;
      }
    }
    aktuell += zeichen;
  }

  if (aktuell.trim().length > 0) {
    teile.push(aktuell.trim());
  }
  return teile;
}

/**
 * Zerlegt einen Teilbefehl in Shell-Tokens.
 * @param {string} teilbefehl
 * @returns {string[]}
 */
function tokenisiere(teilbefehl) {
  /** @type {string[]} */
  const tokens = [];
  let aktuell = "";
  let inEinfach = false;
  let inDoppelt = false;

  for (let i = 0; i < teilbefehl.length; i += 1) {
    const zeichen = teilbefehl[i];
    if (zeichen === "\\" && !inEinfach && i + 1 < teilbefehl.length) {
      aktuell += teilbefehl[i + 1];
      i += 1;
      continue;
    }
    if (zeichen === "'" && !inDoppelt) {
      inEinfach = !inEinfach;
      continue;
    }
    if (zeichen === '"' && !inEinfach) {
      inDoppelt = !inDoppelt;
      continue;
    }
    if (!inEinfach && !inDoppelt && /\s/.test(zeichen)) {
      if (aktuell.length > 0) {
        tokens.push(aktuell);
        aktuell = "";
      }
      continue;
    }
    aktuell += zeichen;
  }

  if (aktuell.length > 0) {
    tokens.push(aktuell);
  }
  return tokens;
}

/**
 * Prüft, ob ein Zielpfad für rekursives Löschen außerhalb der Projektwurzel liegt oder gefährlich ist.
 * @param {string} ziel
 * @param {string} projektWurzel
 * @returns {string | null}
 */
function pruefeRmZiel(ziel, projektWurzel) {
  if (
    ziel === "/" ||
    ziel === "/*" ||
    ziel === "~" ||
    ziel.startsWith("~/") ||
    ziel.includes("$HOME") ||
    ziel.includes("${HOME}")
  ) {
    return `Rekursives Löschen von "${ziel}" ist verboten.`;
  }

  if (ziel === ".." || ziel.startsWith("../") || ziel.includes("/../") || ziel.endsWith("/..")) {
    return `Rekursives Löschen über übergeordnete Pfade ("${ziel}") ist verboten.`;
  }

  const aufgeloesteWurzel = path.resolve(projektWurzel);
  const aufgeloestesZiel = path.resolve(aufgeloesteWurzel, ziel);
  const relativ = path.relative(aufgeloesteWurzel, aufgeloestesZiel);

  if (relativ === "" || relativ.startsWith("..") || path.isAbsolute(relativ)) {
    return `Rekursives Löschen von "${ziel}" liegt außerhalb oder auf der Projektwurzel und ist verboten.`;
  }

  return null;
}

/**
 * Prüft einen rm-Teilbefehl auf rekursives Löschen außerhalb des Projekts.
 * @param {string[]} args
 * @param {string} projektWurzel
 * @returns {{ erlaubt: boolean; grund: string | null }}
 */
function pruefeRmBefehl(args, projektWurzel) {
  let istRekursiv = false;
  let optionenBeendet = false;
  /** @type {string[]} */
  const ziele = [];

  for (const arg of args) {
    if (!optionenBeendet && arg === "--") {
      optionenBeendet = true;
      continue;
    }
    if (!optionenBeendet && arg.startsWith("-")) {
      if (arg === "--recursive" || (/^-[A-Za-z]+$/.test(arg) && /[rR]/.test(arg))) {
        istRekursiv = true;
      }
      continue;
    }
    ziele.push(arg);
  }

  if (!istRekursiv) {
    return { erlaubt: true, grund: null };
  }

  for (const ziel of ziele) {
    const fehler = pruefeRmZiel(ziel, projektWurzel);
    if (fehler) {
      return { erlaubt: false, grund: fehler };
    }
  }

  return { erlaubt: true, grund: null };
}

/**
 * Prüft, ob ein Shell-Befehl gefährliche Lösch-, Force-Push- oder History-Befehle enthält.
 * @param {string} befehl
 * @param {string} [projektWurzel]
 * @returns {{ erlaubt: boolean; grund: string | null }}
 */
export function pruefeGefaehrlichenBefehl(befehl, projektWurzel = process.cwd()) {
  if (typeof befehl !== "string" || befehl.trim().length === 0) {
    return { erlaubt: true, grund: null };
  }

  for (const eintrag of DATENBANK_LOESCH_MUSTER) {
    if (eintrag.muster.test(befehl)) {
      return {
        erlaubt: false,
        grund: `Datenbank-Löschbefehl "${eintrag.name}" ist verboten.`,
      };
    }
  }

  for (const eintrag of HISTORIE_UMSCHREIB_MUSTER) {
    if (eintrag.muster.test(befehl)) {
      return {
        erlaubt: false,
        grund: `Destruktives Umschreiben der Git-Historie ("${eintrag.name}") ist verboten.`,
      };
    }
  }

  const teilbefehle = zerlegeInTeilbefehle(befehl);
  for (const teil of teilbefehle) {
    const tokens = tokenisiere(teil);
    let idx = 0;

    while (idx < tokens.length && /^[A-Za-z_][A-Za-z0-9_]*=/.test(tokens[idx])) {
      idx += 1;
    }

    if (tokens[idx] === "sudo") {
      idx += 1;
    }

    const programm = tokens[idx];
    if (!programm) {
      continue;
    }

    if (programm === "rm") {
      const rmErgebnis = pruefeRmBefehl(tokens.slice(idx + 1), projektWurzel);
      if (!rmErgebnis.erlaubt) {
        return rmErgebnis;
      }
    }

    if (programm === "git") {
      const rest = tokens.slice(idx + 1);
      const pushIndex = rest.indexOf("push");
      if (pushIndex !== -1) {
        const pushArgs = rest.slice(pushIndex + 1);
        const hatForce = pushArgs.some(
          (arg) =>
            arg === "--force" ||
            arg === "-f" ||
            arg === "--force-with-lease" ||
            arg.startsWith("--force-with-lease=") ||
            (/^-[A-Za-z]+$/.test(arg) && arg.includes("f")),
        );
        if (hatForce) {
          return {
            erlaubt: false,
            grund: "Force-Push (git push --force / -f) ist durch die Befehl-Sperre verboten.",
          };
        }
      }
    }
  }

  return { erlaubt: true, grund: null };
}

/**
 * Liest optionalen Hook-Befehl aus stdin-JSON.
 * @returns {string}
 */
function leseBefehlAusStdin() {
  if (process.stdin.isTTY) {
    return "";
  }
  const roh = readFileSync(0, "utf8").trim();
  if (roh.length === 0) {
    return "";
  }
  try {
    const daten = JSON.parse(roh);
    if (daten && typeof daten === "object") {
      if (daten.tool_input && typeof daten.tool_input.command === "string") {
        return daten.tool_input.command;
      }
      if (typeof daten.command === "string") {
        return daten.command;
      }
    }
  } catch {
    return roh;
  }
  return "";
}

function haupt() {
  const args = process.argv.slice(2);
  let testBefehl = null;
  let projektWurzel = process.cwd();

  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === "--test-befehl" && args[i + 1] !== undefined) {
      testBefehl = args[i + 1];
      i += 1;
    } else if (args[i] === "--wurzel" && args[i + 1] !== undefined) {
      projektWurzel = path.resolve(args[i + 1]);
      i += 1;
    }
  }

  const befehl = testBefehl !== null ? testBefehl : leseBefehlAusStdin();
  const ergebnis = pruefeGefaehrlichenBefehl(befehl, projektWurzel);

  if (!ergebnis.erlaubt) {
    console.error(`SPERRE [befehl-sperre]: ${ergebnis.grund}`);
    process.exit(2);
  }
  process.exit(0);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  haupt();
}
