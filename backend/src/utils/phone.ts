/**
 * Normalise un numéro de téléphone béninois (8 ou 10 chiffres avec indicatif 229).
 * Depuis fin 2024, le Bénin utilise le plan de numérotation à 10 chiffres commençant par 01.
 * On accepte les formats: +229 01 97 XX XX XX, 0197XXXXXX, 97XXXXXX, 2290197XXXXXX.
 */
export function normalizeBeninPhone(input: string): string {
  const digits = input.replace(/[^\d]/g, '');
  if (!digits) return '';
  if (digits.startsWith('00229')) {
    return `229${digits.slice(5)}`;
  }
  if (digits.startsWith('229') && (digits.length === 11 || digits.length === 13)) {
    return digits;
  }
  if (digits.length === 10 && digits.startsWith('01')) {
    return `229${digits}`;
  }
  if (digits.length === 8) {
    return `22901${digits}`;
  }
  return digits;
}

export function isValidBeninPhone(input: string): boolean {
  const normalized = normalizeBeninPhone(input);
  return /^229(01)?\d{8}$/.test(normalized) || (normalized.length >= 8 && normalized.length <= 15);
}

export function formatPhoneForDisplay(normalized: string): string {
  if (normalized.startsWith('229') && normalized.length === 13) {
    const local = normalized.slice(3);
    return `+229 ${local.slice(0, 2)} ${local.slice(2, 4)} ${local.slice(4, 6)} ${local.slice(6, 8)} ${local.slice(8, 10)}`;
  }
  return normalized.startsWith('+') ? normalized : `+${normalized}`;
}
