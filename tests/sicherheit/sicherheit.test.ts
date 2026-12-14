import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  SICHERHEITS_HEADER,
  bereinigeText,
  entfernePersonenDatenAusLog,
  erfordertBestaetigungFuerLoeschung,
  istSichereUrl,
  pruefeSpamSchutz,
} from "../../src/gemeinsam/index";
import { brauchtCookieBanner } from "../../src/rechtliches/index";

function sammleDateien(verzeichnis: string): string[] {
  const ergebnis: string[] = [];
  for (const eintrag of readdirSync(verzeichnis)) {
    const vollerPfad = join(verzeichnis, eintrag);
    if (statSync(vollerPfad).isDirectory()) {
      ergebnis.push(...sammleDateien(vollerPfad));
    } else {
      ergebnis.push(vollerPfad);
    }
  }
  return ergebnis;
}

describe("Sicherheitsregeln (nie in Quarantäne)", () => {
  it("1. XSS-Payload wird durch bereinigeText entschärft", () => {
    const angriff = `<img src=x onerror="alert('xss')">`;
    const bereinigt = bereinigeText(angriff);
    expect(bereinigt).not.toContain("<");
    expect(bereinigt).not.toContain(">");
    expect(bereinigt).toBe("&lt;img src=x onerror=&quot;alert(&#39;xss&#39;)&quot;&gt;");
  });

  it("2. Gefährliche URL-Protokolle (javascript:, data:, //evil.com) werden abgewiesen", () => {
    expect(istSichereUrl("javascript:alert(1)")).toBe(false);
    expect(istSichereUrl("data:text/html,<script>alert(1)</script>")).toBe(false);
    expect(istSichereUrl("//evil.com/weiterleitung")).toBe(false);
    expect(istSichereUrl("https://apiata.de")).toBe(true);
    expect(istSichereUrl("/datenschutz")).toBe(true);
  });

  it("3. Personenbezogene Daten (E-Mail, Telefon) werden aus Logs entfernt", () => {
    const rohLog = "Fehler bei nutzer@firma.de (Tel: +49 30 9876543)";
    const bereinigtesLog = entfernePersonenDatenAusLog(rohLog);
    expect(bereinigtesLog).not.toContain("nutzer@firma.de");
    expect(bereinigtesLog).not.toContain("+49 30 9876543");
    expect(bereinigtesLog).toContain("[EMAIL]");
    expect(bereinigtesLog).toContain("[TELEFON]");
  });

  it("4. Löschen ohne ausdrückliche Bestätigung wird verweigert", () => {
    expect(erfordertBestaetigungFuerLoeschung({ typ: "loeschen", bestaetigt: false })).toBe(false);
    expect(erfordertBestaetigungFuerLoeschung({ typ: "loeschen", bestaetigt: true })).toBe(true);
  });

  it("5. Spam-Bot (ausgefüllter Honigtopf oder zu schnelles Absenden) wird blockiert", () => {
    expect(pruefeSpamSchutz({ honigtopf: "bot-feld", dauerMs: 5000 }).erlaubt).toBe(false);
    expect(pruefeSpamSchutz({ honigtopf: "", dauerMs: 400 }).erlaubt).toBe(false);
    expect(pruefeSpamSchutz({ honigtopf: "", dauerMs: 3000 }).erlaubt).toBe(true);
  });

  it("6. Kein Tracking aktiv – kein Cookie-Banner nötig", () => {
    expect(brauchtCookieBanner()).toBe(false);
  });

  it("7. Keine externen Tracking- oder Font-Domains im Quellcode (src/)", () => {
    const verboteneDomains = [
      "fonts.googleapis.com",
      "fonts.gstatic.com",
      "google-analytics",
      "googletagmanager",
      "facebook.net",
    ];
    const quellDateien = sammleDateien(resolve(process.cwd(), "src"));
    expect(quellDateien.length).toBeGreaterThan(0);

    for (const datei of quellDateien) {
      const inhalt = readFileSync(datei, "utf8").toLowerCase();
      for (const domain of verboteneDomains) {
        expect(inhalt, `Verbotene Domain ${domain} in ${datei}`).not.toContain(domain);
      }
    }
  });

  it("8. Alle Sicherheits-Header sind vollständig in public/_headers vorhanden", () => {
    const pflichtHeader = [
      "Content-Security-Policy",
      "Strict-Transport-Security",
      "X-Content-Type-Options",
      "X-Frame-Options",
      "Referrer-Policy",
      "Permissions-Policy",
    ] as const;
    const headersDatei = readFileSync(resolve(process.cwd(), "public/_headers"), "utf8");

    for (const headerName of pflichtHeader) {
      expect(headersDatei).toContain(`${headerName}: ${SICHERHEITS_HEADER[headerName]}`);
    }
  });

  it('9. Datei-Upload-Eingaben (type="file") sind im Quellcode (src/) gesperrt', () => {
    const srcOrdner = resolve(process.cwd(), "src");
    const dateien = sammleDateien(srcOrdner);
    expect(dateien.length).toBeGreaterThan(0);

    for (const datei of dateien) {
      const inhalt = readFileSync(datei, "utf8");
      expect(inhalt, `Verbotenes Datei-Upload-Feld in ${datei}`).not.toMatch(
        /type\s*=\s*["']file["']/i,
      );
    }
  });
});
