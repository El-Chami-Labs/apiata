# Sicherheit, Datenschutz & Recht (`docs/SICHERHEIT.md`)

Diese Datei ist die einzige Wahrheit für Sicherheitsregeln, Einfallstore, Geheimnis-Schutz, rechtliche Pflichten und den Umgang mit personenbezogenen Daten bei APIATA.

## 1. Einfallstore (jede Eingabe von außen)

Für jede mögliche Eingabe von außen gelten genau **eine Schutzregel** und **ein konkreter Test**:

| Einfallstor                                                                | Risiko                                                                  | Schutzregel                                                                                                                                                                                                                | Konkreter Test                                                                                   |
| -------------------------------------------------------------------------- | ----------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Nutzerformulare / Warteliste (`Name`, `Unternehmen`, `E-Mail`, `Freitext`) | XSS, Überlänge, ungültige E-Mail, Spam-Bots                             | Alle Felder werden über `pruefePflichtfeld`, `pruefeEmail`, `bereinigeText` und `pruefeSpamSchutz` (`src/gemeinsam/`) sowie `pruefeWartelistenEingabe` (`src/warteliste/index.ts`) geprüft; kein ungeprüftes HTML rendern. | `tests/sicherheit/sicherheit.test.ts` (XSS- & Spam-Tests) + `tests/integration/bereiche.test.ts` |
| APIATA-Check-Eingaben (8 Fragen)                                           | Manipulation der Punktzahl, Injection in Druck-/Ergebnisansicht         | Nur definierte Antwort-Indizes (`0–3`) zulassen; Berechnung rein lokal im Browser; Ausgabe ausschließlich als Text (`textContent`), nie `innerHTML`.                                                                       | `tests/sicherheit/sicherheit.test.ts` (XSS-Test) + Unit-Tests im Check-Lauf                      |
| URL-Pfade & Query-Parameter                                                | Open Redirect, `javascript:`/`data:`-Links, Datenlecks in URLs          | Jede dynamische Ziel-URL wird mit `istSichereUrl` (`src/gemeinsam/sicherheit.ts`) geprüft; personenbezogene Daten dürfen niemals als URL-Parameter transportiert werden.                                                   | `tests/sicherheit/sicherheit.test.ts` (URL-Protokoll-Test)                                       |
| E-Mail / Kontakt (Wartelisten-Versand)                                     | Header-Injection (`\r\n`), Fehlweiterleitung, Missbrauch als Spam-Relay | Steuerzeichen und Zeilenumbrüche werden durch `bereinigeText` / `pruefeEmail` entfernt; fester Empfänger, Double-Opt-In und Rate-Limit beim produktiven Endpunkt.                                                          | `tests/unit/validierung.test.ts` (`pruefeEmail`, `bereinigeText`)                                |
| Datei-Uploads durch Besucher                                               | Schadcode, Speichererschöpfung, Datenabfluss                            | **Vollständig gesperrt** (Nicht-Ziel NZ-3): keine Upload-Formulare (`type="file"`) und keine Upload-Endpunkte.                                                                                                             | `tests/sicherheit/sicherheit.test.ts` + Review nach `pruefer.md`                                 |
| Externe Links & fremde Webseiten                                           | Tabnabbing, ungewollte Drittanbieter-Anfragen, Tracking                 | Keine externen Skripte, Schriften oder Tracker laden; externe Links nur mit `https://` und `rel="noopener noreferrer"`.                                                                                                    | `tests/sicherheit/sicherheit.test.ts` (Drittanbieter-Domain-Test) + `tests/e2e/kernwege.spec.ts` |
| Schnittstellen / APIs (künftiger Wartelisten-Endpunkt)                     | Brute-Force, Flooding, ungeprüfte Payloads                              | Strenge Schema-Prüfung, HTTP-Body-Größenlimit, Rate-Limit pro IP, keine sensiblen Daten in Fehlerantworten oder Logs.                                                                                                      | `tests/sicherheit/sicherheit.test.ts` + Integrations-/API-Test bei Einführung                    |
| Fremde Pakete (`package.json`)                                             | Supply-Chain-Lücken, Lizenzverstöße (GPL/AGPL), stille Updates          | Nur gepinnte Versionen (kein `^`/`~`), Begründung in `bau/fremdteile.json`, `npm audit --audit-level=low` und `scripts/lizenzen.mjs` in Gate 2.                                                                            | `npm run pruef:luecken` & `npm run pruef:lizenzen` (Gate 2)                                      |

## 2. Geheimnisse (Secrets)

- **Ablage:** Schlüssel, Tokens, Zugangsdaten und API-Zugänge gehören ausschließlich in den sicheren Tresor / Secret-Speicher der jeweiligen Plattform (z. B. GitHub Secrets, EU-Hosting-Secrets).
- **Verbot:** Niemals Geheimnisse in Quellcode, Tests, Konfigurationen, `.env`-Dateien im Repo, Logs, Screenshots oder Chat-Nachrichten ablegen.
- **Technische Erzwingung (dreistufig):**
  1. **Lokal vor Commit:** `.githooks/pre-commit` ruft `node scripts/sperren/geheimnis-hook.mjs --staged` (Gitleaks + Musterprüfung) auf.
  2. **Agenten-Sperre:** `.agent/settings.json` blockiert `git commit`/`git push` bei Geheimnis-Fund und sperrt direkten Zugriff auf `.env*`.
  3. **Gate 1 & CI:** `npm run pruef:geheimnisse` prüft den gesamten Stand; in CI mit `--require-gitleaks` und gepinntem Gitleaks `8.30.1`.

## 3. „Was darf nie passieren?“ (harte Sicherheitsregeln)

Jede dieser Regeln hat genau **einen dedizierten Sicherheitstest**, der **niemals übersprungen oder in Quarantäne gestellt** werden darf:

| Nr. | Was darf nie passieren?                                                                                                                                             | Durchsetzung / Test                                                                                                                                                                             |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| S-1 | Bestehende Daten oder Dateien ohne ausdrückliche Bestätigung löschen                                                                                                | `erfordertBestaetigungFuerLoeschung` in `src/gemeinsam/sicherheit.ts` + Test in `tests/sicherheit/sicherheit.test.ts` sowie `scripts/sperren/befehl-sperre.mjs` (`tests/sperren/hooks.test.ts`) |
| S-2 | Agent pusht oder mergt direkt auf `main` oder führt Force-Push / `git tag` aus                                                                                      | `scripts/sperren/git-sperre.mjs` + `.agent/settings.json` + Rot/Grün-Tests in `tests/sperren/hooks.test.ts`                                                                                     |
| S-3 | Ungeprüftes HTML oder gefährliche URL-Protokolle (`javascript:`, `data:`, `//evil.com`) gelangen in die Ausgabe                                                     | `bereinigeText` & `istSichereUrl` + Tests in `tests/sicherheit/sicherheit.test.ts`                                                                                                              |
| S-4 | Personenbezogene Daten (E-Mail-Adressen, Telefonnummern) erscheinen im Klartext in Logs oder URLs                                                                   | `entfernePersonenDatenAusLog` + Test in `tests/sicherheit/sicherheit.test.ts`                                                                                                                   |
| S-5 | Drittanbieter-Tracking oder externe Font-CDNs (`fonts.googleapis.com`, `google-analytics`, `googletagmanager`, `facebook.net`) werden ohne Einwilligung eingebunden | Quellcode-Prüftest in `tests/sicherheit/sicherheit.test.ts` + Netzwerk-Prüfung in `tests/e2e/kernwege.spec.ts`                                                                                  |
| S-6 | Spam-Bots umgehen das Wartelisten-Formular (ausgefüllter Honeypot oder maschinell schnelles Absenden < 2 s)                                                         | `pruefeSpamSchutz` + Test in `tests/sicherheit/sicherheit.test.ts`                                                                                                                              |
| S-7 | Fehlende oder abgeschwächte Sicherheits-Header in der Auslieferung                                                                                                  | Vollständigkeits- & Abgleich-Test zwischen `public/_headers` und `SICHERHEITS_HEADER` in `tests/sicherheit/sicherheit.test.ts` & `tests/integration/bereiche.test.ts`                           |
| S-8 | Pakete mit GPL/AGPL-Lizenz oder ungepinnten Versionen gelangen ins Projekt                                                                                          | `scripts/lizenzen.mjs` (Gate 2, `npm run pruef:lizenzen`)                                                                                                                                       |

## 4. Transport, Sicherheits-Header & Formular-Spam-Schutz

- **HTTPS:** Die produktive Webseite und jede Vorschau laufen ausschließlich über HTTPS mit HSTS (`Strict-Transport-Security`).
- **Sicherheits-Header (`public/_headers` & `SICHERHEITS_HEADER` in `src/gemeinsam/sicherheit.ts`):**
  - `Content-Security-Policy`: `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests`
  - `Strict-Transport-Security`: `max-age=63072000; includeSubDomains; preload`
  - `X-Content-Type-Options`: `nosniff`
  - `X-Frame-Options`: `DENY`
  - `Referrer-Policy`: `strict-origin-when-cross-origin`
  - `Permissions-Policy`: `camera=(), microphone=(), geolocation=()`
- **Kein Inline-CSS / Inline-JS:** Damit `script-src 'self'` und `style-src 'self'` ohne `unsafe-inline` greifen, werden weder Inline-Skripte noch `style="..."`-Attribute verwendet.
- **Formular-Spam-Schutz (dreifach):**
  1. Verstecktes Honeypot-Feld (`honigtopf` muss leer sein).
  2. Mindest-Ausfüllzeit (`dauerMs >= 2000` ms).
  3. Serverseitiges Rate-Limit je IP/Zeitfenster beim produktiven Wartelisten-Endpunkt.

## 5. Rechtliche Pflichten

- **Impressum (`/impressum`):** Pflichtangaben gemäß **§ 5 DDG** (Name/Rechtsform, ladungsfähige Anschrift, Vertretungsberechtigte, direkte Kontaktmöglichkeiten inkl. E-Mail & Telefon, Registereintrag und USt-IdNr. soweit vorhanden) sowie ggf. **§ 18 Abs. 2 MStV**.
- **Datenschutzerklärung (`/datenschutz`):** Vollständige Information nach **Art. 13 DSGVO** (Verantwortlicher, Hosting & Server-Protokolle, lokaler APIATA-Check, Warteliste mit Zweck, Rechtsgrundlage Art. 6 Abs. 1 lit. b/a DSGVO, Empfänger, Löschfrist, Betroffenenrechte Art. 15–21 und Beschwerderecht Art. 77 DSGVO).
- **Cookie-Banner:** Ein Einwilligungs-Banner ist **nur** erforderlich, wenn nicht technisch notwendige Cookies oder Tracking-Werkzeuge eingesetzt werden. APIATA setzt aktuell kein Tracking ein (`brauchtCookieBanner() === false` in `src/rechtliches/index.ts`), daher kein Cookie-Banner.

## 6. Personenbezogene Daten (DSGVO-Praxis)

- **Datenminimierung:** Auf der Warteliste sind nur die für Kontaktaufnahme und Platzvergabe nötigen Felder Pflicht (Name, Unternehmen, E-Mail-Adresse). Mitarbeiterzahl, Branche, Wunsch und Check-Ergebnis bleiben freiwillig. Der APIATA-Check speichert nichts auf dem Server.
- **Speicherort EU:** Hosting, Wartelisten-Datenspeicher und E-Mail-Versand erfolgen ausschließlich bei Anbietern mit Rechenzentren und Datenverarbeitung in der EU/im EWR.
- **Echtes Löschen (Hard Delete):** Bei Widerruf, Löschantrag (Art. 17 DSGVO) oder Ablauf der Löschfrist werden Datensätze physisch gelöscht (kein bloßes `deleted=true`-Flag). Frist für Löschanträge: unverzüglich, spätestens innerhalb von 14 Tagen; automatische Löschung nicht mehr benötigter Wartelistendaten nach Abschluss der Gründungsplatz-Vergabe (konkrete Frist wird vor Livegang in `/datenschutz` benannt). Jede durchgeführte Löschung wird ohne Klartext-Personendaten (nur Zeitstempel + Vorgangs-ID) nachgewiesen.
- **AVV-Register (Auftragsverarbeitungsverträge nach Art. 28 DSGVO):**

| Dienst / Rolle                  | Zweck                                                    | Datenarten                                     | Standort | Status (vor Livegang Pflicht)                    |
| ------------------------------- | -------------------------------------------------------- | ---------------------------------------------- | -------- | ------------------------------------------------ |
| EU-Hosting-Anbieter             | Auslieferung der Webseite, technische Server-Protokolle  | IP-Adresse, Zeitstempel, URL, User-Agent       | EU / EWR | Offen — vor Livegang festlegen & AVV abschließen |
| EU-Wartelisten- & E-Mail-Dienst | Entgegennahme Warteliste, Double-Opt-In, Kontakt-E-Mails | Name, Unternehmen, E-Mail, freiwillige Angaben | EU / EWR | Offen — vor Livegang festlegen & AVV abschließen |
