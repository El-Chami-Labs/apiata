# APIATA — Webseite

Repository für die Webseite von **APIATA** (KI-Community und praxisnahe KI-Begleitung für kleine und mittlere Unternehmen, Start März 2027 mit 50 Gründungsplätzen).

## Technik

- **Framework:** Astro 7 (statische Webseite) + TypeScript 6 (`strict`)
- **Laufzeit:** Node.js ≥ 22
- **Qualität & Sicherheit:** Prettier, ESLint (0 Warnungen), Vitest, Playwright, Knip, jscpd, `npm audit`, Gitleaks, Stryker, Lighthouse

## Schnellstart

```bash
npm install
npm run hooks:einrichten
npm run dev
```

`npm run hooks:einrichten` setzt `core.hooksPath` auf `.githooks`, sodass vor jedem Commit automatisch auf Geheimnisse geprüft wird.

## Prüf-Befehle (Gates 1–3)

| Stufe                      | Befehl                     | Inhalt                                                                                                   |
| -------------------------- | -------------------------- | -------------------------------------------------------------------------------------------------------- |
| **Gate 1 (Schnell)**       | `npm run pruef:schnell`    | Format, Lint, Typen, Unit-/Integrations-/Sicherheits-/Sperren-Tests, Geheimnis-Scan (< 3 min)            |
| **Gate 2 (Gründlich)**     | `npm run pruef:gruendlich` | Build, Playwright-Kernwege, `npm audit`, Knip, jscpd, Lizenzen, Sperrklinke, Stryker-Mutation (< 15 min) |
| **Gate 3 (Echt/Vorschau)** | `npm run pruef:echt`       | Vorschau-Start (oder `--url https://...`), tote Links, Lighthouse Handy & Rechner ≥ 90                   |

Einzelprüfungen stehen als `pruef:*`-Skripte in `package.json`.

## Wichtige Einstiegsdateien

- `Agent.md` — Kompakte Projektregeln (13 Goldene Regeln) und Wegweiser
- `docs/SYSTEMKARTE.md` — Ordnerstruktur, Bereichsgrenzen und Fehler-Wegweiser
- `docs/ARBEITSWEISE.md` — Ablauf eines Laufs, Definition of Ready & Definition of Done
- `docs/ANFORDERUNGEN.md` — Projekt-Steckbrief, MVP-Umfang und Akzeptanzgrenzen
- `pruefer.md` — Unabhängige Prüfer-Rolle vor jedem Pull Request
