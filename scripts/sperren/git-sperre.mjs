import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const GESCHUETZTE_BRANCHES = new Set(["main", "master"]);
const GIT_FLAGS_MIT_WERT = new Set([
  "-C",
  "-c",
  "--git-dir",
  "--work-tree",
  "--namespace",
  "--config-env",
]);
const PUSH_FLAGS_MIT_WERT = new Set(["--repo", "--receive-pack", "--exec", "-o", "--push-option"]);

/**
 * Zerlegt einen Shell-Befehl in einzelne Teilbefehle (ohne String-Inhalte aufzuspalten).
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
 * Zerlegt einen einzelnen Teilbefehl in Shell-Tokens.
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
 * Prüft, ob ein Refspec-Ziel auf main oder master zeigt.
 * @param {string} refspec
 * @param {string} aktuellerBranch
 * @returns {boolean}
 */
function zieltAufGeschuetztenBranch(refspec, aktuellerBranch) {
  const bereinigt = refspec.replace(/^\+/, "");
  const teile = bereinigt.split(":");
  const ziel = (teile.length > 1 ? teile[1] : teile[0]) ?? "";
  const normalisiert = ziel.replace(/^refs\/heads\//, "");

  if (GESCHUETZTE_BRANCHES.has(normalisiert)) {
    return true;
  }
  if (normalisiert === "HEAD" && GESCHUETZTE_BRANCHES.has(aktuellerBranch)) {
    return true;
  }
  return false;
}

/**
 * Prüft einen Git-Push-Befehl auf Force-Push und Push auf main/master.
 * @param {string[]} args
 * @param {string} aktuellerBranch
 * @returns {{ erlaubt: boolean; grund: string | null }}
 */
function pruefeGitPush(args, aktuellerBranch) {
  /** @type {string[]} */
  const positional = [];

  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (
      arg === "--force" ||
      arg === "-f" ||
      arg === "--force-with-lease" ||
      arg.startsWith("--force-with-lease=") ||
      arg === "--force-if-includes" ||
      (/^-[A-Za-z]+$/.test(arg) && arg.includes("f"))
    ) {
      return {
        erlaubt: false,
        grund: "Force-Push (--force / -f / --force-with-lease) ist durch die Git-Sperre verboten.",
      };
    }

    if (arg === "--all" || arg === "--mirror") {
      return {
        erlaubt: false,
        grund: `git push ${arg} ist verboten, da dadurch main/master überschrieben werden könnte.`,
      };
    }

    if (PUSH_FLAGS_MIT_WERT.has(arg)) {
      i += 1;
      continue;
    }
    if (arg.startsWith("-")) {
      continue;
    }
    positional.push(arg);
  }

  const refspecs = positional.slice(1);
  for (const refspec of refspecs) {
    if (refspec.startsWith("+")) {
      return {
        erlaubt: false,
        grund: `Force-Push über Refspec "${refspec}" ist durch die Git-Sperre verboten.`,
      };
    }
    if (zieltAufGeschuetztenBranch(refspec, aktuellerBranch)) {
      return {
        erlaubt: false,
        grund: `Direkter Push auf "${refspec}" (main/master) ist verboten. Nutze einen Arbeitsbranch und eine PR.`,
      };
    }
  }

  if (refspecs.length === 0 && GESCHUETZTE_BRANCHES.has(aktuellerBranch)) {
    return {
      erlaubt: false,
      grund: `Direkter Push vom geschützten Branch "${aktuellerBranch}" ist verboten.`,
    };
  }

  return { erlaubt: true, grund: null };
}

/**
 * Prüft einen git-tag-Befehl (nur reines Lesen mit -l / --list erlaubt).
 * @param {string[]} args
 * @returns {{ erlaubt: boolean; grund: string | null }}
 */
function pruefeGitTag(args) {
  if (args.length === 0) {
    return { erlaubt: true, grund: null };
  }

  const hatSchreibFlag = args.some(
    (arg) =>
      arg === "-a" ||
      arg === "--annotate" ||
      arg === "-s" ||
      arg === "--sign" ||
      arg === "-u" ||
      arg === "-d" ||
      arg === "--delete" ||
      arg === "-f" ||
      arg === "--force" ||
      arg === "-m" ||
      arg === "--message",
  );
  if (hatSchreibFlag) {
    return {
      erlaubt: false,
      grund:
        "Tags erstellen oder löschen (git tag) ist Agenten verboten; Releases steuert der Mensch.",
    };
  }

  const istNurListe = args.some((arg) => arg === "-l" || arg === "--list");
  if (istNurListe) {
    return { erlaubt: true, grund: null };
  }

  return {
    erlaubt: false,
    grund: "git tag ist nur zum reinen Lesen (-l / --list) erlaubt; Tags setzt nur der Mensch.",
  };
}

/**
 * Prüft einen einzelnen Shell-Befehl auf verbotene Git-/GH-Aktionen.
 * @param {string} befehl
 * @param {string} [aktuellerBranch]
 * @returns {{ erlaubt: boolean; grund: string | null }}
 */
export function pruefeGitBefehl(befehl, aktuellerBranch = "") {
  if (typeof befehl !== "string" || befehl.trim().length === 0) {
    return { erlaubt: true, grund: null };
  }

  const teilbefehle = zerlegeInTeilbefehle(befehl);
  for (const teil of teilbefehle) {
    const tokens = tokenisiere(teil);
    let idx = 0;

    while (idx < tokens.length && /^[A-Za-z_][A-Za-z0-9_]*=/.test(tokens[idx])) {
      idx += 1;
    }

    const programm = tokens[idx];
    if (!programm) {
      continue;
    }

    if (programm === "gh") {
      const unterbefehl = tokens[idx + 1];
      const aktion = tokens[idx + 2];
      if (unterbefehl === "pr" && aktion === "merge") {
        return {
          erlaubt: false,
          grund:
            "gh pr merge ist Agenten verboten; Pull Requests werden ausschließlich vom Menschen gemergt.",
        };
      }
      continue;
    }

    if (programm !== "git") {
      continue;
    }

    let gitIdx = idx + 1;
    while (gitIdx < tokens.length && tokens[gitIdx].startsWith("-")) {
      const flag = tokens[gitIdx];
      gitIdx += GIT_FLAGS_MIT_WERT.has(flag) ? 2 : 1;
    }

    const gitUnterbefehl = tokens[gitIdx];
    const restArgs = tokens.slice(gitIdx + 1);

    if (gitUnterbefehl === "merge") {
      return {
        erlaubt: false,
        grund: "git merge ist Agenten verboten; der Mensch mergt Änderungen über Pull Requests.",
      };
    }

    if (gitUnterbefehl === "tag") {
      const tagErgebnis = pruefeGitTag(restArgs);
      if (!tagErgebnis.erlaubt) {
        return tagErgebnis;
      }
    }

    if (gitUnterbefehl === "push") {
      const pushErgebnis = pruefeGitPush(restArgs, aktuellerBranch);
      if (!pushErgebnis.erlaubt) {
        return pushErgebnis;
      }
    }
  }

  return { erlaubt: true, grund: null };
}

/**
 * Ermittelt den aktuellen Git-Branch.
 * @param {string} [cwd]
 * @returns {string}
 */
function ermittleAktuellenBranch(cwd = process.cwd()) {
  const ergebnis = spawnSync("git", ["rev-parse", "--abbrev-ref", "HEAD"], {
    cwd,
    encoding: "utf8",
  });
  return ergebnis.status === 0 ? ergebnis.stdout.trim() : "";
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
  let branch = null;

  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === "--test-befehl" && args[i + 1] !== undefined) {
      testBefehl = args[i + 1];
      i += 1;
    } else if (args[i] === "--branch" && args[i + 1] !== undefined) {
      branch = args[i + 1];
      i += 1;
    }
  }

  const befehl = testBefehl !== null ? testBefehl : leseBefehlAusStdin();
  const aktuellerBranch = branch !== null ? branch : ermittleAktuellenBranch();
  const ergebnis = pruefeGitBefehl(befehl, aktuellerBranch);

  if (!ergebnis.erlaubt) {
    console.error(`SPERRE [git-sperre]: ${ergebnis.grund}`);
    process.exit(2);
  }
  process.exit(0);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  haupt();
}
