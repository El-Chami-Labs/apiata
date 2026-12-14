export interface FachbereichInfo {
  readonly id: string;
  readonly titel: string;
  readonly route: string;
  readonly status: "geruest";
  readonly beschreibung: string;
}

export {
  SICHERHEITS_HEADER,
  bereinigeText,
  entfernePersonenDatenAusLog,
  erfordertBestaetigungFuerLoeschung,
  istSichereUrl,
  type LoeschAktion,
} from "./sicherheit";

export {
  MINDEST_AUSFUELLDAUER_MS,
  pruefeEmail,
  pruefePflichtfeld,
  pruefeSpamSchutz,
  type EmailErgebnis,
  type PflichtfeldErgebnis,
  type SpamSchutzEingabe,
  type SpamSchutzErgebnis,
} from "./validierung";
