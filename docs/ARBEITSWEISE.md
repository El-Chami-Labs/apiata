# Arbeitsweise — Ablauf, Prüfstufen, Ready & Done

Diese Datei ist die verbindliche Wahrheit für den Arbeitsablauf, die drei Prüfstufen (Gates) sowie die Definition of Ready und Definition of Done.

## 1. Ablauf eines Laufs

Jede Produkt- oder Strukturänderung folgt exakt diesem Ablauf:

1. **Planung & Ready prüfen:** Höchstens **8 kleine Punkte** auswählen. Alles Weitere geht sofort auf `docs/sammelliste.md`. Jeder Punkt erfüllt die _Definition of Ready_.
2. **Arbeits-Branch erstellen:** Niemals direkt auf `main` arbeiten. Ein Lauf = ein Branch = **genau 1 Pull Request**.
3. **Test zuerst (rot):** Für jeden Punkt zuerst den passenden Test schreiben und belegen, dass er rot ist.
4. **Umsetzung (grün):** Kleinstmögliche Lösung schreiben (KISS & YAGNI), ohne bestehende Dateien oder Tests still zu löschen.
5. **Gate 1 (Schnellprüfung):** `npm run pruef:schnell` lokal laufen lassen — grün, 0 Warnungen, versiegelter Beleg in `bau/belege/gate1.json`.
6. **Gate 2 (Gründliche Prüfung):** Vor Eröffnung des PR `npm run pruef:gruendlich` laufen lassen — grün, 0 Warnungen, Beleg in `bau/belege/gate2.json`.
7. **Unabhängige Prüfung:** Prüfer nach `pruefer.md` prüft ohne Autoren-Begründung. Alle `wichtig`-Befunde werden behoben und erneut durch Gate 1 & 2 bestätigt.
8. **Pull Request:** PR gegen `main` mit klarem Überblick, Akzeptanznachweis und versiegelten Belegen eröffnen. CI (`.github/workflows/pruefung.yml`) läuft grün durch.
9. **Mensch entscheidet & mergt:** Nur der Mensch gibt frei und mergt in `main`.
10. **Gate 3 vor Veröffentlichung:** Gegen die echte Vorschau-Adresse `npm run pruef:echt -- --url <vorschau-url>` ausführen. Erst bei grünem Beleg wird veröffentlicht.

### Stopp-Regel bei Problemen (2-Versuche-Grenze)

- Scheitert ein Punkt nach **höchstens 2 gezielten Versuchen**, wird gestoppt — kein drittes Raten, kein Workaround.
- Der Agent stellt genau **eine** klare A/B-Frage an den Menschen, nennt die Ursache, beide Optionen mit Vor-/Nachteilen und spricht eine klare **Empfehlung** aus.

## 2. Die drei Prüfstufen (Gates)

| Stufe                        | Befehl                     | Zeitgrenze       | Pflicht-Prüfungen                                                                                                                                                                                                                                                                                              | Versiegelter Beleg      |
| ---------------------------- | -------------------------- | ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------- |
| **Gate 1 (Schnell)**         | `npm run pruef:schnell`    | **< 3 Minuten**  | Format (Prettier), Lint (ESLint `--max-warnings=0`), Typen (`astro check` + `tsc`), Unit-/Integrations-/Sicherheits-/Sperren-Tests (Vitest), Geheimnis-Scan (Gitleaks + Hook-Prüfer)                                                                                                                           | `bau/belege/gate1.json` |
| **Gate 2 (Gründlich)**       | `npm run pruef:gruendlich` | **< 15 Minuten** | Produktions-Build (`astro build`), Kernwege im echten Browser (Playwright Desktop & Handy), Paket-Lücken (`npm audit`), toter Code (Knip), doppelter Code (jscpd), Lizenzen & Fremdteile (`scripts/lizenzen.mjs`), Sperrklinke (`scripts/sperrklinke.mjs`), Mutationstest (Stryker auf Kernlogik & Sicherheit) | `bau/belege/gate2.json` |
| **Gate 3 (Echt / Vorschau)** | `npm run pruef:echt`       | **< 15 Minuten** | Prüfung gegen laufende Vorschau-URL (oder lokalen Build-Preview), tote Links = 0 auf allen Hauptrouten, Lighthouse Handy & Rechner jeweils **Performance ≥ 90, Accessibility ≥ 90, SEO ≥ 90**                                                                                                                  | `bau/belege/gate3.json` |

**Zeitgrenzen sind harte Regeln:** Überschreitet Gate 1 die 3 Minuten oder Gate 2 die 15 Minuten, wird nicht einfach gewartet, sondern aufgeräumt (Tests zusammenlegen, in schnellere Ebene verlagern oder doppelte Prüfungen streichen).

**Versiegelte Belege:** `scripts/beleg.mjs` verknüpft jeden Beleg mit dem aktuellen Git-Commit-SHA, einem Hash des Arbeitsbaums, der Warnungszahl (`0`) und dem Zeitstempel. Der Stop-Hook (`scripts/sperren/stop-gate1.mjs`) verhindert jede „Fertig“-Meldung ohne gültigen, grünen Gate-1-Beleg für den aktuellen Stand.

## 3. Definition of Ready (vor Start eines Punkts)

Ein Punkt darf erst begonnen werden, wenn alle Bedingungen erfüllt sind:

- **Klarer Nutzen & Umfang:** In ein bis zwei Sätzen beschrieben, eindeutig einem Fachbereich unter `src/<bereich>/` zugeordnet.
- **Messbare Akzeptanzgrenze:** Konkret prüfbar (z. B. exaktes Verhalten, HTTP-Status, Validierungsregel, Barrierefreiheit) — keine weichen Formulierungen wie „sieht gut aus“.
- **Klein genug:** Passt gemeinsam mit höchstens 7 weiteren Punkten in 1 Lauf und 1 PR.
- **Abhängigkeiten geklärt:** Benötigte Inhalte, Texte, Daten oder rechtliche Angaben liegen vor oder sind ausdrücklich als klar markierte Platzhalter freigegeben.
- **Sicherheits- & Datenschutzbezug geprüft:** Bei neuen Eingaben oder externen Schnittstellen ist das Einfallstor in `docs/SICHERHEIT.md` benannt.

## 4. Definition of Done

### 4.1 Je Punkt

- Test wurde zuerst geschrieben, war rot und ist nach Umsetzung grün.
- Umsetzung berührt nur den vorgesehenen Fachbereich und nutzt den Bereichs-Eingang (`index.ts`).
- Keine stillen Löschungen, keine toten Dateien, keine kopierten Codeblöcke.
- Akzeptanzgrenze aus `docs/ANFORDERUNGEN.md` (oder dem Auftrag) ist nachweislich erfüllt.
- Gate 1 (`npm run pruef:schnell`) ist grün mit **0 Warnungen**.

### 4.2 Je Lauf (vor PR-Eröffnung)

- Höchstens 8 Punkte im Branch; neue Ideen/Folgepunkte sind in `docs/sammelliste.md` erfasst.
- Gate 1 (`npm run pruef:schnell`) **und** Gate 2 (`npm run pruef:gruendlich`) sind grün mit **0 Warnungen** und versiegeltem Beleg für den aktuellen `HEAD`.
- Sperrklinke (`bau/altbestand.json`) ist nicht verschlechtert (alle Grenzen weiterhin `0`).
- Fremdteile (`bau/fremdteile.json`, `THIRD_PARTY_NOTICES`) und Lizenzen (kein GPL/AGPL) sind vollständig geprüft.
- Neue Architekturentscheidungen sind in `docs/ENTSCHEIDUNGEN.md` angehängt; geänderte Ordner/Wege stehen in `docs/SYSTEMKARTE.md`.
- Unabhängiger Prüfer (`pruefer.md`) hat ohne Autoren-Begründung geprüft und `0` offene `wichtig`-Befunde bestätigt.
- Genau 1 PR gegen `main` eröffnet; GitHub Actions (`.github/workflows/pruefung.yml`) ist grün.

### 4.3 Je Veröffentlichung (vor Livegang)

- PR wurde vom Menschen geprüft und in `main` gemergt.
- Gate 3 (`npm run pruef:echt -- --url <vorschau-url>`) ist auf der echten Vorschau-Adresse grün (0 tote Links, Lighthouse Handy & Rechner je ≥ 90 bei Performance, Accessibility und SEO).
- Keine vorläufigen Platzhalter auf produktiven Pflichtseiten (`Impressum`, `Datenschutz`, Konditionen/Preise, Kontakt-E-Mail).
- Sicherheits-Header (`public/_headers`) und HTTPS sind auf der Vorschau-/Ziel-Domain aktiv verifiziert.
- Für alle eingesetzten Auftragsverarbeiter (Hosting, Warteliste/E-Mail) liegen abgeschlossene AVV laut `docs/SICHERHEIT.md` vor.
- Ausdrückliche Veröffentlichungs-Freigabe durch den Menschen liegt vor.
