export const PHONE_ALREADY_ACTIVE_MESSAGE =
  "Un compte est déjà actif avec ce numéro de téléphone. Connectez-vous avec l’adresse e-mail associée.";

export const PHONE_INVALID_MESSAGE =
  "Saisissez un numéro de téléphone français valide ou un numéro belge au format +32.";

/**
 * Convertit les numéros français et belges en E.164.
 * Les numéros locaux sont interprétés comme français ; un numéro belge doit
 * donc être saisi avec +32 ou 0032.
 */
export function normalizePhoneNumber(value: unknown): string | null {
  if (typeof value !== "string") return null;

  const raw = value.trim();
  if (!raw) return null;

  let digits = raw.replace(/\D/g, "");
  if (digits.startsWith("00")) {
    digits = digits.slice(2);
  } else if (!raw.startsWith("+") && digits.startsWith("0")) {
    digits = `33${digits.slice(1)}`;
  }

  const isFrench = /^33[1-9]\d{8}$/.test(digits);
  const isBelgian = /^32[1-9]\d{7,8}$/.test(digits);
  return isFrench || isBelgian ? `+${digits}` : null;
}

/**
 * Numéro au format international compact (+33681234567), quel que soit le format reçu :
 * "06 81 23 45 67", "681234567" (indicatif rangé à part), "0033…" ou déjà "+33…".
 * Les numéros sans indicatif prennent `countryCode` (France par défaut).
 */
export function toInternationalPhone(value: string | null | undefined, countryCode = "+33"): string {
  const raw = (value ?? "").replace(/[^\d+]/g, "");
  if (!raw) return "";
  if (raw.startsWith("+")) return `+${raw.slice(1).replace(/\D/g, "")}`;
  if (raw.startsWith("00")) return `+${raw.slice(2)}`;
  const code = `+${countryCode.replace(/\D/g, "") || "33"}`;
  return `${code}${raw.replace(/^0+/, "")}`;
}

/** Affichage lisible avec indicatif : "+33 6 81 23 45 67" (France/Belgique groupées, autres pays compacts). */
export function formatPhoneForDisplay(value: string | null | undefined, countryCode = "+33"): string {
  const intl = toInternationalPhone(value, countryCode);
  const fr = intl.match(/^\+33(\d)(\d{8})$/);
  if (fr) return `+33 ${fr[1]} ${fr[2].replace(/(\d{2})(?=\d)/g, "$1 ")}`;
  const be = intl.match(/^\+32(\d{2,3})(\d{6})$/);
  if (be) return `+32 ${be[1]} ${be[2].replace(/(\d{2})(?=\d)/g, "$1 ")}`;
  return intl;
}

export function isPhoneUniqueViolation(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const candidate = error as { code?: unknown; message?: unknown; details?: unknown };
  const text = `${String(candidate.message ?? "")} ${String(candidate.details ?? "")}`.toLowerCase();
  return candidate.code === "23505" && text.includes("phone");
}
