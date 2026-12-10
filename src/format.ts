const nf0 = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const nf1 = new Intl.NumberFormat("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const nf2 = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const int = (n: number) => nf0.format(n);
export const dec1 = (n: number) => nf1.format(n);
export const pct = (x: number, digits = 1) => `${(x * 100).toFixed(digits)}%`;

/** Compact BRL with explicit currency and unit: "R$ 1.57 bn", "R$ 296.3 mn", "R$ 12.4 k". */
export function brl(v: number): string {
  const a = Math.abs(v);
  if (a >= 1e9) return `R$ ${nf2.format(v / 1e9)} bn`;
  if (a >= 1e6) return `R$ ${nf1.format(v / 1e6)} mn`;
  if (a >= 1e3) return `R$ ${nf1.format(v / 1e3)} k`;
  return `R$ ${nf0.format(v)}`;
}
export const brlFull = (v: number) => `R$ ${nf2.format(v)}`;
export const mn = (v: number) => nf1.format(v / 1e6);
