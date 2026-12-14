# Teststrategie & Kernwege (`docs/TESTS.md`)

Diese Datei beschreibt Testpyramide, priorisierte Kernwege, Ausgangswerte und verbindliche Testregeln für APIATA.

## 1. Testpyramide (Pyramide statt Eistüte)

Wir testen die Masse schnell und nah am Code und prüfen im echten Browser gezielt die wichtigsten Nutzerwege:

| Ebene                                | Speicherort                           | Umfang & Ziel                                                                                                                               | Laufzeit      | Wann                        |
| ------------------------------------ | ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | ------------- | --------------------------- |
| **Unit-Tests**                       | `tests/unit/`                         | 1–3 gezielte Tests je Geschäfts- oder Validierungsregel (inkl. Randwerte)                                                                   | Millisekunden | Gate 1 (`pruef:schnell`)    |
| **Integrations-Tests**               | `tests/integration/`                  | 2–5 Tests je Fachbereich für Zusammenspiel von Verträgen, Eingängen (`index.ts`) und Konfiguration (`public/_headers`)                      | < 2 Sekunden  | Gate 1 (`pruef:schnell`)    |
| **Sicherheits- & Sperren-Tests**     | `tests/sicherheit/`, `tests/sperren/` | Genau 1 klar benannter Test je Sicherheitsregel (nie Quarantäne!) + Rot/Grün-Nachweis jeder Hook-Sperre                                     | < 2 Sekunden  | Gate 1 (`pruef:schnell`)    |
| **Kernwege im echten Browser (E2E)** | `tests/e2e/`                          | Höchstens 10 priorisierte Kernwege auf Desktop (`1280×800`) und Handy (`390×844`) per Playwright                                            | < 3 Minuten   | Gate 2 (`pruef:gruendlich`) |
| **Mutationstests (Stryker)**         | `stryker.config.mjs`                  | Ausschließlich auf Kernlogik und Sicherheitsregeln (`src/gemeinsam/sicherheit.ts`, `src/gemeinsam/validierung.ts`, später Check-Auswertung) | < 3 Minuten   | Gate 2 (`pruef:gruendlich`) |
| **Echtprüfung (Gate 3)**             | `scripts/gates/gate3.mjs`             | Tote Links = 0 + Lighthouse Handy & Rechner (Performance, Accessibility, SEO je ≥ 90) gegen echte Vorschau                                  | < 5 Minuten   | Gate 3 (`pruef:echt`)       |

## 2. Priorisierte Kernwege (E2E-Liste für APIATA)

Die E2E-Suite (`tests/e2e/kernwege.spec.ts`) deckt maximal diese **10 Kernwege** ab. Im Fundament-Gerüst laufen die Wege 1, 8, 9 und 10 sofort; die übrigen werden exakt mit den jeweiligen Fachbereichs-Läufen aktiviert:

1. **Startseite & Grundgesundheit (`/`):** Seite lädt mit HTTP 200, 0 `console.error`, 0 `pageerror`, 0 Drittanbieter-Anfragen, kein horizontaler Überlauf auf Desktop (`1280px`) und Handy (`390px`).
2. **Einstieg Startseite → Methode (`/methode`):** Hauptnavigation führt zur 6-Schritte-Methode; alle 6 Schritte sichtbar und lesbar.
3. **Angebots-Übersicht (`/angebot/mitgliedschaft`, `/angebot/begleitung`, `/angebot/eigene-ki`):** Alle drei Angebotsseiten sind per Maus und Tastatur erreichbar und verweisen klar auf Check und Warteliste.
4. **APIATA-Check komplett (`/check`):** 8 Fragen beantworten, Zurück-Schritt testen, Ergebnis-Stufe (0–100 %) anzeigen, Neustart prüfen — bei 0 Netzwerkanfragen.
5. **APIATA-Check → Warteliste:** Ergebnis-Übergabe aus dem Check in das Wartelisten-Formular bleibt konsistent.
6. **Warteliste gültige Eintragung (`/warteliste`):** Pflichtfelder korrekt ausfüllen und absenden → eindeutige Rückmeldung ohne Seitenfehler; keine Personendaten in der URL.
7. **Warteliste ungültige Eingabe & Spam-Schutz (`/warteliste`):** Leere Pflichtfelder oder ungültige E-Mail zeigen klare, barrierefreie Fehlermeldung (`role="alert"`), kein Versand.
8. **Wissen & Pflichtseiten (`/impressum`, `/datenschutz`, später `/wissen/ki-kompetenz`, `/wissen/fragen`, `/ueber-uns`):** Alle internen `<a>`-Links liefern HTTP 200, Impressum und Datenschutz sind von überall mit 1 Klick erreichbar.
9. **Fehlerseite (`/404` / unbekannter Pfad):** Unbekannte URL zeigt eine klare 404-Seite mit funktionierendem Rückweg zur Startseite.
10. **Mobile Navigation & Tastaturbedienung (`390×844`):** Skip-Link funktioniert, Menü lässt sich per Tastatur öffnen/schließen (`Escape`), Fokus bleibt sichtbar, kein Layout-Überlauf.

## 3. Ausgangswerte (Baseline)

- **Werkzeug-Sperrklinke (`bau/altbestand.json`):** Für alle Werkzeuge (`prettier`, `eslint`, `typen`, `knip`, `jscpd`, `npmAudit`, `gitleaks`) gilt der Ausgangswert **`0`** — keine einzige geduldete Alt-Warnung.
- **Mutationstest (Stryker):**
  - Untergrenze (bricht Gate 2): **80 %** (`thresholds.break = 80`)
  - Zielwert für Kernlogik & Sicherheit: **≥ 90 %** (`thresholds.high = 90`)
- **Lighthouse (Gate 3, Handy & Rechner):** Performance ≥ 90, Accessibility ≥ 90, SEO ≥ 90.

## 4. Verbindliche Testregeln

- **Pyramide statt Eistüte:** Logik, Randwerte und Fehlerfälle werden in Unit-Tests geprüft, nicht als langsame Browser-Klickstrecken.
- **Verhalten statt Code-Wortlaut:** Tests prüfen beobachtbares Verhalten (Ein-/Ausgabe, Rollen, Texte, HTTP-Status), nicht interne Variablennamen oder Implementierungsdetails.
- **Keine festen Wartezeiten:** Niemals `waitForTimeout(1000)` oder blindes `sleep`. Immer auf konkrete Zustände warten (sichtbares Element, HTTP 200, abgeschlossene Navigation).
- **Quarantäne-Regel:** Ein wackeliger (flaky) normaler Test darf höchstens für **1 Lauf** mit Begründung und Ticket-Eintrag in `docs/sammelliste.md` in Quarantäne — im nächsten Lauf wird er repariert oder ersetzt. **Sicherheitstests (`tests/sicherheit/`) und Sperren-Tests (`tests/sperren/`) dürfen niemals in Quarantäne.**
- **Zeitgrenzen sind harte Regeln:**
  - **Gate 1:** strikt **< 3 Minuten**
  - **Gate 2:** strikt **< 15 Minuten**
  - Wird eine Grenze überschritten, wird nicht einfach gewartet oder das Limit hochgesetzt: Tests werden zusammengelegt, in eine schnellere Pyramiden-Ebene verlagert oder redundante Prüfungen gestrichen.
