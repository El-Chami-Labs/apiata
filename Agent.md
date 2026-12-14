# Agent.md — Projektregeln für APIATA

## Projektkurzprofil

- **Projekt:** APIATA — Webseite für die KI-Community und KI-Begleitung für kleine und mittlere Unternehmen (1–100+ Mitarbeitende), Start März 2027 mit 50 Gründungsplätzen.
- **Technik:** Astro + TypeScript (statische Webseite, strenge Typprüfung, minimale Fremdteile).
- **Daten:** Personenbezogene Daten (Warteliste/Kontakt). Datenminimierung, EU-Speicherung, kein Drittanbieter-Tracking.
- **KI im Produkt:** Nein — KI ist das Beratungsthema, nicht Bestandteil der laufenden Webseite.
- **Größe:** Mittel (Fachbereiche unter `src/<bereich>/` mit je genau einem Eingang `index.ts`).

## Die 13 Goldenen Regeln

1. **Klein bleiben.** Jeder Lauf hat höchstens 8 kleine Punkte und mündet in genau 1 Pull Request (PR). Alles darüber landet auf `docs/sammelliste.md`.
2. **Erst suchen, dann bauen.** Vor jedem neuen Baustein bestehende Dateien, Verträge und Funktionen prüfen. Nichts doppelt schreiben.
3. **Test zuerst (rot → grün).** Erst den Test schreiben, rot laufen sehen, dann den kleinstmöglichen Code bauen, bis der Test grün ist.
4. **Beleg statt Behauptung.** „Fertig“ gilt nur mit frisch gelaufenem, versiegeltem Prüfbeleg (`bau/belege/gate1.json`) für den aktuellen Commit und **0 Warnungen**.
5. **Eine Wahrheit.** Jede Regel, jeder Text, jede Grenze steht an genau einer Stelle. Andere Stellen verweisen darauf statt zu kopieren.
6. **KISS & YAGNI.** Nur bauen, was für den aktuellen Punkt gebraucht wird — einfach, direkt, ohne Vorrats-Abstraktionen.
7. **So wenig Fremdteile wie möglich.** Jedes Fremdpaket braucht Begründung, feste Version (kein `^`/`~`), Lizenz- und Größenangabe in `bau/fremdteile.json` und Eintrag in `THIRD_PARTY_NOTICES`. **GPL und AGPL sind immer verboten.**
8. **Fehler an der Wurzel lösen.** Keine Symptome überkleben, keine stillen Fallbacks, keine Warnungen unterdrücken.
9. **Erzwingen statt bitten.** Regeln, die brechen können, werden technisch durch Hooks (`.agent/settings.json`, `.githooks/pre-commit`), Prüf-Skripte und CI erzwungen.
10. **Nichts verschwindet still.** Bestehende Dateien, Tests oder Funktionen niemals ohne ausdrückliche Rückfrage und Freigabe des Menschen löschen.
11. **Ehrlich bleiben.** Keine vorgetäuschten Funktionen, keine geschönten Messwerte, keine Behauptungen ohne Lauf. Nach höchstens 2 Fehlversuchen je Punkt stoppen und eine konkrete A/B-Frage mit Empfehlung stellen.
12. **Geheimnisse bleiben geheim.** Niemals Schlüssel, Tokens, Passwörter oder `.env`-Dateien in Code, Logs, Chat oder Commits.
13. **Der Mensch entscheidet.** Kein Push auf `main`, kein Merge, kein Tag, keine Veröffentlichung ohne Freigabe durch den Menschen.

## Wegweiser (Eine Wahrheit je Thema)

| Thema                                     | Datei                    |
| ----------------------------------------- | ------------------------ |
| Ablauf, Prüfstufen, Ready & Done          | `docs/ARBEITSWEISE.md`   |
| Anforderungen, MVP, Später, Nicht-Ziele   | `docs/ANFORDERUNGEN.md`  |
| Entscheidungslog (nur anhängen)           | `docs/ENTSCHEIDUNGEN.md` |
| Sicherheit, Datenschutz & Recht           | `docs/SICHERHEIT.md`     |
| Teststrategie, Kernwege & Zeitgrenzen     | `docs/TESTS.md`          |
| Sammelliste für spätere Läufe             | `docs/sammelliste.md`    |
| Ordner, Schnittstellen & Fehler-Wegweiser | `docs/SYSTEMKARTE.md`    |
| Fremdteile-Verzeichnis & Lizenzen         | `bau/fremdteile.json`    |
| Altbestand-Sperrklinke (Ziel: 0)          | `bau/altbestand.json`    |
| Harte Agenten-Sperren (Hooks)             | `.agent/settings.json`   |
| Unabhängige Prüfer-Rolle                  | `pruefer.md`             |

## Prüf-Befehle

| Stufe / Zweck                   | Befehl                     | Grenze / Ziel                                       |
| ------------------------------- | -------------------------- | --------------------------------------------------- |
| Gate 1 (Schnellprüfung)         | `npm run pruef:schnell`    | < 3 min, 0 Warnungen, Beleg versiegelt              |
| Gate 2 (Gründliche Prüfung)     | `npm run pruef:gruendlich` | < 15 min, Build + E2E + Audit + Lizenzen + Mutation |
| Gate 3 (Echtprüfung / Vorschau) | `npm run pruef:echt`       | Tote Links = 0, Lighthouse Handy & Rechner ≥ 90     |
| Kernwege im Browser (E2E)       | `npm run pruef:wege`       | Playwright Desktop & Handy                          |
| Mutationstest (Kernlogik)       | `npm run pruef:mutation`   | Stryker ≥ 80 % (Ziel ≥ 90 %)                        |
| Git-Hooks aktivieren            | `npm run hooks:einrichten` | Aktiviert `.githooks/pre-commit`                    |

## Arbeitsgrenze für Agenten

- Immer auf einem eigenen Arbeits-Branch arbeiten, niemals direkt auf `main`.
- Vor Abschluss eines Laufs muss die unabhängige Prüfer-Rolle (`pruefer.md`) ohne Autoren-Begründung prüfen.
- Sicherheits-Tests (`tests/sicherheit/`) dürfen niemals deaktiviert, übersprungen oder in Quarantäne gestellt werden.
