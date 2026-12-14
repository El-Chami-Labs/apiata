# Sammelliste (`docs/sammelliste.md`)

Alles, was nicht in den laufenden Lauf (≤ 8 Punkte) passt oder als `hinweis` aus der Prüfung entsteht, wird hier festgehalten und in späteren, klar abgegrenzten Läufen umgesetzt.

## Vorlage für neue Einträge

```markdown
- [ ] **[SL-XX] Kurzer Titel** (Bereich: `src/<bereich>/` | Priorität: Hoch/Mittel/Niedrig)
  - **Nutzen:** Ein Satz zum Zweck.
  - **Akzeptanzgrenze:** Messbares Ergebnis.
```

## Offene Punkte (für Läufe nach dem Fundament)

- [ ] **[SL-01] Echte Geschäfts-, Impressums- & Datenschutzdaten einpflegen** (Bereich: `src/rechtliches/` | Priorität: Hoch, Blocker vor Livegang)
  - **Nutzen:** Ersetzt alle Platzhalter auf `/impressum` und `/datenschutz` durch verbindliche Angaben (§ 5 DDG, § 18 Abs. 2 MStV, EU-Hoster, E-Mail-Anbieter, Löschfrist, echte Kontakt-E-Mail).
  - **Akzeptanzgrenze:** 0 Vorkommen von `Platzhalter` oder `example.invalid` auf `/impressum` und `/datenschutz`; AVV-Register in `docs/SICHERHEIT.md` vollständig ausgefüllt.

- [ ] **[SL-02] Professionelles Designsystem & selbst gehostete Schriften** (Bereich: `src/styles/`, `src/layouts/` | Priorität: Hoch)
  - **Nutzen:** Überführt die Markenidentität von APIATA (Typografie, Farb- und Kontrastsystem, responsives Layout, reduzierte Bewegung) sauber ohne Inline-CSS und ohne externe Font-CDNs.
  - **Akzeptanzgrenze:** Alle Schriften lokal als WOFF2 eingebunden, strikte CSP ohne `unsafe-inline` bleibt grün, Lighthouse Accessibility & Performance ≥ 90 auf Handy und Rechner.

- [ ] **[SL-03] Startseite, Methode & Angebotsseiten umsetzen** (Bereich: `src/startseite/`, `src/angebot/`, `src/wissen/` | Priorität: Hoch)
  - **Nutzen:** Baut die Produktinhalte für `/`, `/methode`, `/angebot/mitgliedschaft`, `/angebot/begleitung` und `/angebot/eigene-ki` mit echten statischen URLs statt `#/`-Hashes.
  - **Akzeptanzgrenze:** Alle Seiten ohne JavaScript lesbar, Navigation Desktop & Handy im E2E-Test grün, Konditionen/Preise klar getrennt von bestätigten Fakten.

- [ ] **[SL-04] APIATA-Check (8 Fragen, Auswertung & PDF-Drucklayout)** (Bereich: `src/check/` | Priorität: Hoch)
  - **Nutzen:** Ermöglicht KMU-Inhabern den kostenlosen, rein lokalen KI-Reifegrad-Check (0–100 %, 4 Stufen, nächster Methoden-Schritt) inkl. sauberem `@media print`-PDF.
  - **Akzeptanzgrenze:** 100 % Abdeckung der 4 Stufen und Randwerte in Unit-Tests (Stryker ≥ 90 %), kompletter E2E-Durchlauf bei 0 Netzwerkanfragen.

- [ ] **[SL-05] Wissensseiten (Art. 4 KI-VO, FAQ) & Über uns inkl. Gründerfotos** (Bereich: `src/wissen/` | Priorität: Mittel)
  - **Nutzen:** Liefert `/wissen/ki-kompetenz` (mit Hinweis „keine Rechtsberatung“), `/wissen/fragen` (barrierefreie `<details>`) und `/ueber-uns` mit echten, lokal optimierten Fotos von Ahmad und Patrick.
  - **Akzeptanzgrenze:** Alle 3 Routen erreichbar (HTTP 200), alle Bilder mit sinnvollen `alt`-Texten und optimierter Dateigröße (WebP/AVIF).

- [ ] **[SL-06] EU-Wartelisten-Backend, Double-Opt-In & Löschprozess** (Bereich: `src/warteliste/` | Priorität: Hoch)
  - **Nutzen:** Löst die unverbindliche `mailto:`-Notlösung aus dem Erstentwurf durch ein zuverlässiges EU-Wartelisten-Formular mit Double-Opt-In, Rate-Limit und echtem Hard-Delete ab.
  - **Akzeptanzgrenze:** Honeypot, Zeitprüfung (≥ 2 s), Rate-Limit und E-Mail-Validierung greifen; keine Personendaten in Logs/URLs; AVV in `docs/SICHERHEIT.md` dokumentiert.

- [ ] **[SL-07] Spätere Erweiterungen nach MVP-Start** (Bereich: projektübergreifend | Priorität: Niedrig)
  - **Nutzen:** Umfasst die in `docs/ANFORDERUNGEN.md` unter „Später“ genannten Ausbaustufen (Mitgliederbereich/Login, Praxisbeispiele/Blog, EU-Terminbuchung, Newsletter-Automation).
  - **Akzeptanzgrenze:** Wird erst nach abgeschlossenem MVP-Start in einzelne Läufe (≤ 8 Punkte) zerlegt.

- [ ] **[SL-08] `package-lock.json` erzeugen und einchecken (`npm ci`)** (Bereich: `package.json`, `.github/` | Priorität: Mittel)
  - **Nutzen:** Sichert deterministische Installationsbäume über `npm ci` lokal und in GitHub Actions statt `npm install`.
  - **Akzeptanzgrenze:** `package-lock.json` ist eingecheckt; alle CI-Jobs laufen erfolgreich mit `npm ci` bei 0 Audit-Funden.

- [ ] **[SL-09] Gemeinsame Hilfsfunktionen für Sperr-Skripte & Zusatz-Muster** (Bereich: `scripts/sperren/` | Priorität: Niedrig)
  - **Nutzen:** Bündelt doppelt genutzte Parser-Funktionen (`zerlegeInTeilbefehle`, `tokenisiere`, `leseBefehlAusStdin`) an einer Stelle und ergänzt `sudo`- sowie `gh -R ... pr merge`-Prüfungen in `git-sperre.mjs`.
  - **Akzeptanzgrenze:** Keine doppelte Hilfslogik mehr unter `scripts/sperren/`; Unit-Tests decken `sudo git push origin main` und `gh -R owner/repo pr merge` rot ab.
