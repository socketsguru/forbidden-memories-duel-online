import { CATALOGS, pickLocale } from './catalogs';

const locale = pickLocale(navigator.languages);
document.documentElement.lang = locale;

export const t = CATALOGS[locale];
