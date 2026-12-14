import { fuehreBefehlAus, schreibeBeleg } from "../beleg.mjs";
import { pruefeSperrklinke } from "../sperrklinke.mjs";

const ZEITGRENZE_SEKUNDEN = 900;

function haupt() {
  const start = Date.now();

  const vorSperrklinke = [
    { name: "Build (Astro)", kommando: "npm", args: ["run", "build"] },
    { name: "Kernwege (Playwright)", kommando: "npx", args: ["playwright", "test"] },
    { name: "Paket-Lücken (npm audit)", kommando: "npm", args: ["audit", "--audit-level=low"] },
    { name: "Toter Code (Knip)", kommando: "npx", args: ["knip"] },
    { name: "Doppelter Code (jscpd)", kommando: "npx", args: ["jscpd", "src"] },
    { name: "Lizenzen & Fremdteile", kommando: "node", args: ["scripts/lizenzen.mjs"] },
  ];

  const schritte = [];
  let warnungenGesamt = 0;
  let fehlgeschlagen = false;

  for (const aufgabe of vorSperrklinke) {
    const ergebnis = fuehreBefehlAus(aufgabe.name, aufgabe.kommando, aufgabe.args);
    schritte.push(ergebnis.schritt);
    warnungenGesamt += ergebnis.schritt.warnungen;

    if (ergebnis.code !== 0) {
      fehlgeschlagen = true;
      break;
    }
  }

  if (!fehlgeschlagen) {
    const sperrStart = Date.now();
    console.log("\n==> [Sperrklinke] scripts/sperrklinke.mjs (bau/altbestand.json)");
    try {
      const pruefung = pruefeSperrklinke({
        prettier: 0,
        eslint: 0,
        typen: 0,
        knip: 0,
        jscpd: 0,
        npmAudit: 0,
        gitleaks: 0,
      });
      for (const hinweis of pruefung.absenkHinweise) {
        console.log(hinweis);
      }
      if (!pruefung.ok) {
        for (const verletzung of pruefung.verletzungen) {
          console.error(verletzung);
        }
        fehlgeschlagen = true;
        warnungenGesamt += pruefung.verletzungen.length;
      } else {
        console.log("Sperrklinke bestanden | 0 Verletzungen");
      }
      schritte.push({
        name: "Sperrklinke",
        befehl: "node scripts/sperrklinke.mjs --check",
        status: pruefung.ok ? "gruen" : "rot",
        warnungen: pruefung.verletzungen.length,
        dauerMs: Date.now() - sperrStart,
      });
    } catch (fehler) {
      const nachricht = fehler instanceof Error ? fehler.message : String(fehler);
      console.error(`FEHLER [sperrklinke]: ${nachricht}`);
      fehlgeschlagen = true;
      schritte.push({
        name: "Sperrklinke",
        befehl: "node scripts/sperrklinke.mjs --check",
        status: "rot",
        warnungen: 1,
        dauerMs: Date.now() - sperrStart,
      });
    }
  }

  if (!fehlgeschlagen) {
    const mutation = fuehreBefehlAus("Mutationstest (Stryker)", "npx", ["stryker", "run"]);
    schritte.push(mutation.schritt);
    warnungenGesamt += mutation.schritt.warnungen;
    if (mutation.code !== 0) {
      fehlgeschlagen = true;
    }
  }

  const dauerSekunden = (Date.now() - start) / 1000;
  if (dauerSekunden >= ZEITGRENZE_SEKUNDEN) {
    fehlgeschlagen = true;
    console.error(
      `FEHLER [gate2]: Zeitgrenze von ${ZEITGRENZE_SEKUNDEN}s überschritten (${dauerSekunden.toFixed(2)}s).`,
    );
  }

  const status = !fehlgeschlagen && warnungenGesamt === 0 ? "gruen" : "rot";
  schreibeBeleg({
    gate: "gate2",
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
