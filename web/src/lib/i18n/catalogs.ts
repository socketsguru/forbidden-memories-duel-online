import { type Messages, es } from './es';

/**
 * To add a language: copy es.ts (for example to en.ts, typed as `Messages`), translate it
 * and list it here. The type checker and catalogs.test.ts point out anything missing.
 */
export const CATALOGS: Record<string, Messages> = { es };

export const DEFAULT_LOCALE = 'es';

/** First language the player prefers that we have; 'pt-BR' matches 'pt'. */
export function pickLocale(preferred: readonly string[]): string {
  return preferred.map((tag) => tag.toLowerCase().split('-')[0]).find((lang) => lang in CATALOGS) ?? DEFAULT_LOCALE;
}
