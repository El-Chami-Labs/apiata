export interface LoeschAktion {
  typ: "loeschen" | "lesen";
  bestaetigt: boolean;
}

export const SICHERHEITS_HEADER = {
  "Content-Security-Policy":
    "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests",
  "Strict-Transport-Security": "max-age=63072000; includeSubDomains; preload",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
} as const;

const EMAIL_LOG_MUSTER = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const TELEFON_LOG_MUSTER = /(?:\+|0)[0-9][0-9\s/()-]{6,}[0-9]/g;

export function bereinigeText(eingabe: string): string {
  let ohneSteuerzeichen = "";
  for (let i = 0; i < eingabe.length; i += 1) {
    const code = eingabe.charCodeAt(i);
    if (code > 0x1f && code !== 0x7f) {
      ohneSteuerzeichen += eingabe.charAt(i);
    }
  }
  return ohneSteuerzeichen
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function istSichereUrl(url: string): boolean {
  const bereinigt = url.trim();
  if (bereinigt.length === 0) {
    return false;
  }
  for (let i = 0; i < bereinigt.length; i += 1) {
    const code = bereinigt.charCodeAt(i);
    if (code <= 0x20 || code === 0x7f) {
      return false;
    }
  }
  if (bereinigt.startsWith("/")) {
    return !bereinigt.startsWith("//") && !bereinigt.includes("\\");
  }
  const klein = bereinigt.toLowerCase();
  if (klein.startsWith("https://")) {
    return bereinigt.length > "https://".length;
  }
  if (klein.startsWith("mailto:")) {
    return bereinigt.indexOf("@") > "mailto:".length;
  }
  return false;
}

export function entfernePersonenDatenAusLog(text: string): string {
  return text.replace(EMAIL_LOG_MUSTER, "[EMAIL]").replace(TELEFON_LOG_MUSTER, "[TELEFON]");
}

export function erfordertBestaetigungFuerLoeschung(aktion: LoeschAktion): boolean {
  if (aktion.typ === "loeschen") {
    return aktion.bestaetigt;
  }
  return true;
}
