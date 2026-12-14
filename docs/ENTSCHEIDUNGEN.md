# Entscheidungslog (`docs/ENTSCHEIDUNGEN.md`)

> **Regel (Append-only):** Bestehende Einträge werden niemals überschrieben oder gelöscht. Neue Entscheidungen werden mit fortlaufender Nummer (`E-6`, `E-7`, …) unten angehängt. Wird eine frühere Entscheidung revidiert, verweist der neue Eintrag ausdrücklich darauf.

---

## E-1: Technikwahl — Astro + TypeScript statt Next.js

- **Datum:** 2026-12-14
- **Status:** Beschlossen
- **Optionen:**
  - _Variante A (gewählt):_ Astro + TypeScript (statische Auslieferung, Insel-Architektur ohne unnötiges Client-JavaScript).
  - _Variante B (verworfen):_ Next.js (React-Framework mit schwererer Laufzeit und größerem Abhängigkeitsbaum).
- **Begründung:** APIATA ist eine inhaltsstarke Unternehmens- und Community-Webseite ohne KI-Laufzeit im Produkt. Astro liefert standardmäßig reines, schnelles HTML/CSS aus, benötigt nur ein einziges Produkt-Fremdpaket (`astro`), erfüllt strenge CSP-Regeln ohne Inline-Tricks und erreicht stabil Lighthouse ≥ 90 auf Handy und Rechner.
- **Konsequenzen:** Jede Seite wird statisch unter `src/pages/` gebaut; interaktive Elemente (wie später der APIATA-Check) laufen gezielt und ohne unnötigen Rahmen-Ballast.

## E-2: Vollständige Ablösung des alten Agenten-Kit 3

- **Datum:** 2026-12-14
- **Status:** Beschlossen (mit ausdrücklicher Freigabe des Auftraggebers nach Regel 10)
- **Kontext:** Im Repository befand sich ein umfangreiches Alt-Gerüst („Agenten-Kit 3“ mit Design-Bibliothek, Vorlagen und alten Hilfsskripten), das nicht zur neuen klaren Fundament-Architektur passte.
- **Entscheidung:** Das alte Agenten-Kit 3 wird vollständig entfernt und durch das neue, schlanke APIATA-Projektfundament auf dem Branch `fundament` abgelöst.
- **Konsequenzen:** Sauberer Neuanfang ohne Altlasten; alle neuen Regeln, Prüfungen und Sperren sind von Grund auf dokumentiert und technisch erzwungen.

## E-3: Werkzeug-Stack mit festen Versionen, ohne GPL/AGPL und Sperrklinke

- **Datum:** 2026-12-14
- **Status:** Beschlossen
- **Entscheidung:** Festlegung des Prüf- und Bau-Werkzeugkastens mit exakt gepinnten Versionen (kein `^`, kein `~`) und ausschließlich permissiven Lizenzen (kein GPL/AGPL):
  - Produkt: `astro` `7.4.7`
  - Format: `prettier` `3.10.3` + `prettier-plugin-astro` `1.1.2`
  - Lint: `eslint` `10.14.0` (`@eslint/js` `10.0.1`, `typescript-eslint` `8.72.1`, `globals` `17.14.0`)
  - Typen: `typescript` `6.0.3` + `@astrojs/check` `0.9.12` + `@types/node` `22.20.5`
  - Tests & Kernwege: `vitest` `5.1.0`, `@playwright/test` `1.63.0`
  - Hygiene & Lücken: `knip` `6.56.1`, `jscpd` `5.4.3`, `npm audit`
  - Geheimnisse: `gitleaks` `8.30.1` (MIT) + deterministische Hook-Prüfung (`scripts/sperren/geheimnis-hook.mjs`)
  - Mutation & Echtprüfung: `@stryker-mutator/core` `10.1.1` + `@stryker-mutator/vitest-runner` `10.1.1`, `lighthouse` `13.8.0`
- **Sperrklinke:** Alle Werkzeug-Grenzen werden in `bau/altbestand.json` auf `0` festgeschrieben und durch `scripts/sperrklinke.mjs` überwacht. Alle Fremdteile sind in `bau/fremdteile.json` und `THIRD_PARTY_NOTICES` erfasst.
- **Konsequenzen:** Jede neue Warnung, jeder neue Code-Duplikat-Block und jede Lizenzabweichung lässt Gate 1 oder Gate 2 sofort fehlschlagen.

## E-4: Datenschutz, EU-Betrieb & Rechtliches von Anfang an

- **Datum:** 2026-12-14
- **Status:** Beschlossen
- **Entscheidung:**
  - Ausschließliches Hosting und Verarbeitung personenbezogener Daten (Warteliste/E-Mail) in der EU.
  - Strenge Datenminimierung: nur für die Warteliste notwendige Pflichtfelder; der APIATA-Check läuft lokal im Browser ohne Speicherung.
  - Kein Drittanbieter-Tracking, keine Werbenetzwerke, keine externen Font-CDNs → selbst gehostete Assets/Schriften, daher kein Cookie-Banner erforderlich (`brauchtCookieBanner() === false`).
  - Echtes Löschen (Hard Delete) statt bloßem Ausblenden sowie verpflichtende Auftragsverarbeitungsverträge (AVV) vor Livegang.
- **Konsequenzen:** Rechtliche Risiken werden strukturell minimiert; jeder versehentliche Eintrag externer Tracker oder Font-CDNs wird in `tests/sicherheit/sicherheit.test.ts` sofort blockiert.

## E-5: Fachbereichs-Architektur mit genau einem Eingang je Bereich

- **Datum:** 2026-12-14
- **Status:** Beschlossen
- **Entscheidung:** Die Anwendung wird fachlich in 6 eigenständige Bereiche unter `src/<bereich>/` gegliedert: `startseite`, `angebot`, `check`, `wissen`, `warteliste` und `rechtliches`. Gemeinsame Sicherheits-, Validierungs- und Basis-Verträge liegen in `src/gemeinsam/`.
- **Schnittstellen-Regel:** Jeder Bereich und `src/gemeinsam/` besitzt genau einen öffentlichen Eingang `index.ts`. Seiten (`src/pages/`) sprechen nur über `index.ts` mit Fachbereichen; Fachbereiche greifen niemals quer in interne Dateien eines anderen Fachbereichs.
- **Konsequenzen:** Klare Grenzen für kleine Läufe (≤ 8 Punkte), gute Testbarkeit pro Bereich und automatische Kontrolle auf toten Code durch `knip`.
