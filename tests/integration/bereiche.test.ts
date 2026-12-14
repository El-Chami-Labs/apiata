import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { angebotBereich } from "../../src/angebot/index";
import { checkBereich } from "../../src/check/index";
import { SICHERHEITS_HEADER, istSichereUrl, type FachbereichInfo } from "../../src/gemeinsam/index";
import { brauchtCookieBanner, hatTracking, rechtlichesBereich } from "../../src/rechtliches/index";
import { startseiteBereich } from "../../src/startseite/index";
import {
  pruefeWartelistenEingabe,
  wartelisteBereich,
  type WartelistenEingabe,
  type WartelistenPruefung,
} from "../../src/warteliste/index";
import { wissenBereich } from "../../src/wissen/index";

const ALLE_BEREICHE: readonly FachbereichInfo[] = [
  startseiteBereich,
  angebotBereich,
  checkBereich,
  wissenBereich,
  wartelisteBereich,
  rechtlichesBereich,
];

describe("Fachbereichs-Integration", () => {
  it("stellt sechs eindeutige Fachbereichs-Verträge im Gerüst-Status bereit", () => {
    expect(ALLE_BEREICHE).toHaveLength(6);

    const ids = new Set(ALLE_BEREICHE.map((b) => b.id));
    const routen = new Set(ALLE_BEREICHE.map((b) => b.route));

    expect(ids.size).toBe(6);
    expect(routen.size).toBe(6);

    for (const bereich of ALLE_BEREICHE) {
      expect(bereich.status).toBe("geruest");
      expect(bereich.titel.length).toBeGreaterThan(0);
      expect(bereich.beschreibung.length).toBeGreaterThan(0);
      expect(istSichereUrl(bereich.route)).toBe(true);
    }
  });

  it("prüft Wartelisten-Eingaben durchgängig über src/warteliste und src/gemeinsam", () => {
    const gueltigeEingabe: WartelistenEingabe = {
      name: "  Dr. Clara <Test>  ",
      email: "  Clara@Beispiel.DE ",
      honigtopf: "",
      dauerMs: 3500,
    };
    const ok: WartelistenPruefung = pruefeWartelistenEingabe(gueltigeEingabe);
    expect(ok).toEqual({
      gueltig: true,
      daten: {
        name: "Dr. Clara &lt;Test&gt;",
        email: "clara@beispiel.de",
      },
      fehler: [],
    });

    const fehlerhaft = pruefeWartelistenEingabe({
      name: "   ",
      email: "keine-email",
      honigtopf: "bot",
      dauerMs: 250,
    });
    expect(fehlerhaft.gueltig).toBe(false);
    expect(fehlerhaft.daten).toBeUndefined();
    expect(fehlerhaft.fehler).toHaveLength(3);
  });

  it("hält den Datenschutz-Vertrag ohne Tracking und ohne Cookie-Banner konsistent", () => {
    expect(hatTracking).toBe(false);
    expect(brauchtCookieBanner()).toBe(false);
  });

  it("hält public/_headers exakt deckungsgleich mit SICHERHEITS_HEADER", () => {
    const headersDatei = readFileSync(resolve(process.cwd(), "public/_headers"), "utf8");

    for (const [schluessel, wert] of Object.entries(SICHERHEITS_HEADER)) {
      expect(headersDatei).toContain(`${schluessel}: ${wert}`);
    }
  });
});
