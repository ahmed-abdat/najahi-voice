// Same rules as Najahi's @najahi/data-contract (normNumber, numberShardKey), copied so this
// repo stays standalone and public.

const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

export function toLatinDigits(s: string): string {
  return s.replace(/[٠-٩۰-۹]/g, (d) => {
    const a = AR_DIGITS.indexOf(d);
    if (a >= 0) return String(a);
    const f = FA_DIGITS.indexOf(d);
    return f >= 0 ? String(f) : d;
  });
}

/** Candidate number key: digits only, leading zeros stripped ("00042" and "42" match). */
export function normNumber(raw: string): string {
  const digits = toLatinDigits(raw).replace(/\D/g, '');
  return digits.replace(/^0+/, '') || (digits ? '0' : '');
}

export function numberShardKey(norm: string, shardCount: number): number {
  const k = parseInt(norm, 10);
  return (Number.isFinite(k) ? k : 0) % shardCount;
}

/** Pull a candidate number out of a spoken transcript ("رقمي 1 2 3 4 5", "c'est le 12 345"). */
export function digitsFromSpeech(text: string): string | null {
  const joined = toLatinDigits(text).replace(/[\s.,-]/g, '');
  const m = joined.match(/\d{3,8}/);
  return m ? m[0] : null;
}
