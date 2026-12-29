/**
 * Compara versões como o version_compare() do PHP, que é a régua do WordPress.
 * Única diferença de propósito: "5.3" e "5.3.0" são iguais (no PHP, 5.3 é menor),
 * para não acusar falha em plugin que já está na versão corrigida.
 */
const ORDER: [string, number][] = [
  ["dev", 0],
  ["alpha", 1],
  ["a", 1],
  ["beta", 2],
  ["b", 2],
  ["RC", 3],
  ["rc", 3],
  ["#", 4],
  ["pl", 5],
  ["p", 5],
];
const isNumber = (part: string) => /^\d/.test(part);
const rank = (part: string) => ORDER.find(([name]) => part.startsWith(name))?.[1] ?? -1;

function split(version: string): string[] {
  const parts = version
    .trim()
    .replace(/^v(?=\d)/i, "")
    .replace(/[^A-Za-z0-9]+/g, ".")
    .replace(/(\d)(?=[A-Za-z])|([A-Za-z])(?=\d)/g, "$&.")
    .split(".")
    .filter(Boolean);
  while (parts.length > 1 && /^0+$/.test(parts[parts.length - 1])) parts.pop();
  return parts;
}

const compareNumbers = (a: string, b: string) => Math.sign(Number(a) - Number(b));

/** -1: a é mais antiga. 0: iguais. 1: a é mais nova. */
export function compareVersions(a: string, b: string): number {
  const x = split(a);
  const y = split(b);
  for (let i = 0; i < Math.max(x.length, y.length); i += 1) {
    // Quando uma acaba antes: número extra é mais novo (1.2.1 > 1.2); "beta" extra é mais antigo.
    if (x[i] === undefined) return isNumber(y[i]) ? -1 : Math.sign(rank("#") - rank(y[i]));
    if (y[i] === undefined) return isNumber(x[i]) ? 1 : Math.sign(rank(x[i]) - rank("#"));
    const bothNumbers = isNumber(x[i]) && isNumber(y[i]);
    const diff = bothNumbers
      ? compareNumbers(x[i], y[i])
      : Math.sign(rank(isNumber(x[i]) ? "#" : x[i]) - rank(isNumber(y[i]) ? "#" : y[i]));
    if (diff !== 0) return diff;
  }
  return 0;
}

export type VersionOperator = "lt" | "le" | "eq" | "ne" | "gt" | "ge";

export function versionMatches(version: string, operator: VersionOperator, limit: string): boolean {
  const c = compareVersions(version, limit);
  return { lt: c < 0, le: c <= 0, eq: c === 0, ne: c !== 0, gt: c > 0, ge: c >= 0 }[operator];
}
