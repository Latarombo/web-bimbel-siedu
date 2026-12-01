/**
 * TranslateFn — kontrak minimal penerjemah next-intl.
 *
 * Dipakai lib yang dipanggil dari Server Component (`getTranslations`) maupun
 * komponen client (`useTranslations`). Lib tidak memanggil next-intl sendiri:
 * pemanggil menyerahkan fungsi `t` dari namespace yang sesuai.
 */
export type TranslateFn = (
  key: string,
  values?: Record<string, string | number>,
) => string;
