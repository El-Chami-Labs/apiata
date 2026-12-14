import {
  bereinigeText,
  pruefeEmail,
  pruefePflichtfeld,
  pruefeSpamSchutz,
  type FachbereichInfo,
} from "../gemeinsam/index";

export interface WartelistenEingabe {
  name: string;
  email: string;
  honigtopf: string;
  dauerMs: number;
}

export interface WartelistenPruefung {
  gueltig: boolean;
  daten?: {
    name: string;
    email: string;
  };
  fehler: string[];
}

export const wartelisteBereich: FachbereichInfo = {
  id: "warteliste",
  titel: "Warteliste",
  route: "/warteliste",
  status: "geruest",
  beschreibung:
    "Vertrag und Eingabeprüfung für die künftige EU-Warteliste ohne Versand/Speicherung.",
};

export function pruefeWartelistenEingabe(eingabe: WartelistenEingabe): WartelistenPruefung {
  const fehler: string[] = [];

  const spam = pruefeSpamSchutz({
    honigtopf: eingabe.honigtopf,
    dauerMs: eingabe.dauerMs,
  });
  if (!spam.erlaubt && spam.grund) {
    fehler.push(spam.grund);
  }

  const namePruefung = pruefePflichtfeld(eingabe.name, 120);
  if (!namePruefung.gueltig && namePruefung.fehler) {
    fehler.push(`Name: ${namePruefung.fehler}`);
  }

  const emailPruefung = pruefeEmail(eingabe.email);
  if (!emailPruefung.gueltig && emailPruefung.fehler) {
    fehler.push(`E-Mail: ${emailPruefung.fehler}`);
  }

  if (fehler.length > 0) {
    return { gueltig: false, fehler };
  }

  return {
    gueltig: true,
    daten: {
      name: bereinigeText(namePruefung.wert),
      email: emailPruefung.normalisiert,
    },
    fehler: [],
  };
}
