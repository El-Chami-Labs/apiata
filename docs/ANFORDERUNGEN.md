# Anforderungen — Projekt-Steckbrief APIATA

Diese Datei beschreibt Ziel, Umfang und messbare Akzeptanzgrenzen der APIATA-Webseite. Fachliche Basis ist der unverbindliche Erstentwurf (`APiata_Beispiel_Webseite_unverbindlich.html`), der hier produktreif, suchmaschinentauglich, datenschutzfest und barrierefrei geschärft wird.

## 1. Projektprofil

- **Produkt:** APIATA — Webseite für KI-Community, betriebliche Begleitung und lokale KI-Lösungen.
- **Claim:** „KI, die im Betrieb ankommt.“
- **Zielgruppe:** Inhaberinnen, Inhaber und Entscheider kleiner und mittlerer Unternehmen (etwa 1–100+ Mitarbeitende, branchenübergreifend, ohne technisches Vorwissen).
- **Gründer:** Ahmad (Technik, IT-Sicherheit und Compliance) und Patrick (Didaktik und Schulung).
- **Startziel:** Community-Start im **März 2027** mit **50 Gründungsplätzen**.
- **Technik:** Astro + TypeScript (statische Auslieferung, minimale Fremdteile).
- **Daten:** Personenbezogene Daten (Warteliste/Kontakt). EU-Speicherung, Datenminimierung, kein Tracking.
- **KI im Produkt:** Nein. Die Webseite selbst betreibt keine KI-Modelle.
- **Projektgröße:** Mittel (6 Fachbereiche unter `src/<bereich>/`).

## 2. Gezielte Verbesserungen gegenüber dem Erstentwurf

Der unverbindliche HTML-Erstentwurf dient als inhaltliche Vorlage, wird aber für den Produktivbetrieb in zentralen Punkten verbessert:

1. **Echte mehrseitige URLs statt `#/`-Hash-Navigation:** Eigene statische Seiten (`/`, `/methode`, `/angebot/mitgliedschaft`, `/angebot/begleitung`, `/angebot/eigene-ki`, `/check`, `/wissen/ki-kompetenz`, `/wissen/fragen`, `/ueber-uns`, `/warteliste`, `/impressum`, `/datenschutz`, `/404`). Ergebnis: echte Deep-Links, saubere SEO-Metadaten je Seite, funktionierender Browser-Verlauf ohne JavaScript-Zwang.
2. **Echte EU-Warteliste statt `mailto:`-Notlösung:** Im Erstentwurf öffnet das Formular lediglich das lokale E-Mail-Programm (`mailto:`), was auf Mobilgeräten und Webmail-Systemen oft scheitert. Für den Produktivbetrieb wird eine datenschutzkonforme EU-Warteliste mit serverseitiger Validierung, Spam-Schutz (Honeypot, Mindest-Ausfüllzeit, Rate-Limit) und Double-Opt-In vorgesehen.
3. **Schlanke Leistung statt schwerer Laufzeit-Skripte:** Der Erstentwurf bündelt über 500 KB Three.js + Lenis + inline Base64-Schriften in einer einzigen Datei. Die Produktivseite liefert optimierte, selbst gehostete WOFF2-Schriften, schlankes CSS ohne Inline-Stile (strenge CSP) und flüssige Darstellung mit `prefers-reduced-motion`-Respekt bei Lighthouse Performance ≥ 90.
4. **Geschärfte Nutzenargumentation & Vertrauensbelege:** Klare Abgrenzung („Zwischen Großberatung und Alleingang“), konkrete Alltagsbeispiele für KMU-Routinen, transparente Darstellung von Voraussetzungen, Konditionen und Gründerkompetenz (echte Fotos und vollständige Angaben vor Livegang).
5. **Echte Barrierefreiheit (WCAG 2.1 AA):** Tastaturbedienbare Menüs, eindeutige Überschriften-Hierarchie, Skip-Link, sichtbare Fokus-Rahmen, Kontrast ≥ 4,5:1 (Fließtext) bzw. ≥ 7:1 im Basis-Layout, kein Verlust von Inhalten bei abgeschalteter Animation.
6. **Saubere Trennung von Fakten und Platzhaltern:** Alle noch offenen Geschäftsdaten (Impressum, Preise/Konditionen, echte Kontakt-E-Mail, Löschfristen, Hosting-/E-Mail-Anbieter, Gründerfotos) werden eindeutig als Platzhalter geführt und dürfen erst nach vollständiger Befüllung live gehen.
7. **Sicherheits-Header & strikte CSP:** Auslieferung mit `public/_headers` (CSP ohne `unsafe-inline`, HSTS, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`).

## 3. Kern (MVP) — verbindlicher Umfang bis zum Start

Jeder MVP-Punkt gilt erst als erfüllt, wenn seine Akzeptanzgrenze messbar bestanden ist.

### M-1: Startseite (`src/startseite/`, Route `/`)

- **Inhalt:** Positionierung („KI, die im Betrieb ankommt“), 4 Kernnutzen (Lernen, Austauschen, Abgeben, Gewinnen), „Der dritte Weg“ (Großberatung vs. Alleingang vs. APIATA), typische KMU-Routinen, Kurzüberblick der 6-Schritte-Methode, 3 Angebotsstufen, Einstieg zum APIATA-Check, Gründer-Kurzvorstellung (Ahmad & Patrick) und Abschluss-Aufruf zu den 50 Gründungsplätzen (Start März 2027).
- **Akzeptanzgrenze:** Alle Abschnitte semantisch gegliedert (`h1` genau einmal), alle Handlungsaufrufe verlinken auf echte Ziel-URLs mit HTTP 200, kein horizontaler Überlauf bei 390 px und 1280 px, 0 externe Netzwerkanfragen, Lighthouse Performance/Accessibility/SEO ≥ 90.

### M-2: APIATA-Methode (`src/wissen/` oder `/methode`, Route `/methode`)

- **Inhalt:** Der 6-Schritte-Kreislauf (**01 Analysieren, 02 Planen, 03 Integrieren, 04 Anwenden, 05 Trainieren, 06 Ausbauen**) im Überblick und im Detail, mit Hinweis auf kontinuierliche Wiederholung.
- **Akzeptanzgrenze:** Alle 6 Schritte sind vollständig, barrierefrei und ohne JavaScript lesbar; direkte Einstiege zu `/check` und `/warteliste` funktionieren (HTTP 200).

### M-3: Angebot (`src/angebot/`, Routen `/angebot/mitgliedschaft`, `/angebot/begleitung`, `/angebot/eigene-ki`)

- **Inhalt:**
  - _Community-Mitgliedschaft:_ 4 Bausteine (Kurse, Workflows, Austausch, wöchentlicher Live-Call), Zielgruppe (KMU bis ca. 100 MA, ohne Vorwissen), 50 Gründungsplätze ab März 2027, transparente Konditionen.
  - _Begleitung im Betrieb:_ Einführung entlang der 6 Schritte direkt im Unternehmen inkl. Sicherheit & Compliance, klarer Rahmen (Umfang, Dauer, Kosten).
  - _Eigene, lokale KI:_ Betrieb auf eigenen Systemen mit eigenen Daten (Datenkontrolle, Anbieterunabhängigkeit, Zuschnitt auf betriebliche Unterlagen), Voraussetzungen & Ablauf.
- **Akzeptanzgrenze:** Alle 3 Unterseiten über Navigation und Footer erreichbar, klare Unterscheidung der Angebote, offene Preis-/Rahmen-Platzhalter sind vor Livegang durch freigegebene Angaben ersetzt.

### M-4: APIATA-Check (`src/check/`, Route `/check`)

- **Inhalt:** Kostenloser Selbsttest mit 8 Fragen (je 4 Antwortstufen, 0–3 Punkte → Reifegrad 0–100 %). 4 Ergebnisstufen:
  - 0–24 %: _Am Anfang_ (nächster Schritt: 01 Analysieren)
  - 25–49 %: _Erste Schritte_ (nächster Schritt: 02 Planen)
  - 50–74 %: _Auf dem Weg_ (nächster Schritt: 04 Anwenden & 05 Trainieren)
  - 75–100 %: _Bereit zum Ausbauen_ (nächster Schritt: 06 Ausbauen)
- **Datenschutz & Funktionen:** Läuft vollständig lokal im Browser, speichert und überträgt ohne aktive Handlung nichts, bietet saubere PDF-Ausgabe über die Browser-Druckansicht (`@media print`), optionalen Neustart und Übergabe des Ergebnisses an die Warteliste.
- **Akzeptanzgrenze:** Bewertungslogik durch Unit-Tests (inkl. Randwerte 0, 25, 50, 75, 100 %) abgedeckt; vollständiger Durchlauf per Tastatur und Maus im E2E-Test bestanden; 0 Netzwerkanfragen während des gesamten Checks; Drucklayout enthält Ergebnis, Stufe, Empfehlung und Antworten.

### M-5: Wissen & Über uns (`src/wissen/`, Routen `/wissen/ki-kompetenz`, `/wissen/fragen`, `/ueber-uns`)

- **Inhalt:**
  - _KI-Kompetenz (Art. 4 KI-VO):_ Pflicht seit 2. Februar 2025, wen sie betrifft, was „ausreichend“ bedeutet, wie Schritt 05 „Trainieren“ hilft, klarer Hinweis „keine Rechtsberatung“.
  - _Häufige Fragen (FAQ):_ Mindestens die 8 Kernfragen (Start, Zielgruppe, Vorwissen, Preis/Konditionen, Unterschied Community/Begleitung, Unverbindlichkeit Warteliste, Datenschutz, Schulungspflicht) als barrierefreie `<details>`-Elemente.
  - _Über uns:_ Vorstellung Ahmad (Technik, IT-Sicherheit & Compliance) und Patrick (Didaktik & Schulung), 3 Grundwerte (Praxisnah, Gemeinsam, Unabhängig).
- **Akzeptanzgrenze:** Alle 3 Seiten ohne JavaScript voll nutzbar, keine ungeprüften Rechtsaussagen ohne Hinweis, echte Gründerfotos (lokal optimiert, `alt`-Text) vor Livegang eingebunden.

### M-6: Warteliste (`src/warteliste/`, Route `/warteliste`)

- **Inhalt:** Unverbindliche Eintragung für die 50 Gründungsplätze mit Pflichtfeldern (Name, Unternehmen, E-Mail-Adresse, Datenschutz-Kenntnisnahme) und freiwilligen Angaben (Mitarbeiterzahl, Branche, Wunsch, optionales Check-Ergebnis).
- **Technik & Schutz:** Eingabeprüfung in `src/gemeinsam/validierung.ts` und `src/warteliste/index.ts`, Spam-Schutz (Honeypot-Feld, Mindest-Ausfüllzeit ≥ 2 s, serverseitiges Rate-Limit), EU-Speicherung, Double-Opt-In per Bestätigungs-E-Mail und dokumentierter Löschprozess.
- **Akzeptanzgrenze:** Ungültige Pflichtfelder, ungültige E-Mails, XSS-Zeichenketten und Spam-Bots werden abgewiesen (Unit- und Sicherheitstests grün); gültige Einträge lösen genau eine Bestätigungsanfrage aus; personenbezogene Daten landen nie in URLs oder Server-Logs.

### M-7: Rechtliches & Fehlerseite (`src/rechtliches/`, Routen `/impressum`, `/datenschutz`, `/404`)

- **Inhalt:** Vollständiges Impressum nach § 5 DDG (und § 18 Abs. 2 MStV soweit einschlägig), Datenschutzerklärung nach DSGVO (EU-Hosting, Server-Protokolle, lokaler Check, Warteliste mit Rechtsgrundlage & Löschfrist, Betroffenenrechte Art. 15–21 & 77 DSGVO), klare 404-Fehlerseite mit Rückweg zur Startseite.
- **Akzeptanzgrenze:** Impressum und Datenschutz sind von jeder Seite mit maximal 1 Klick erreichbar; solange kein Tracking eingesetzt wird, erscheint kein Cookie-Banner (`brauchtCookieBanner() === false`); vor Livegang enthält keine Pflichtseite einen Platzhaltertext.

## 4. Später (nach dem MVP-Start)

Folgende Erweiterungen werden bewusst erst in späteren Läufen nach dem Start umgesetzt:

- **S-1: Geschützter Mitgliederbereich / Login:** Persönlicher Zugang zu Kursen, Workflow-Bibliothek und Live-Call-Terminen. _Akzeptanzgrenze:_ Eigene Sicherheitsprüfung (Authentifizierung, Sitzungsschutz, Rollentrennung) und AVV abgeschlossen, bevor Zugangsdaten verarbeitet werden.
- **S-2: Praxisbeispiele & Fachartikel (Blog):** Redaktionelle Fallstudien aus KMU-Betrieben und kompakte KI-Leitfäden. _Akzeptanzgrenze:_ Statische Astro-Content-Collection, 0 externe Tracker, eigene Metadaten je Beitrag.
- **S-3: Terminbuchung für Erstgespräche:** Buchung von Kennenlern- oder Begleitungsgesprächen über einen EU-konformen Anbieter mit AVV. _Akzeptanzgrenze:_ Keine Drittanbieter-Skripte auf normalen Inhaltsseiten; Einbettung nur mit sauberem Datenschutz-Hinweis oder auf eigener Seite.
- **S-4: Newsletter-Automation (EU):** Strukturierte Vorab-Updates für die Warteliste über einen EU-Dienstleister mit AVV und Ein-Klick-Abmeldung. _Akzeptanzgrenze:_ Double-Opt-In protokolliert, Abmeldelink in jeder Nachricht, echtes Löschen innerhalb der definierten Frist.

## 5. Nicht-Ziele (bewusste Abgrenzung)

Diese Punkte gehören **nicht** in dieses Produkt und werden aktiv abgelehnt:

- **NZ-1: Keine KI-Funktionen im Webprodukt selbst.** Kein Chatbot, keine KI-Textgenerierung, keine LLM-API-Aufrufe über die Webseite. _Akzeptanzgrenze:_ Keine KI-API-Schlüssel oder Modell-Anbindungen im Repository.
- **NZ-2: Kein Drittanbieter-Tracking und keine Werbenetzwerke.** Kein Google Analytics, kein Meta-Pixel, kein Tag Manager, keine externen Font-CDNs. _Akzeptanzgrenze:_ Sicherheitstest in `tests/sicherheit/sicherheit.test.ts` und E2E-Netzwerkprüfung melden 0 Drittanbieter-Anfragen.
- **NZ-3: Kein Dateiupload durch Besucher.** Besucher laden keine Dokumente, Bilder oder Datenpakete auf den Server hoch. _Akzeptanzgrenze:_ Kein Upload-Formular (`type="file"`) und kein Upload-Endpunkt im Code.
- **NZ-4: Kein Online-Bezahlsystem im MVP.** Keine Kreditkarten-, Stripe- oder Checkout-Abwicklung während der Wartelisten- und Gründungsphase. _Akzeptanzgrenze:_ Keine Zahlungs-SDKs in `package.json` und keine Zahlungsdaten in der Anwendung.
