export interface PflichtfeldErgebnis {
  gueltig: boolean;
  wert: string;
  fehler?: string;
}

export interface EmailErgebnis {
  gueltig: boolean;
  normalisiert: string;
  fehler?: string;
}

export interface SpamSchutzEingabe {
  honigtopf: string;
  dauerMs: number;
}

export interface SpamSchutzErgebnis {
  erlaubt: boolean;
  grund?: string;
}

export const MINDEST_AUSFUELLDAUER_MS = 2000;
const MAX_EMAIL_LAENGE = 254;
const EMAIL_MUSTER = /^[^\s@]+@([^\s@.]+\.)+[^\s@.]{2,}$/;

export function pruefePflichtfeld(wert: string, maxLaenge: number): PflichtfeldErgebnis {
  const bereinigt = wert.trim();
  if (bereinigt.length === 0) {
    return { gueltig: false, wert: "", fehler: "Pflichtfeld darf nicht leer sein." };
  }
  if (bereinigt.length > maxLaenge) {
    return {
      gueltig: false,
      wert: bereinigt,
      fehler: `Maximal ${maxLaenge} Zeichen erlaubt.`,
    };
  }
  return { gueltig: true, wert: bereinigt };
}

export function pruefeEmail(wert: string): EmailErgebnis {
  const normalisiert = wert.trim().toLowerCase();
  if (normalisiert.length === 0) {
    return { gueltig: false, normalisiert: "", fehler: "E-Mail-Adresse fehlt." };
  }
  if (normalisiert.length > MAX_EMAIL_LAENGE) {
    return { gueltig: false, normalisiert, fehler: "E-Mail-Adresse ist zu lang." };
  }
  if (!EMAIL_MUSTER.test(normalisiert)) {
    return { gueltig: false, normalisiert, fehler: "Ungültiges E-Mail-Format." };
  }
  return { gueltig: true, normalisiert };
}

export function pruefeSpamSchutz(eingabe: SpamSchutzEingabe): SpamSchutzErgebnis {
  if (eingabe.honigtopf.trim().length > 0) {
    return { erlaubt: false, grund: "Honigtopf wurde ausgefüllt." };
  }
  if (!Number.isFinite(eingabe.dauerMs) || eingabe.dauerMs < MINDEST_AUSFUELLDAUER_MS) {
    return { erlaubt: false, grund: "Formular wurde zu schnell abgesendet." };
  }
  return { erlaubt: true };
}
