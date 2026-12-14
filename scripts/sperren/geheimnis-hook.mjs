import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

const AUSGESCHLOSSENE_ORDNER = new Set([
  ".git",
  ".astro",
  ".stryker-tmp",
  "node_modules",
  "dist",
  "reports",
  "playwright-report",
  "test-results",
]);

const BINAER_ENDUNGEN = new Set([
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
  ".gif",
  ".ico",
  ".woff",
  ".woff2",
  ".ttf",
  ".otf",
  ".eot",
  ".pdf",
  ".zip",
  ".gz",
  ".tar",
  ".mp4",
  ".mp3",
  ".avif",
]);

const GEHEIMNIS_REGELN = [
  {
    name: "GitHub Personal Access Token (ghp_)",
    muster: /\bghp_[A-Za-z0-9]{36}\b/g,
  },
  {
    name: "GitHub Fine-Grained Token (github_pat_)",
    muster: /\bgithub_pat_[A-Za-z0-9_]{22,}\b/g,
  },
  {
    name: "GitHub OAuth/App Token",
    muster: /\bgh[ousr]_[A-Za-z0-9]{36}\b/g,
  },
  {
    name: "AWS Access Key ID",
    muster: /\bAKIA[0-9A-Z]{16}\b/g,
  },
  {
    name: "Private Key Header",
    muster: /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP )?PRIVATE KEY-----/g,
  },
  {
    name: "Stripe Live Secret Key",
    muster: /\bsk_live_[A-Za-z0-9]{16,}\b/g,
  },
  {
    name: "Hardcodierte API-Secret-Zuweisung",
    muster:
      /\b(?:api[_-]?secret|secret[_-]?key|access[_-]?token|auth[_-]?token|private[_-]?key)\s*[:=]\s*["']([A-Za-z0-9+/_=-]{20,})["']/gi,
  },
];

/**
 * @typedef {object} GeheimnisFund
 * @property {string} regel
 * @property {string} quelle
 * @property {number} zeile
 * @property {string} vorschau
 */

/**
 * Maskiert einen gefundenen Geheimnis-Ausschnitt, sodass kein Klartext im Log landet.
 * @param {string} wert
 * @returns {string}
 */
function maskiereTreffer(wert) {
  if (wert.length <= 8) {
    return "****";
  }
  return `${wert.slice(0, 4)}****${wert.slice(-2)}`;
}

/**
 * Sucht deterministisch nach Hochrisiko-Geheimnissen in einem Text.
 * @param {string} text
 * @param {string} [quelle]
 * @returns {GeheimnisFund[]}
 */
export function findeGeheimnisseInText(text, quelle = "text") {
  if (typeof text !== "string" || text.length === 0) {
    return [];
  }

  /** @type {GeheimnisFund[]} */
  const funde = [];
  const zeilen = text.split(/\r?\n/);

  for (let zeilenIdx = 0; zeilenIdx < zeilen.length; zeilenIdx += 1) {
    const zeilenText = zeilen[zeilenIdx] ?? "";
    for (const regel of GEHEIMNIS_REGELN) {
      const regex = new RegExp(regel.muster.source, regel.muster.flags);
      let treffer = regex.exec(zeilenText);
      while (treffer !== null) {
        const geheimnisWert = treffer[1] ?? treffer[0] ?? "";
        funde.push({
          regel: regel.name,
          quelle,
          zeile: zeilenIdx + 1,
          vorschau: maskiereTreffer(geheimnisWert),
        });
        treffer = regex.exec(zeilenText);
      }
    }
  }

  return funde;
}

/**
 * Sucht nach einer installierten gitleaks-Binary im PATH oder ~/.local/bin/gitleaks.
 * @returns {{ pfad: string; version: string } | null}
 */
function findeGitleaks() {
  const kandidaten = ["gitleaks", path.join(os.homedir(), ".local", "bin", "gitleaks")];
  for (const kandidat of kandidaten) {
    if (kandidat.includes(path.sep) && !existsSync(kandidat)) {
      continue;
    }
    const probe = spawnSync(kandidat, ["version"], { encoding: "utf8" });
    if (probe.status === 0) {
      const version = (probe.stdout || probe.stderr || "").trim() || "unbekannt";
      return { pfad: kandidat, version };
    }
  }
  return null;
}

/**
 * Ermittelt alle relevanten Projektdateien (ohne node_modules, dist, .git etc.).
 * @param {string} cwd
 * @returns {string[]}
 */
function ermittleProjektDateien(cwd) {
  const gitListe = spawnSync(
    "git",
    ["ls-files", "-z", "--cached", "--others", "--exclude-standard"],
    {
      cwd,
      encoding: "utf8",
      maxBuffer: 20 * 1024 * 1024,
    },
  );

  if (gitListe.status === 0 && gitListe.stdout.length > 0) {
    return gitListe.stdout.split("\0").filter((rel) => {
      if (!rel) {
        return false;
      }
      const ersterTeil = rel.split("/")[0] ?? "";
      if (AUSGESCHLOSSENE_ORDNER.has(ersterTeil)) {
        return false;
      }
      if (rel.startsWith("bau/belege/")) {
        return false;
      }
      const voll = path.join(cwd, rel);
      return existsSync(voll) && statSync(voll).isFile();
    });
  }

  /** @type {string[]} */
  const gesammelt = [];
  /** @param {string} ordner */
  function durchlaufe(ordner) {
    const eintraege = readdirSync(ordner, { withFileTypes: true });
    for (const eintrag of eintraege) {
      if (AUSGESCHLOSSENE_ORDNER.has(eintrag.name)) {
        continue;
      }
      const voll = path.join(ordner, eintrag.name);
      const rel = path.relative(cwd, voll).split(path.sep).join("/");
      if (rel.startsWith("bau/belege/")) {
        continue;
      }
      if (eintrag.isDirectory()) {
        durchlaufe(voll);
      } else if (eintrag.isFile()) {
        gesammelt.push(rel);
      }
    }
  }
  durchlaufe(cwd);
  return gesammelt;
}

/**
 * Führt gitleaks gegen eine isolierte Kopie der Projektdateien aus (vermeidet node_modules).
 * @param {string} gitleaksPfad
 * @param {string} cwd
 * @param {string[]} dateien
 * @returns {GeheimnisFund[]}
 */
function fuehreGitleaksScanAus(gitleaksPfad, cwd, dateien) {
  const tempOrdner = mkdtempSync(path.join(os.tmpdir(), "apiata-gitleaks-"));
  try {
    for (const rel of dateien) {
      const quelle = path.join(cwd, rel);
      const ziel = path.join(tempOrdner, rel);
      mkdirSync(path.dirname(ziel), { recursive: true });
      copyFileSync(quelle, ziel);
    }

    const args = ["detect", "--no-git", "--no-banner", "--redact", "--source", tempOrdner];
    const konfigPfad = path.join(cwd, ".gitleaks.toml");
    if (existsSync(konfigPfad)) {
      args.push("--config", konfigPfad);
    }

    const lauf = spawnSync(gitleaksPfad, args, { cwd, encoding: "utf8" });
    if (lauf.status !== 0) {
      return [
        {
          regel: "gitleaks detect",
          quelle: "Projekt-Scan",
          zeile: 0,
          vorschau: (lauf.stderr || lauf.stdout || "Geheimnis durch gitleaks gemeldet")
            .trim()
            .slice(0, 240),
        },
      ];
    }
    return [];
  } finally {
    rmSync(tempOrdner, { recursive: true, force: true });
  }
}

/**
 * Führt gitleaks protect --staged aus.
 * @param {string} gitleaksPfad
 * @param {string} cwd
 * @returns {GeheimnisFund[]}
 */
function fuehreGitleaksStagedAus(gitleaksPfad, cwd) {
  const args = ["protect", "--staged", "--no-banner", "--redact"];
  const konfigPfad = path.join(cwd, ".gitleaks.toml");
  if (existsSync(konfigPfad)) {
    args.push("--config", konfigPfad);
  }
  const lauf = spawnSync(gitleaksPfad, args, { cwd, encoding: "utf8" });
  if (lauf.status !== 0) {
    return [
      {
        regel: "gitleaks protect --staged",
        quelle: "Staged Diff",
        zeile: 0,
        vorschau: (lauf.stderr || lauf.stdout || "Geheimnis im staged Diff erkannt")
          .trim()
          .slice(0, 240),
      },
    ];
  }
  return [];
}

/**
 * Prüft Text, staged Diff oder das gesamte Projekt auf Geheimnisse.
 * @param {{
 *   modus: "text" | "staged" | "scan";
 *   text?: string;
 *   cwd?: string;
 *   requireGitleaks?: boolean;
 * }} optionen
 * @returns {{
 *   sauber: boolean;
 *   funde: GeheimnisFund[];
 *   gitleaksVerwendet: boolean;
 *   gitleaksVersion: string | null;
 *   fehler: string | null;
 * }}
 */
export function pruefeGeheimnisse({
  modus,
  text = "",
  cwd = process.cwd(),
  requireGitleaks = false,
}) {
  if (modus === "text") {
    const funde = findeGeheimnisseInText(text, "eingabe");
    return {
      sauber: funde.length === 0,
      funde,
      gitleaksVerwendet: false,
      gitleaksVersion: null,
      fehler: null,
    };
  }

  const gitleaks = findeGitleaks();
  if (requireGitleaks && !gitleaks) {
    return {
      sauber: false,
      funde: [],
      gitleaksVerwendet: false,
      gitleaksVersion: null,
      fehler:
        "gitleaks ist im CI-Modus zwingend erforderlich (--require-gitleaks), wurde aber nicht gefunden.",
    };
  }

  /** @type {GeheimnisFund[]} */
  const funde = [];

  if (modus === "staged") {
    if (gitleaks) {
      funde.push(...fuehreGitleaksStagedAus(gitleaks.pfad, cwd));
    }
    const diff = spawnSync("git", ["diff", "--cached", "--unified=0"], {
      cwd,
      encoding: "utf8",
      maxBuffer: 20 * 1024 * 1024,
    });
    if (diff.status === 0 && diff.stdout.length > 0) {
      const hinzugefuegteZeilen = diff.stdout
        .split(/\r?\n/)
        .filter((z) => z.startsWith("+") && !z.startsWith("+++"))
        .map((z) => z.slice(1))
        .join("\n");
      funde.push(...findeGeheimnisseInText(hinzugefuegteZeilen, "git diff --cached"));
    }
  } else {
    const dateien = ermittleProjektDateien(cwd);
    if (gitleaks) {
      funde.push(...fuehreGitleaksScanAus(gitleaks.pfad, cwd, dateien));
    }
    for (const rel of dateien) {
      const endung = path.extname(rel).toLowerCase();
      if (BINAER_ENDUNGEN.has(endung)) {
        continue;
      }
      const voll = path.join(cwd, rel);
      const groesse = statSync(voll).size;
      if (groesse > 2 * 1024 * 1024) {
        continue;
      }
      const inhalt = readFileSync(voll, "utf8");
      if (inhalt.includes("\0")) {
        continue;
      }
      funde.push(...findeGeheimnisseInText(inhalt, rel));
    }
  }

  return {
    sauber: funde.length === 0,
    funde,
    gitleaksVerwendet: Boolean(gitleaks),
    gitleaksVersion: gitleaks ? gitleaks.version : null,
    fehler: null,
  };
}

/**
 * Prüft, ob ein Bash-Befehl ein git commit oder git push enthält.
 * @param {string} befehl
 * @returns {boolean}
 */
function istCommitOderPush(befehl) {
  return /\bgit\b(?:\s+-\S+(?:\s+\S+)?)*\s+(?:commit|push)\b/.test(befehl);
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

/**
 * Gibt das Ergebnis strukturiert aus und beendet mit passendem Exit-Code.
 * @param {ReturnType<typeof pruefeGeheimnisse>} ergebnis
 * @param {number} fehlerExitCode
 */
function gibErgebnisAusUndBeende(ergebnis, fehlerExitCode) {
  const engineInfo = ergebnis.gitleaksVerwendet
    ? `gitleaks (${ergebnis.gitleaksVersion}) + eingebauter Hochrisiko-Prüfer`
    : "eingebauter Notfall-Prüfer (gitleaks lokal nicht installiert)";

  if (ergebnis.fehler) {
    console.error(`SPERRE [geheimnis-hook]: ${ergebnis.fehler}`);
    process.exit(fehlerExitCode);
  }

  if (!ergebnis.sauber) {
    console.error(
      `SPERRE [geheimnis-hook]: ${ergebnis.funde.length} mögliche(s) Geheimnis(se) gefunden (${engineInfo}):`,
    );
    for (const fund of ergebnis.funde) {
      const ort = fund.zeile > 0 ? `${fund.quelle}:${fund.zeile}` : fund.quelle;
      console.error(`  - [${fund.regel}] ${ort} (${fund.vorschau})`);
    }
    process.exit(fehlerExitCode);
  }

  console.log(`Geheimnis-Prüfung bestanden (${engineInfo}) | 0 Funde`);
  process.exit(0);
}

function haupt() {
  const args = process.argv.slice(2);
  let modus = "hook";
  let text = "";
  let testBefehl = null;
  let requireGitleaks = false;

  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === "--scan") {
      modus = "scan";
    } else if (args[i] === "--staged") {
      modus = "staged";
    } else if (args[i] === "--require-gitleaks") {
      requireGitleaks = true;
    } else if (args[i] === "--text" && args[i + 1] !== undefined) {
      modus = "text";
      text = args[i + 1];
      i += 1;
    } else if (args[i] === "--test-befehl" && args[i + 1] !== undefined) {
      testBefehl = args[i + 1];
      i += 1;
    }
  }

  if (modus === "text") {
    const ergebnis = pruefeGeheimnisse({ modus: "text", text });
    gibErgebnisAusUndBeende(ergebnis, 1);
    return;
  }

  if (modus === "scan" || modus === "staged") {
    const ergebnis = pruefeGeheimnisse({
      modus,
      cwd: process.cwd(),
      requireGitleaks,
    });
    gibErgebnisAusUndBeende(ergebnis, 1);
    return;
  }

  const befehl = testBefehl !== null ? testBefehl : leseBefehlAusStdin();
  if (!istCommitOderPush(befehl)) {
    process.exit(0);
  }

  const stagedErgebnis = pruefeGeheimnisse({
    modus: "staged",
    cwd: process.cwd(),
    requireGitleaks,
  });
  if (!stagedErgebnis.sauber || stagedErgebnis.fehler) {
    gibErgebnisAusUndBeende(stagedErgebnis, 2);
    return;
  }

  const scanErgebnis = pruefeGeheimnisse({
    modus: "scan",
    cwd: process.cwd(),
    requireGitleaks,
  });
  gibErgebnisAusUndBeende(scanErgebnis, 2);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  haupt();
}
