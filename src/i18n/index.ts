import { es } from './es';

const LANGS: Record<string, Record<string, string>> = { es };
let current = es;

export function setLang(code: string) { current = LANGS[code] ?? es; }

/** Traduce una clave. `variant` permite textos específicos por especie (p. ej. need.water.fish). */
export function t(key: string, vars?: Record<string, string | number>, variant?: string): string {
  let s = (variant && current[`${key}.${variant}`]) || current[key] || es[key] || key;
  if (vars) for (const k of Object.keys(vars)) s = s.replaceAll(`{${k}}`, String(vars[k]));
  return s;
}
