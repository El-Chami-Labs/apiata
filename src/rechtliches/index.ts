import type { FachbereichInfo } from "../gemeinsam/index";

export const rechtlichesBereich: FachbereichInfo = {
  id: "rechtliches",
  titel: "Rechtliches",
  route: "/impressum",
  status: "geruest",
  beschreibung: "Pflichtseiten-Vertrag für Impressum (§ 5 DDG) und Datenschutz (DSGVO).",
};

export const hatTracking = false as const;

export function brauchtCookieBanner(): boolean {
  return hatTracking;
}
