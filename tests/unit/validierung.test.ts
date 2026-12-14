import { describe, expect, it } from "vitest";
import {
  MINDEST_AUSFUELLDAUER_MS,
  bereinigeText,
  entfernePersonenDatenAusLog,
  erfordertBestaetigungFuerLoeschung,
  istSichereUrl,
  pruefeEmail,
  pruefePflichtfeld,
  pruefeSpamSchutz,
  type EmailErgebnis,
  type LoeschAktion,
  type PflichtfeldErgebnis,
  type SpamSchutzEingabe,
  type SpamSchutzErgebnis,
} from "../../src/gemeinsam/index";

describe("pruefePflichtfeld", () => {
  it("weist leere und reine Leerzeichen-Eingaben ab", () => {
    const leer: PflichtfeldErgebnis = pruefePflichtfeld("", 50);
    expect(leer).toEqual({
      gueltig: false,
      wert: "",
      fehler: "Pflichtfeld darf nicht leer sein.",
    });

    const nurLeerzeichen = pruefePflichtfeld("   \t\n  ", 50);
    expect(nurLeerzeichen).toEqual({
      gueltig: false,
      wert: "",
      fehler: "Pflichtfeld darf nicht leer sein.",
    });
  });

  it("erlaubt bereinigte Werte bis genau zur Maximallänge", () => {
    expect(pruefePflichtfeld("  Anna  ", 10)).toEqual({
      gueltig: true,
      wert: "Anna",
    });

    expect(pruefePflichtfeld("12345", 5)).toEqual({
      gueltig: true,
      wert: "12345",
    });
  });

  it("weist zu lange Eingaben mit klarer Fehlermeldung ab", () => {
    expect(pruefePflichtfeld("123456", 5)).toEqual({
      gueltig: false,
      wert: "123456",
      fehler: "Maximal 5 Zeichen erlaubt.",
    });
  });
});

describe("pruefeEmail", () => {
  it("weist fehlende E-Mail-Adressen ab", () => {
    const leer: EmailErgebnis = pruefeEmail("");
    expect(leer).toEqual({
      gueltig: false,
      normalisiert: "",
      fehler: "E-Mail-Adresse fehlt.",
    });

    expect(pruefeEmail("   ")).toEqual({
      gueltig: false,
      normalisiert: "",
      fehler: "E-Mail-Adresse fehlt.",
    });
  });

  it("normalisiert gültige E-Mail-Adressen auf Kleinbuchstaben ohne Rand-Leerzeichen", () => {
    expect(pruefeEmail("  Max.Muster@APIATA.DE  ")).toEqual({
      gueltig: true,
      normalisiert: "max.muster@apiata.de",
    });

    expect(pruefeEmail("team+check@mail.apiata.de")).toEqual({
      gueltig: true,
      normalisiert: "team+check@mail.apiata.de",
    });
  });

  it("prüft die Maximallänge von 254 Zeichen exakt an der Grenze", () => {
    const exakt254 = `${"a".repeat(244)}@apiata.de`;
    expect(exakt254.length).toBe(254);
    expect(pruefeEmail(exakt254)).toEqual({
      gueltig: true,
      normalisiert: exakt254,
    });

    const zuLang255 = `${"a".repeat(245)}@apiata.de`;
    expect(zuLang255.length).toBe(255);
    expect(pruefeEmail(zuLang255)).toEqual({
      gueltig: false,
      normalisiert: zuLang255,
      fehler: "E-Mail-Adresse ist zu lang.",
    });
  });

  it("weist ungültige E-Mail-Formate ab", () => {
    const ungueltig = [
      "ohne-at.de",
      "@apiata.de",
      "max@",
      "max@apiata",
      "max@apiata.d",
      "max@apiata..de",
      "max@.apiata.de",
      "max@apiata.de.",
      "max muster@apiata.de",
      "a@b@apiata.de",
    ];

    for (const adresse of ungueltig) {
      expect(pruefeEmail(adresse)).toEqual({
        gueltig: false,
        normalisiert: adresse.trim().toLowerCase(),
        fehler: "Ungültiges E-Mail-Format.",
      });
    }
  });
});

describe("pruefeSpamSchutz", () => {
  it("blockiert ausgefüllten Honigtopf und erlaubt reinen Leerraum im Honigtopf", () => {
    const botEingabe: SpamSchutzEingabe = { honigtopf: "https://spam.example", dauerMs: 5000 };
    const botErgebnis: SpamSchutzErgebnis = pruefeSpamSchutz(botEingabe);
    expect(botErgebnis).toEqual({
      erlaubt: false,
      grund: "Honigtopf wurde ausgefüllt.",
    });

    expect(pruefeSpamSchutz({ honigtopf: "   ", dauerMs: 5000 })).toEqual({
      erlaubt: true,
    });
  });

  it("prüft die Mindest-Ausfülldauer und endliche Zahlen exakt an der Grenze", () => {
    expect(MINDEST_AUSFUELLDAUER_MS).toBe(2000);

    expect(pruefeSpamSchutz({ honigtopf: "", dauerMs: MINDEST_AUSFUELLDAUER_MS - 1 })).toEqual({
      erlaubt: false,
      grund: "Formular wurde zu schnell abgesendet.",
    });

    expect(pruefeSpamSchutz({ honigtopf: "", dauerMs: Number.NaN })).toEqual({
      erlaubt: false,
      grund: "Formular wurde zu schnell abgesendet.",
    });

    expect(pruefeSpamSchutz({ honigtopf: "", dauerMs: Number.POSITIVE_INFINITY })).toEqual({
      erlaubt: false,
      grund: "Formular wurde zu schnell abgesendet.",
    });

    expect(pruefeSpamSchutz({ honigtopf: "", dauerMs: MINDEST_AUSFUELLDAUER_MS })).toEqual({
      erlaubt: true,
    });

    expect(pruefeSpamSchutz({ honigtopf: "", dauerMs: 4200 })).toEqual({
      erlaubt: true,
    });
  });
});

describe("bereinigeText", () => {
  it("entfernt Steuerzeichen an den exakten Grenzen und behält druckbare Zeichen", () => {
    expect(bereinigeText("\u0000A\u001f \u007e\u007f\u0080")).toBe("A ~\u0080");
    expect(bereinigeText("Zeile1\r\n\tZeile2")).toBe("Zeile1Zeile2");
  });

  it("kodiert alle HTML-Sonderzeichen ohne Doppel-Kodierung", () => {
    expect(bereinigeText(`& < > " '`)).toBe("&amp; &lt; &gt; &quot; &#39;");
    expect(bereinigeText('<script>alert("x")</script>')).toBe(
      "&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;",
    );
  });
});

describe("istSichereUrl", () => {
  it("erlaubt relative Pfade, https:// und mailto: auch nach Trimmen und Großschreibung", () => {
    expect(istSichereUrl("/")).toBe(true);
    expect(istSichereUrl("  /impressum  ")).toBe(true);
    expect(istSichereUrl("/pfad!~ok")).toBe(true);
    expect(istSichereUrl("https://apiata.de/info")).toBe(true);
    expect(istSichereUrl("https://a")).toBe(true);
    expect(istSichereUrl("HTTPS://apiata.de")).toBe(true);
    expect(istSichereUrl("mailto:kontakt@apiata.de")).toBe(true);
    expect(istSichereUrl("MAILTO:a@apiata.de")).toBe(true);
  });

  it("weist leere URLs, Steuerzeichen, Leerzeichen und unsichere Protokolle ab", () => {
    const unsicher = [
      "",
      "   ",
      "//evil.example/phish",
      "/\\evil.example",
      "/pfad mit leerzeichen",
      "/pfad\nHeader: evil",
      "/pfad\r\nX: 1",
      "/pfad\u007f",
      "https://",
      "http://apiata.de",
      "mailto:",
      "mailto:@apiata.de",
      "mailto:ohne-at",
      "javascript:alert(1)",
      "data:text/html,<script>alert(1)</script>",
      "vbscript:msgbox(1)",
      "ftp://apiata.de/datei",
      "relativ-ohne-slash",
    ];

    for (const url of unsicher) {
      expect(istSichereUrl(url)).toBe(false);
    }
  });
});

describe("entfernePersonenDatenAusLog", () => {
  it("maskiert mehrere E-Mail-Adressen und Telefonnummern in einer Log-Zeile", () => {
    const log =
      "Anfrage von max.muster@apiata.de und info+1@sub.firma.de, Tel +49 30 1234567 oder 0171-7654321";
    expect(entfernePersonenDatenAusLog(log)).toBe(
      "Anfrage von [EMAIL] und [EMAIL], Tel [TELEFON] oder [TELEFON]",
    );
  });

  it("maskiert Nummern mit Schrägstrich oder Klammern und lässt kurze Statuszahlen unberührt", () => {
    expect(entfernePersonenDatenAusLog("Kontakt: 030/12345678")).toBe("Kontakt: [TELEFON]");
    expect(entfernePersonenDatenAusLog("Nummer 012345678 gespeichert")).toBe(
      "Nummer [TELEFON] gespeichert",
    );
    expect(entfernePersonenDatenAusLog("Status 200 am 14.12.2026 Port 4321 Code 0123456")).toBe(
      "Status 200 am 14.12.2026 Port 4321 Code 0123456",
    );
  });
});

describe("erfordertBestaetigungFuerLoeschung", () => {
  it("blockiert Löschen ohne Bestätigung und erlaubt bestätigtes Löschen sowie Lesen", () => {
    const unbestaetigt: LoeschAktion = { typ: "loeschen", bestaetigt: false };
    expect(erfordertBestaetigungFuerLoeschung(unbestaetigt)).toBe(false);
    expect(erfordertBestaetigungFuerLoeschung({ typ: "loeschen", bestaetigt: true })).toBe(true);
    expect(erfordertBestaetigungFuerLoeschung({ typ: "lesen", bestaetigt: false })).toBe(true);
    expect(erfordertBestaetigungFuerLoeschung({ typ: "lesen", bestaetigt: true })).toBe(true);
  });
});
