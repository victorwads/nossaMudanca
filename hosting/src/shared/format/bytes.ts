const MEGABYTE = 1024 * 1024;

/** Bytes em megabytes (MiB), formatado no locale do idioma atual, sem a unidade. */
export function formatMegabytes(bytes: number, locale: string): string {
  const value = bytes / MEGABYTE;
  return new Intl.NumberFormat(locale, {
    maximumFractionDigits: value > 0 && value < 10 ? 1 : 0,
    minimumFractionDigits: value > 0 && value < 10 ? 1 : 0,
  }).format(value);
}
