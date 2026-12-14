# Systemkarte (`docs/SYSTEMKARTE.md`)

Übersicht über alle Ordner, erlaubte Abhängigkeiten zwischen Bereichen und den schnellen Wegweiser bei Fehlern.

## 1. Ordnerübersicht

| Ordner / Datei     | Aufgabe                                                                                                                                    |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `src/pages/`       | Astro-Seitenrouten (`/`, `/impressum`, `/datenschutz`, `/404` sowie künftige Fachseiten)                                                   |
| `src/layouts/`     | Gemeinsames Seiten-Layout (`BasisLayout.astro`, barrierefrei, ohne Inline-CSS/JS)                                                          |
| `src/styles/`      | Globales, CSP-konformes Stylesheet (`basis.css`)                                                                                           |
| `src/gemeinsam/`   | Gemeinsame Sicherheits- und Validierungs-Kernbausteine (`sicherheit.ts`, `validierung.ts`, Eingang `index.ts`)                             |
| `src/startseite/`  | Fachbereich Startseite (Eingang `index.ts`)                                                                                                |
| `src/angebot/`     | Fachbereich Angebot: Mitgliedschaft, Begleitung, Eigene lokale KI (Eingang `index.ts`)                                                     |
| `src/check/`       | Fachbereich APIATA-Check: Fragen, Bewertung, Druckdaten (Eingang `index.ts`)                                                               |
| `src/wissen/`      | Fachbereich Wissen: Methode, Art. 4 KI-VO, FAQ, Über uns (Eingang `index.ts`)                                                              |
| `src/warteliste/`  | Fachbereich Warteliste: Formular-Vertrag & Eingabeprüfung (Eingang `index.ts`)                                                             |
| `src/rechtliches/` | Fachbereich Rechtliches: Impressum, Datenschutz, Tracking-/Cookie-Status (Eingang `index.ts`)                                              |
| `public/`          | Statische Auslieferungsdateien (`_headers` für Sicherheits-Header, `robots.txt`, später lokale Schriften/Bilder)                           |
| `tests/`           | Tests nach Ebenen: `unit/`, `integration/`, `sicherheit/`, `sperren/`, `e2e/`                                                              |
| `scripts/`         | Reine Node-22-ES-Module (`.mjs`) ohne Fremdpakete: `gates/` (Gate 1–3), `sperren/` (Hooks), `beleg.mjs`, `sperrklinke.mjs`, `lizenzen.mjs` |
| `.agent/`          | Agenten-Konfiguration mit harten Sperren (`settings.json`)                                                                                 |
| `.githooks/`       | Lokale Git-Hooks (`pre-commit` für Geheimnis-Scan, aktiviert via `npm run hooks:einrichten`)                                               |
| `.github/`         | CI-Workflow (`.github/workflows/pruefung.yml` für Gate 1, Gate 2, Gate 3)                                                                  |
| `bau/`             | Bau- und Kontrollregister: `fremdteile.json`, `altbestand.json` sowie versiegelte Belege unter `bau/belege/` (lokal, nicht eingecheckt)    |
| `docs/`            | Verbindliche Projektdokumentation (je Thema eine Wahrheit)                                                                                 |

## 2. Wer darf mit wem sprechen? (Bereichsgrenzen)

```text
src/pages/*.astro
   ├── darf importieren: src/layouts/*, src/styles/*
   └── darf importieren: src/<bereich>/index.ts (und src/gemeinsam/index.ts)

src/<bereich>/*
   ├── darf importieren: eigene Dateien im selben Bereich
   ├── darf importieren: src/gemeinsam/index.ts
   └── VERBOTEN: direkte Importe aus internen Dateien eines anderen src/<bereich>/!

src/gemeinsam/*
   └── VERBOTEN: Importe aus einem Fachbereich src/<bereich>/ (keine Zyklen!)
```

- **Ein Eingang pro Bereich:** Jeder Fachbereich exportiert nur das, was andere tatsächlich nutzen, über genau eine `index.ts`.
- **Keine toten Exporte:** `knip` prüft in Gate 2, dass keine ungenutzten Dateien oder Exporte liegen bleiben.

## 3. Fehler-Wegweiser (Symptom → erste Anlaufstelle)

| Symptom / Fehlermeldung                    | Zuerst prüfen (Datei / Befehl)                                                                                                                                                                |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Stop-Hook blockiert „Fertig“-Meldung       | `npm run pruef:schnell` ausführen → prüft & versiegelt `bau/belege/gate1.json` über `scripts/sperren/stop-gate1.mjs`                                                                          |
| Format- oder Lint-Fehler / Warnungen > 0   | `npm run format` danach `npm run pruef:format` und `npm run pruef:lint` (`eslint.config.mjs`, `.prettierrc.json`)                                                                             |
| TypeScript- oder Astro-Typfehler           | `npm run pruef:typen` (`tsconfig.json`, `astro.config.mjs`)                                                                                                                                   |
| Geheimnis-Fund bei Commit oder Gate 1      | `npm run pruef:geheimnisse` → betroffenes Secret entfernen/rotieren (`scripts/sperren/geheimnis-hook.mjs`, `.githooks/pre-commit`, `.gitleaks.toml`)                                          |
| Git- oder Befehlssperre blockiert Kommando | Befehl gegen Regeln in `Agent.md` (Regeln 10, 12, 13) prüfen (`scripts/sperren/git-sperre.mjs`, `scripts/sperren/befehl-sperre.mjs`, `.agent/settings.json`)                                  |
| Sicherheitstest schlägt fehl               | Ursache in `src/gemeinsam/sicherheit.ts`, `src/gemeinsam/validierung.ts`, `public/_headers` oder `src/rechtliches/index.ts` beheben (`npm run pruef:sicherheit`) — niemals Test deaktivieren! |
| Lizenz- oder Fremdteile-Prüfung rot        | `npm run pruef:lizenzen` → exakte Version in `package.json`, Eintrag in `bau/fremdteile.json` & `THIRD_PARTY_NOTICES`, keine GPL/AGPL (`scripts/lizenzen.mjs`)                                |
| Sperrklinke verletzt                       | `node scripts/sperrklinke.mjs --check` → neue Warnungen beheben statt `bau/altbestand.json` anzuheben                                                                                         |
| Toter oder doppelter Code in Gate 2        | `npm run pruef:tot` (`knip.json`) bzw. `npm run pruef:doppelt` (`.jscpd.json`)                                                                                                                |
| Mutationstest unter 80 %                   | `npm run pruef:mutation` → fehlende Randwert-/Branch-Tests in `tests/unit/validierung.test.ts` ergänzen (`stryker.config.mjs`)                                                                |
| E2E-Kernweg oder Layout-Überlauf rot       | `npm run pruef:wege` → `tests/e2e/kernwege.spec.ts`, `src/layouts/BasisLayout.astro`, `src/styles/basis.css`                                                                                  |
| Gate 3: Tote Links oder Lighthouse < 90    | `npm run pruef:echt` → Linkziele, Kontraste, Meta-Tags, fehlende Inline-Skripte/Asset-Größen prüfen (`scripts/gates/gate3.mjs`, `public/_headers`)                                            |
