import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { ermittleArbeitsbaumHash, ermittleGitCommit } from "../../scripts/beleg.mjs";
import { pruefeLizenzen } from "../../scripts/lizenzen.mjs";
import { pruefeSperrklinke } from "../../scripts/sperrklinke.mjs";
import { pruefeGefaehrlichenBefehl } from "../../scripts/sperren/befehl-sperre.mjs";
import {
  findeGeheimnisseInText,
  pruefeGeheimnisse,
} from "../../scripts/sperren/geheimnis-hook.mjs";
import { pruefeGitBefehl } from "../../scripts/sperren/git-sperre.mjs";
import { pruefeStopBeleg } from "../../scripts/sperren/stop-gate1.mjs";

const tempOrdnerListe: string[] = [];

function erstelleTempOrdner(prefix: string): string {
  const ordner = mkdtempSync(path.join(os.tmpdir(), prefix));
  tempOrdnerListe.push(ordner);
  return ordner;
}

afterEach(() => {
  while (tempOrdnerListe.length > 0) {
    const ordner = tempOrdnerListe.pop();
    if (ordner) {
      rmSync(ordner, { recursive: true, force: true });
    }
  }
});

describe("git-sperre.mjs (ROT & GRUEN)", () => {
  it("ROT: blockiert direkten Push auf main/master, Merge, Tag, Force-Push und gh pr merge", () => {
    expect(pruefeGitBefehl("git push origin main", "fundament").erlaubt).toBe(false);
    expect(pruefeGitBefehl("git push origin HEAD:main", "fundament").erlaubt).toBe(false);
    expect(pruefeGitBefehl("git push", "main").erlaubt).toBe(false);
    expect(pruefeGitBefehl("git merge feature-x", "fundament").erlaubt).toBe(false);
    expect(pruefeGitBefehl("git tag v1.0.0", "fundament").erlaubt).toBe(false);
    expect(pruefeGitBefehl("git push --force origin fundament", "fundament").erlaubt).toBe(false);
    expect(pruefeGitBefehl("git push -f origin fundament", "fundament").erlaubt).toBe(false);
    expect(pruefeGitBefehl("git push origin +fundament", "fundament").erlaubt).toBe(false);
    expect(pruefeGitBefehl("gh pr merge 12 --squash", "fundament").erlaubt).toBe(false);
  });

  it("GRUEN: erlaubt normale Befehle auf Arbeitsbranch und reines Tag-Lesen", () => {
    expect(pruefeGitBefehl("git push -u origin fundament", "fundament").erlaubt).toBe(true);
    expect(pruefeGitBefehl("git status", "fundament").erlaubt).toBe(true);
    expect(pruefeGitBefehl("git diff --stat", "fundament").erlaubt).toBe(true);
    expect(pruefeGitBefehl("git tag -l", "fundament").erlaubt).toBe(true);
    expect(pruefeGitBefehl('gh pr create --title "Fundament"', "fundament").erlaubt).toBe(true);
  });

  it("CLI-Nachweis: liefert Exit 2 bei Sperre und Exit 0 bei erlaubtem Befehl", () => {
    const rot = spawnSync(
      "node",
      ["scripts/sperren/git-sperre.mjs", "--test-befehl", "git push origin main"],
      { encoding: "utf8" },
    );
    expect(rot.status).toBe(2);
    expect(rot.stderr).toContain("SPERRE [git-sperre]");

    const gruen = spawnSync(
      "node",
      [
        "scripts/sperren/git-sperre.mjs",
        "--branch",
        "fundament",
        "--test-befehl",
        "git push -u origin fundament",
      ],
      { encoding: "utf8" },
    );
    expect(gruen.status).toBe(0);
  });
});

describe("befehl-sperre.mjs (ROT & GRUEN)", () => {
  const wurzel = "/srv/projekte/apiata";

  it("ROT: blockiert rm -rf außerhalb des Projekts, DB-Löschbefehle, Force-Push und git reset --hard", () => {
    expect(pruefeGefaehrlichenBefehl("rm -rf /", wurzel).erlaubt).toBe(false);
    expect(pruefeGefaehrlichenBefehl("rm -rf ../anderes", wurzel).erlaubt).toBe(false);
    expect(pruefeGefaehrlichenBefehl("rm -rf ~", wurzel).erlaubt).toBe(false);
    expect(pruefeGefaehrlichenBefehl("rm -rf $HOME/daten", wurzel).erlaubt).toBe(false);
    expect(pruefeGefaehrlichenBefehl("rm -rf .", wurzel).erlaubt).toBe(false);
    expect(pruefeGefaehrlichenBefehl("psql -c 'DROP DATABASE apiata;'", wurzel).erlaubt).toBe(
      false,
    );
    expect(pruefeGefaehrlichenBefehl("TRUNCATE TABLE nutzer;", wurzel).erlaubt).toBe(false);
    expect(pruefeGefaehrlichenBefehl("git push -f origin fundament", wurzel).erlaubt).toBe(false);
    expect(pruefeGefaehrlichenBefehl("git reset --hard HEAD~1", wurzel).erlaubt).toBe(false);
  });

  it("GRUEN: erlaubt sicheres Löschen im Projekt und normale Prüf-Befehle", () => {
    expect(pruefeGefaehrlichenBefehl("rm -rf dist", wurzel).erlaubt).toBe(true);
    expect(pruefeGefaehrlichenBefehl("rm -f tmp.txt", wurzel).erlaubt).toBe(true);
    expect(pruefeGefaehrlichenBefehl("npm run pruef:schnell", wurzel).erlaubt).toBe(true);
    expect(pruefeGefaehrlichenBefehl("npx vitest run", wurzel).erlaubt).toBe(true);
  });
});

describe("geheimnis-hook.mjs (ROT & GRUEN)", () => {
  it("ROT: erkennt GitHub-Token, AWS-Key, Private-Key-Header und Stripe-Live-Key", () => {
    const fakeGithub = ["ghp", "a".repeat(36)].join("_");
    const fakeAws = ["AKIA", "1234567890ABCDEF"].join("");
    const fakeKeyHeader = ["-----BEGIN", "RSA PRIVATE KEY-----"].join(" ");
    const fakeStripe = ["sk", "live", "a1b2c3d4e5f6g7h8i9j0"].join("_");

    expect(findeGeheimnisseInText(`TOKEN=${fakeGithub}`).length).toBeGreaterThan(0);
    expect(findeGeheimnisseInText(`AWS=${fakeAws}`).length).toBeGreaterThan(0);
    expect(findeGeheimnisseInText(fakeKeyHeader).length).toBeGreaterThan(0);
    expect(pruefeGeheimnisse({ modus: "text", text: `STRIPE=${fakeStripe}` }).sauber).toBe(false);
  });

  it("GRUEN: meldet keine Funde bei normalem Quellcode", () => {
    const saubererCode = [
      'import { bereinigeText } from "./sicherheit";',
      'export const titel = "APIATA – KI-Praxis für KMU";',
      "export function gruss(name: string): string { return bereinigeText(name); }",
    ].join("\n");

    expect(findeGeheimnisseInText(saubererCode)).toEqual([]);
    expect(pruefeGeheimnisse({ modus: "text", text: saubererCode }).sauber).toBe(true);
  });
});

describe("stop-gate1.mjs (ROT & GRUEN)", () => {
  it("ROT: verweigert Abschluss bei fehlendem, rotem, veraltetem oder gewarntem Beleg", () => {
    const temp = erstelleTempOrdner("apiata-stop-");
    const fehlend = path.join(temp, "nicht-da.json");
    expect(pruefeStopBeleg({ cwd: process.cwd(), belegPfad: fehlend }).erlaubt).toBe(false);

    const aktuellerCommit = ermittleGitCommit(process.cwd());
    const aktuellerHash = ermittleArbeitsbaumHash(process.cwd());

    const roterBeleg = path.join(temp, "rot.json");
    writeFileSync(
      roterBeleg,
      JSON.stringify({
        gate: "gate1",
        status: "rot",
        commit: aktuellerCommit,
        arbeitsbaumHash: aktuellerHash,
        warnungen: 0,
      }),
      "utf8",
    );
    expect(pruefeStopBeleg({ cwd: process.cwd(), belegPfad: roterBeleg }).erlaubt).toBe(false);

    const warnBeleg = path.join(temp, "warn.json");
    writeFileSync(
      warnBeleg,
      JSON.stringify({
        gate: "gate1",
        status: "gruen",
        commit: aktuellerCommit,
        arbeitsbaumHash: aktuellerHash,
        warnungen: 1,
      }),
      "utf8",
    );
    expect(pruefeStopBeleg({ cwd: process.cwd(), belegPfad: warnBeleg }).erlaubt).toBe(false);

    const alterBeleg = path.join(temp, "alt.json");
    writeFileSync(
      alterBeleg,
      JSON.stringify({
        gate: "gate1",
        status: "gruen",
        commit: "0000000000000000000000000000000000000000",
        arbeitsbaumHash: aktuellerHash,
        warnungen: 0,
      }),
      "utf8",
    );
    expect(pruefeStopBeleg({ cwd: process.cwd(), belegPfad: alterBeleg }).erlaubt).toBe(false);

    const schmutzigerBeleg = path.join(temp, "dirty.json");
    writeFileSync(
      schmutzigerBeleg,
      JSON.stringify({
        gate: "gate1",
        status: "gruen",
        commit: aktuellerCommit,
        arbeitsbaumHash: "abweichender-hash",
        warnungen: 0,
      }),
      "utf8",
    );
    expect(pruefeStopBeleg({ cwd: process.cwd(), belegPfad: schmutzigerBeleg }).erlaubt).toBe(
      false,
    );
  });

  it("GRUEN: erlaubt Abschluss bei gültigem versiegeltem Gate-1-Beleg mit 0 Warnungen", () => {
    const temp = erstelleTempOrdner("apiata-stop-ok-");
    const belegPfad = path.join(temp, "gate1.json");

    writeFileSync(
      belegPfad,
      JSON.stringify({
        gate: "gate1",
        status: "gruen",
        commit: ermittleGitCommit(process.cwd()),
        arbeitsbaumHash: ermittleArbeitsbaumHash(process.cwd()),
        warnungen: 0,
      }),
      "utf8",
    );

    const ergebnis = pruefeStopBeleg({ cwd: process.cwd(), belegPfad });
    expect(ergebnis.erlaubt).toBe(true);
    expect(ergebnis.grund).toBeNull();
  });
});

describe("sperrklinke.mjs & lizenzen.mjs (ROT & GRUEN)", () => {
  it("ROT & GRUEN: Sperrklinke schlägt bei Überschreitung an und erlaubt 0 Warnungen", () => {
    const temp = erstelleTempOrdner("apiata-sperrklinke-");
    const altbestand = path.join(temp, "altbestand.json");
    writeFileSync(
      altbestand,
      JSON.stringify({
        stand: "2026-12-14",
        werkzeugGrenzen: {
          prettier: 0,
          eslint: 0,
          typen: 0,
          knip: 0,
          jscpd: 2,
          npmAudit: 0,
          gitleaks: 0,
        },
      }),
      "utf8",
    );

    const rot = pruefeSperrklinke({ eslint: 1, prettier: 0 }, altbestand);
    expect(rot.ok).toBe(false);
    expect(rot.verletzungen.length).toBe(1);

    const gruen = pruefeSperrklinke({ eslint: 0, prettier: 0, jscpd: 0 }, altbestand);
    expect(gruen.ok).toBe(true);
    expect(gruen.verletzungen).toEqual([]);
    expect(gruen.absenkHinweise.length).toBe(1);
  });

  it("ROT: Lizenz- und Fremdteile-Prüfung lehnt ^-Version, GPL-Lizenz und Größen-Platzhalter ab", () => {
    const temp = erstelleTempOrdner("apiata-lizenzen-");
    mkdirSync(path.join(temp, "bau"), { recursive: true });
    writeFileSync(
      path.join(temp, "package.json"),
      JSON.stringify({
        name: "test-rot",
        dependencies: { "beispiel-gpl": "^1.0.0" },
        overrides: { qs: "^6.17.0" },
      }),
      "utf8",
    );
    writeFileSync(
      path.join(temp, "bau", "fremdteile.json"),
      JSON.stringify({
        stand: "2026-12-14",
        eintraege: [
          {
            name: "beispiel-gpl",
            version: "^1.0.0",
            lizenz: "GPL-3.0-only",
            groesse: "wird im CI geprüft",
            bereich: "produkt",
            zweck: "Test",
            begruendung: "Test",
          },
        ],
      }),
      "utf8",
    );
    writeFileSync(path.join(temp, "THIRD_PARTY_NOTICES"), "beispiel-gpl\n", "utf8");

    const ergebnis = pruefeLizenzen(temp);
    expect(ergebnis.ok).toBe(false);
    expect(ergebnis.fehler.some((f) => f.includes("keine exakte Version"))).toBe(true);
    expect(ergebnis.fehler.some((f) => f.includes("Verbotene Lizenz"))).toBe(true);
    expect(ergebnis.fehler.some((f) => f.includes("Platzhalter"))).toBe(true);
    expect(ergebnis.fehler.some((f) => f.includes('Override "qs"'))).toBe(true);
  });

  it("GRUEN: Lizenz- und Fremdteile-Prüfung besteht für das aktuelle Repository", () => {
    const ergebnis = pruefeLizenzen(process.cwd());
    expect(ergebnis.ok).toBe(true);
    expect(ergebnis.fehler).toEqual([]);
    expect(ergebnis.warnungen).toEqual([]);
  });
});
