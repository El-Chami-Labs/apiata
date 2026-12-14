import { fuehreBefehlAus, schreibeBeleg } from "../beleg.mjs";
import { pruefeSperrklinke } from "../sperrklinke.mjs";

const ZEITGRENZE_SEKUNDEN = 180;

function haupt() {
  const start = Date.now();
  const geheimnisArgs = ["scripts/sperren/geheimnis-hook.mjs", "--scan"];
  if (process.env.CI === "true") {
    geheimnisArgs.push("--require-gitleaks");
  }

  const aufgaben = [
    { name: "Format (Prettier)", kommando: "npx", args: ["prettier", "--check", "."] },
    { name: "Lint (ESLint)", kommando: "npx", args: ["eslint", ".", "--max-warnings=0"] },
    {
      name: "Typen (Astro)",
      kommando: "npx",
      args: ["astro", "check"],
      warnungsMuster: /(\d+)\s+warnings?\b/i,
    },
    { name: "Typen (TypeScript)", kommando: "npx", args: ["tsc", "--noEmit"] },
    { name: "Tests (Vitest)", kommando: "npx", args: ["vitest", "run"] },
    { name: "Geheimnisse", kommando: "node", args: geheimnisArgs },
  ];

  const schritte = [];
  let warnungenGesamt = 0;
  let fehlgeschlagen = false;

  for (const aufgabe of aufgaben) {
    const ergebnis = fuehreBefehlAus(aufgabe.name, aufgabe.kommando, aufgabe.args, {
      warnungsMuster: aufgabe.warnungsMuster,
    });
    schritte.push(ergebnis.schritt);
    warnungenGesamt += ergebnis.schritt.warnungen;

    if (ergebnis.code !== 0) {
      fehlgeschlagen = true;
      break;
    }
  }

  if (!fehlgeschlagen) {
    const sperrStart = Date.now();
    const sperr = pruefeSperrklinke({
      prettier: 0,
      eslint: 0,
      typen: 0,
      gitleaks: 0,
    });
    if (!sperr.ok) {
      for (const verletzung of sperr.verletzungen) {
        console.error(verletzung);
      }
      fehlgeschlagen = true;
      warnungenGesamt += sperr.verletzungen.length;
    }
    schritte.push({
      name: "Sperrklinke (Gate 1)",
      befehl: "node scripts/sperrklinke.mjs --check",
      status: sperr.ok ? "gruen" : "rot",
      warnungen: sperr.verletzungen.length,
      dauerMs: Date.now() - sperrStart,
    });
  }

  const dauerSekunden = (Date.now() - start) / 1000;
  if (dauerSekunden >= ZEITGRENZE_SEKUNDEN) {
    fehlgeschlagen = true;
    console.error(
      `FEHLER [gate1]: Zeitgrenze von ${ZEITGRENZE_SEKUNDEN}s überschritten (${dauerSekunden.toFixed(2)}s).`,
    );
  }

  const status = !fehlgeschlagen && warnungenGesamt === 0 ? "gruen" : "rot";
  schreibeBeleg({
    gate: "gate1",
    status,
    warnungen: warnungenGesamt,
    dauerSekunden,
    schritte,
  });

  if (status !== "gruen") {
    process.exit(1);
  }
  process.exit(0);
}

haupt();
